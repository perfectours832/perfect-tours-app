'use strict';

// Actual Chromium media decoding/playback events, with no device TTS voices.
// This verifies browser playback, not the physical speaker or native-speaker QA.
const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const {existsSync} = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');
const {buildPublicSite} = require('../scripts/build-public-site');
const {structuredTrip, mockScript} = require('./fixtures');

const root = path.resolve(__dirname, '..');
const mime = {'.html':'text/html', '.js':'application/javascript', '.css':'text/css',
  '.json':'application/json', '.webmanifest':'application/manifest+json',
  '.png':'image/png', '.jpg':'image/jpeg', '.svg':'image/svg+xml',
  '.wav':'audio/wav', '.ogg':'audio/ogg', '.mp3':'audio/mpeg'};
let temporary, output, server, browser, baseURL;

before(async () => {
  temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'pt-offline-audio-browser-'));
  output = path.join(temporary, 'public');
  await buildPublicSite({sourceRoot:root, outputRoot:output});
  server = http.createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname === '/.netlify/functions/app-manifest') {
      const {handler} = require('../netlify/functions/app-manifest');
      const result = await handler({httpMethod:request.method, queryStringParameters:Object.fromEntries(url.searchParams)});
      response.writeHead(result.statusCode, result.headers).end(result.body);
      return;
    }
    const pathname = url.pathname.endsWith('/') ? `${url.pathname}index.html` : url.pathname;
    const file = path.resolve(output, `.${decodeURIComponent(pathname)}`);
    if (!file.startsWith(`${output}${path.sep}`)) { response.writeHead(403).end(); return; }
    try {
      const bytes = await fs.readFile(file);
      response.writeHead(200, {'Content-Type':mime[path.extname(file)] || 'application/octet-stream',
        'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff'}).end(bytes);
    } catch (_) { response.writeHead(404).end('Not published'); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  baseURL = `http://127.0.0.1:${server.address().port}`;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
  browser = await chromium.launch({executablePath, headless:true, args:['--no-sandbox']});
});

after(async () => {
  await browser?.close();
  if (server) await new Promise(resolve => server.close(resolve));
  if (temporary) await fs.rm(temporary, {recursive:true, force:true});
});

function mediaEvidence() {
  // Only device availability is synthetic. Audio and media events stay native.
  Object.defineProperty(window.speechSynthesis, 'getVoices', {configurable:true, value:() => []});
  window.__recordedMedia = [];
  const original = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    const result = {src:this.currentSrc || this.src, events:[], error:null};
    window.__recordedMedia.push(result);
    if (window.__verifyPlayedBytes) {
      // Read the exact object URL given to the player before the app revokes it.
      fetch(result.src).then(response => response.arrayBuffer())
        .then(bytes => crypto.subtle.digest('SHA-256', bytes))
        .then(digest => {
          result.sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
        }).catch(error => { result.hashError = error.message; });
    }
    this.addEventListener('playing', () => result.events.push('playing'), {once:true});
    this.addEventListener('ended', () => result.events.push('ended'), {once:true});
    this.addEventListener('error', () => { result.error = this.error?.code || 'media-error'; }, {once:true});
    return original.apply(this, args);
  };
}

async function waitForSavedAudio(page,country,{recordedCount=13,languageCode,timeout=20000}={}) {
  // Poll from Node, not a page.waitForFunction async predicate: an unresolved
  // promise must never count as a truthy "ready" result. This checks the actual
  // committed public metadata, including generic countries such as the US,
  // whose 13 phrases come from the fallback library, not guide.phrases.
  const started=Date.now();
  while(Date.now()-started<timeout) {
    const ready=await page.evaluate(async ({destination,recordedCount,languageCode})=>{
      const guide=DestinationCatalog.resolve({destination});
      if(!guide)return false;
      const packs=await DestinationAudioPacks.list();
      const selected=languageCode||guide.languages?.[0]?.code;
      return packs.some(x=>x.countryCode===guide.code&&x.languageCode===selected&&x.total===13&&x.files.length===recordedCount);
    },{destination:country,recordedCount,languageCode});
    if(ready)return;
    await new Promise(resolve=>setTimeout(resolve,200));
  }
  const diagnostic=await diagnosticPublicPacks(page).catch(e=>({error:String(e)}));
  throw new Error('Audio pack was not saved and verified: '+JSON.stringify(diagnostic));
}

async function openClient(t, {country='גיאורגיה', language='he', mobile=true, waitForReady=true, recordedCount=13, dictionaryLanguage, audioGate, openDictionary=true, initialPanel='destination'} = {}) {
  const context = await browser.newContext({viewport:mobile ? {width:393,height:851} : {width:1280,height:900},
    isMobile:mobile, hasTouch:mobile, serviceWorkers:'allow'});
  await context.addInitScript(mediaEvidence);
  const trip = {...structuredClone(structuredTrip), destination:country, language};
  const errors = [], realAPIs = [];
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) {
      if (audioGate && url.pathname.startsWith('/assets/audio/')) await audioGate();
      return route.continue();
    }
    if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.startsWith('/npm/@supabase/supabase-js@')) {
      return route.fulfill({status:200, contentType:'application/javascript', body:mockScript({trips:[trip]})});
    }
    if (url.hostname.endsWith('.supabase.co')) realAPIs.push(url.href);
    return route.abort();
  });
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  const page = await context.newPage();
  t.after(async () => {
    try {
      assert.deepEqual(errors, [], 'No uncaught client/offline dictionary exceptions');
      assert.deepEqual(realAPIs, [], 'No real customer API is contacted');
    } finally { await context.close(); }
  });
  assert.ok(['home','destination'].includes(initialPanel));
  await page.goto(`${baseURL}/?trip=${structuredTrip.public_id}#${initialPanel}`);
  if (openDictionary) {
    await page.locator('[data-client-tab="destination"]').click();
    await page.locator('.dg-dictionary > summary').click();
    if (dictionaryLanguage) await page.locator('[data-dg-language]').selectOption(dictionaryLanguage);
    if (waitForReady) await waitForSavedAudio(page,country,{recordedCount,languageCode:dictionaryLanguage});
    assert.equal(await page.locator('[data-dg-audio-pack]').count(),0);
  }
  assert.equal(await page.evaluate(() => speechSynthesis.getVoices().length), 0);
  return {page, context, trip};
}

async function assertRealPlayback(page, button, expectedDigest) {
  const before = await page.evaluate(verify => {
    window.__verifyPlayedBytes = verify;
    return window.__recordedMedia.length;
  }, Boolean(expectedDigest));
  await button.click();
  await page.waitForFunction(index => window.__recordedMedia[index]?.events.includes('ended'), before, {timeout:12000});
  const evidence = await page.evaluate(index => window.__recordedMedia[index], before);
  assert.deepEqual(evidence.events, ['playing','ended']);
  assert.equal(evidence.error, null);
  assert.match(evidence.src, /^(?:blob:|http:\/\/127\.0\.0\.1:)/);
  if (expectedDigest) {
    await page.waitForFunction(index => {
      const play = window.__recordedMedia[index];
      return Boolean(play.sha256 || play.hashError);
    }, before, {timeout:5000});
    assert.equal(await page.evaluate(index => window.__recordedMedia[index].sha256, before), expectedDigest);
  }
}

async function assertPublicCaches(page, trip) {
  const snapshot = await page.evaluate(async () => {
    const result = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) {
        const response = await cache.match(request);
        result.push({name, url:request.url, body:name === 'perfect-tours-phrase-packs-v1' ? await response.text() : ''});
      }
    }
    return result;
  });
  assert.ok(snapshot.length > 10, 'Dictionary shell, recording and metadata are saved');
  for (const item of snapshot) {
    const url = new URL(item.url);
    assert.equal(url.origin, baseURL);
    assert.equal(url.search, '', 'No personal query or bearer token is cached');
    assert.equal(url.hash, '');
    // The root worker may cache a generic public app shell for airplane-mode
    // itineraries. Only the separately scoped dictionary caches must exclude it.
    if (!item.name.startsWith('perfect-tours-public-shell-')) {
      assert.ok(!['/', '/index.html', '/app.js', '/client-view.js'].includes(url.pathname),
        'The dictionary cache never stores the client app shell');
    }
    if (item.name.startsWith('perfect-tours-public-shell-')) {
      assert.notEqual(url.pathname, '/', 'Never cache the personal trip entry URL');
    }
    assert.doesNotMatch(url.pathname, /\.pdf$|\/auth\/|\/rest\/|\.netlify\/|password/);
  }
  const serialized = JSON.stringify(snapshot);
  for (const privateValue of [trip.public_id, trip.client_name, trip.booking_number, trip.hotel_name, 'documents.example.test']) {
    assert.equal(serialized.includes(privateValue), false, `Customer data is not stored: ${privateValue}`);
  }
}

async function diagnosticPublicPacks(page) {
  return page.evaluate(async () => {
    const cache = await caches.open('perfect-tours-phrase-packs-v1');
    const keys = await cache.keys();
    const metadata = await Promise.all(keys.map(async request => {
      let value;
      try { value = await (await cache.match(request)).json(); } catch (error) { return {path:new URL(request.url).pathname, error:String(error)}; }
      return {path:new URL(request.url).pathname, version:value.version,
        countryCode:value.countryCode, languageCode:value.languageCode,
        total:value.total, files:value.files?.length,
        registered:value.files?.filter(url => DestinationRecordings.entries.some(item => item.url===url)).length};
    }));
    return {configuredVersion:DestinationAudioConfig.version, stored:metadata,
      list:await DestinationAudioPacks.list(), registration:navigator.serviceWorker.controller?.scriptURL||'none',
      storage:await navigator.storage.estimate().then(x=>({usage:x.usage,quota:x.quota})).catch(()=>null)};
  });
}

async function reopenOffline(context, page) {
  // Wait for BOTH independent preparations: the local encrypted itinerary and
  // the saved public dictionary/audio pack. Closing earlier would race IndexedDB.
  await page.waitForFunction(async () =>
    Boolean((await navigator.serviceWorker.getRegistration('/'))?.active) &&
    document.querySelector('#clientOffline [data-auto-status]')?.dataset.autoStatus === 'ready',
    null, {timeout:20000});
  await page.close();
  await context.setOffline(true);
  const offline = await context.newPage();
  await offline.goto(`${baseURL}/?trip=${structuredTrip.public_id}#destination`);
  await offline.locator('#clientNav').waitFor({state:'visible'});
  assert.equal(await offline.locator('#clientOfflineBanner').isVisible(),true,
    'The saved itinerary, not a generic offline error screen, opens on a plane');
  assert.equal((await offline.locator('body').innerText()).includes(structuredTrip.client_name), false);
  assert.equal(await offline.locator('#docs a').count(), 0, 'No private documents appear offline');
  // The dictionary has an independent scoped worker and its own saved pack.
  // Enter its public offline page directly; it must never require a personal link.
  await offline.goto(`${baseURL}/offline-dictionary/`);
  try {
    await offline.locator('#dictionary .dg-speak').first().waitFor({state:'visible'});
  } catch(error) {
    const diagnostic=await offline.evaluate(async()=>({
      status:document.getElementById('status')?.textContent,
      text:document.getElementById('dictionary')?.textContent?.slice(0,250),
      selection:document.getElementById('selection')?.value,
      locale:document.documentElement.lang,
      controlledBy:navigator.serviceWorker.controller?.scriptURL||null,
      packs:typeof DestinationAudioPacks==='undefined'?'missing library':await DestinationAudioPacks.list().catch(e=>String(e)),
      metadata:await Promise.all((await (await caches.open('perfect-tours-phrase-packs-v1')).keys()).map(async request => {
        const raw=await (await (await caches.open('perfect-tours-phrase-packs-v1')).match(request)).json();
        return {path:new URL(request.url).pathname,version:raw.version,countryCode:raw.countryCode,
          languageCode:raw.languageCode,total:raw.total,files:raw.files?.length,
          registered:raw.files?.filter(url=>DestinationRecordings.entries.some(entry=>entry.url===url)).length};
      })),
      config:typeof DestinationAudioConfig==='undefined'?'missing':DestinationAudioConfig.version,
      recorded:typeof DestinationRecordings==='undefined'?'missing':DestinationRecordings.entries.length,
      caches:await caches.keys()
    })).catch(e=>({diagnosticError:String(e)}));
    throw new Error(error.message+'; offline phrasebook diagnostic: '+JSON.stringify(diagnostic));
  }
  assert.equal(new URL(offline.url()).pathname, '/offline-dictionary/');
  assert.equal(new URL(offline.url()).search, '');
  assert.equal(await offline.evaluate(() => speechSynthesis.getVoices().length), 0);
  assert.match(await offline.evaluate(() => navigator.serviceWorker.controller?.scriptURL || ''), /\/offline-dictionary\/sw\.js$/);
  return offline;
}

test('automatic Georgian pack is saved quietly on first Home load without opening Destination', async t => {
  const {page} = await openClient(t, {openDictionary:false, waitForReady:false, initialPanel:'home'});
  await waitForSavedAudio(page,'גיאורגיה');
  assert.equal(await page.locator('#client-destination').isVisible(),false);
  await page.locator('[data-client-tab="destination"]').click();
  await page.locator('.dg-dictionary > summary').click();
  assert.equal(await page.locator('[data-dg-audio-pack], .dg-audio-pack-manage').count(),0);
  assert.equal(await page.getByText('פתיחת מילון האופליין').count(),0);
  assert.equal(await page.getByText('מחיקת ההורדה').count(),0);
  assert.equal(await page.locator('[data-dg-speak]:visible').count(),13);
});

test('Hebrew mobile: all thirteen Georgian recordings save automatically and survive an offline restart', async t => {
  const {page, context, trip} = await openClient(t);
  assert.equal(await page.locator('.dg-phrase').count(), 13);
  assert.equal(await page.locator('[data-dg-speak]:visible').count(), 13);
  assert.equal(await page.locator('[data-dg-audio-pack]').count(),0);
  await assertRealPlayback(page, page.locator('[data-dg-speak]:visible').first());
  await assertPublicCaches(page, trip);
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
  const offline = await reopenOffline(context, page);
  assert.equal(await offline.locator('.dg-phrase').count(), 13);
  assert.equal(await offline.locator('.dg-speak').count(), 13);
  assert.match(await offline.locator('#status').innerText(), /13 מתוך 13/);
  await assertRealPlayback(offline, offline.locator('[data-offline-speak="hello"]'));
  await assertRealPlayback(offline, offline.locator('[data-offline-speak="no"]'));
  assert.equal(await offline.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
  await offline.screenshot({path:'/tmp/perfect-tours-offline-audio-he.png', fullPage:true});
  // The selected saved recording remains directly available with byte ranges.
  const range = await offline.evaluate(async () => {
    const recording = DestinationRecordings.find({id:'no',native:'არა'}, {languageCode:'ka',locale:'ka-GE'});
    const response = await fetch(recording.url, {headers:{Range:'bytes=0-15'}});
    return {status:response.status, length:(await response.arrayBuffer()).byteLength, range:response.headers.get('Content-Range'), expected:`bytes 0-15/${recording.byteLength}`};
  });
  assert.equal(range.status,206);
  assert.equal(range.length,16);
  assert.equal(range.range,range.expected);
});

test('Greek recordings play all thirteen exact phrases online and after an offline restart', async t => {
  const {page, context, trip} = await openClient(t, {country:'יוון'});
  assert.equal(await page.locator('[data-dg-speak]:visible').count(),13);
  for (let index=0;index<13;index++) await assertRealPlayback(page,page.locator('[data-dg-speak]:visible').nth(index));
  await assertPublicCaches(page,trip);
  const offline=await reopenOffline(context,page);
  assert.equal(await offline.locator('#selection').inputValue(),'GR:el');
  assert.equal(await offline.locator('.dg-speak').count(),13);
  for (let index=0;index<13;index++) await assertRealPlayback(offline,offline.locator('.dg-speak').nth(index));
});

test('Thai mobile dictionary plays exact recordings and counts each greeting after an offline restart', async t => {
  const phrases = require('../destination-phrase-library').lookup('th', 'TH');
  const registry = require('../destination-recordings');
  const options = {languageCode:'th', locale:'th-TH'};
  const recordings = new Map();
  for (const phrase of phrases) {
    const recording = registry.find(phrase, options);
    if (recording) recordings.set(phrase.id, recording);
  }
  const greetingDigest = 'a293500b46dcea5bc4783c6bbd10d270474e964a874a585ff1220a2e0002d31d';
  for (const id of ['hello', 'good_evening', 'goodbye']) {
    assert.equal(recordings.get(id)?.sha256, greetingDigest, id);
    assert.equal(recordings.get(id).native, 'สวัสดี');
    assert.equal(recordings.get(id).url, recordings.get('hello').url);
  }
  const requiredRecordings = {
    please: 'bb2a14d248c34eb5b7754e6b94d421a7e77b9b18f3320efd7fae56b481f514c1',
    good_morning: '7d3cbf80be7aaaccdf5b12a4c69ed0f37960277af514c9e3effbc87b18afb25e',
    good_night: '59550e0318b29e7bea9104867675480d5a08ff2486799c84dc215da0d1d1f5b3',
    thank_you: 'f3dd8d0a2b6dc1988d3101346ec723a95906594d274267e1ed9bf131b42bf6f0',
    thank_you_very_much: '98d97c2412bdfa45753b9702e4b60606866e301c8467f0d697d8b009a2e56af9',
    excuse_me: 'dd561bd5e94449e41713fca4c864ce57b2b179f0a1228f6f2e9d689810f1d0aa',
    yes: '470a8bd398f438abd4e8e84f801d7285b3a98e19a492da07c16c765cee9d1b99',
    no: 'a9dab1a6b921a84ab1da56a55738f23f38b47c42c3a53693a8b7e16903945b20',
    where_is_the_toilet: '94431a9a3dacfd910013d7230e6fd3de96b72bc33364d98fc286f537312ec128',
  };
  for (const [id, sha256] of Object.entries(requiredRecordings)) {
    assert.equal(recordings.get(id)?.sha256, sha256, id);
  }
  const files = [...new Set([...recordings.values()].map(clip => clip.url))].sort();
  const {page, context, trip} = await openClient(t, {country:'תאילנד', recordedCount:files.length});
  const savedFiles = await page.evaluate(async () => {
    const pack = (await DestinationAudioPacks.list()).find(value => value.countryCode === 'TH' && value.languageCode === 'th');
    return pack.files.slice().sort();
  });
  assert.deepEqual(savedFiles, files);

  async function playRows(view, attribute) {
    const rows = view.locator('.dg-phrase');
    assert.equal(await rows.count(), 13);
    const buttons = rows.locator(`[${attribute}]:visible`);
    assert.deepEqual(await buttons.evaluateAll((items, attr) => items.map(item => item.getAttribute(attr)), attribute), [...recordings.keys()]);
    for (const [id, clip] of recordings) {
      const button = rows.locator(`[${attribute}="${id}"]:visible`);
      await assertRealPlayback(view, button, clip.sha256);
    }
  }
  await playRows(page, 'data-guide-speak');
  await assertPublicCaches(page, trip);
  const offline = await reopenOffline(context, page);
  assert.equal(await offline.locator('#selection').inputValue(), 'TH:th');
  assert.match(await offline.locator('#status').innerText(), new RegExp(`^${recordings.size} מתוך 13 ביטויים`));
  assert.equal(await offline.locator('.no-audio').count(), 13 - recordings.size);
  await playRows(offline, 'data-offline-speak');
});

for (const {name, country, selection, dictionaryLanguage, phrases} of [
  {name:'Bengali', country:'בנגלדש', selection:'BD:bn', phrases:[{id:'thank_you',meaning:'תודה'}]},
  {name:'Icelandic', country:'איסלנד', selection:'IS:is', phrases:[{id:'thank_you',meaning:'תודה'}]},
  {name:'Urdu', country:'פקיסטן', selection:'PK:ur', dictionaryLanguage:'ur', phrases:[{id:'good_morning',meaning:'בוקר טוב'},{id:'thank_you',meaning:'תודה'}]}
]) {
  test(`${name} partial human recordings play online and offline without claiming a complete pack`, async t => {
    const {page, context, trip} = await openClient(t, {country,recordedCount:phrases.length,dictionaryLanguage});
    assert.equal(await page.locator('.dg-phrase').count(),13);
    assert.equal(await page.locator('[data-dg-speak]:visible').count(),phrases.length);
    assert.deepEqual(await page.locator('[data-dg-speak]:visible').evaluateAll(buttons=>buttons.map(button=>button.dataset.guideSpeak)),phrases.map(phrase=>phrase.id));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),true);
    for (const phrase of phrases) {
      const button=page.locator(`[data-guide-speak="${phrase.id}"]:visible`);
      assert.equal(await button.getAttribute('aria-label'),`השמעת ${phrase.meaning}`);
      await assertRealPlayback(page,button);
    }
    const metadata=await page.evaluate(async key=>{
      const pack=(await DestinationAudioPacks.list()).find(item=>`${item.countryCode}:${item.languageCode}`===key);
      return {total:pack?.total,recorded:pack?.files.length};
    },selection);
    assert.deepEqual(metadata,{total:13,recorded:phrases.length});
    await assertPublicCaches(page,trip);
    const offline = await reopenOffline(context,page);
    assert.equal(await offline.locator('#selection').inputValue(),selection);
    assert.equal(await offline.locator('.dg-phrase').count(),13);
    assert.equal(await offline.locator('.dg-speak').count(),phrases.length);
    assert.equal(await offline.locator('.no-audio').count(),13-phrases.length);
    assert.match(await offline.locator('#status').innerText(),new RegExp(`${phrases.length} מתוך 13 ביטויים עם הקלטה שמורה`));
    assert.equal(await offline.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),true);
    for (const phrase of phrases) {
      const button=offline.locator(`[data-offline-speak="${phrase.id}"]`);
      assert.equal(await button.getAttribute('aria-label'),`השמעת ${phrase.meaning}`);
      await assertRealPlayback(offline,button);
    }
  });
}

test('English desktop: all thirteen US recordings save automatically and play after an offline restart', async t => {
  const {page, context, trip} = await openClient(t, {country:'ארצות הברית', language:'en', mobile:false});
  assert.equal(await page.locator('html').getAttribute('dir'), 'ltr');
  assert.equal(await page.locator('[data-dg-speak]:visible').count(), 13);
  assert.equal(await page.locator('[data-dg-audio-pack]').count(),0);
  await assertPublicCaches(page, trip);
  const offline = await reopenOffline(context, page);
  await offline.waitForFunction(() => document.documentElement.lang === 'en' &&
    document.querySelectorAll('.dg-speak').length === 13 && /13 of 13/.test(document.querySelector('#status').textContent));
  assert.equal(await offline.locator('html').getAttribute('dir'), 'ltr');
  assert.match(await offline.locator('#status').innerText(), /13 of 13/);
  assert.equal(await offline.locator('#selection').inputValue(),'US:en');
  await offline.locator('#language').click();
  await offline.waitForFunction(() => document.documentElement.lang === 'he');
  await offline.locator('#language').click();
  await offline.waitForFunction(() => document.documentElement.lang === 'en' && /13 of 13/.test(document.querySelector('#status').textContent));
  await assertRealPlayback(offline, offline.locator('.dg-speak').first());
  assert.equal(await offline.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
  await offline.screenshot({path:'/tmp/perfect-tours-offline-audio-en.png', fullPage:true});
});

test('the real browser decodes every shipped recording and the public build excludes development files', async t => {
  const {page} = await openClient(t);
  const decoded = await page.evaluate(async () => {
    const unique = [...new Map(DestinationRecordings.entries.map(item => [item.url,item])).values()];
    const context = new AudioContext();
    try {
      const result = [];
      for (const item of unique) {
        const response = await fetch(item.url);
        const buffer = await context.decodeAudioData(await response.arrayBuffer());
        result.push({url:item.url, duration:buffer.duration, channels:buffer.numberOfChannels});
      }
      return result;
    } finally { await context.close(); }
  });
  const expected = await page.evaluate(() => new Set(DestinationRecordings.entries.map(item => item.url)).size);
  assert.equal(decoded.length, expected, 'Every registered audio file decodes in the actual browser');
  assert.ok(decoded.length >= 34, 'Full Georgian and US phrase packs accompany the original recordings');
  assert.ok(decoded.every(item => item.duration > 0.15 && item.duration < 20 && item.channels >= 1));
  for (const filename of ['/docs/phrase-audio-sources.json', '/test/fixtures.js', '/.env', '/package.json', '/scripts/build-public-site.js']) {
    assert.equal((await page.request.get(`${baseURL}${filename}`)).status(), 404, filename);
  }
});

test('legacy pause preferences cannot block silent saving', async t => {
  const {page}=await openClient(t);
  await page.evaluate(async()=>{
    const guide=DestinationCatalog.get('GE');
    await DestinationAudioPacks.remove({
      countryCode:'GE',languageCode:'ka',locale:'ka-GE',phrases:guide.phrases
    });
    localStorage.setItem('perfect-tours-public-audio-paused-v1',JSON.stringify(['GE:ka']));
  });
  await page.reload();
  await waitForSavedAudio(page,'גיאורגיה');
  assert.equal(await page.locator('[data-dg-audio-pack]').count(),0);
  const after=await diagnosticPublicPacks(page);
  assert.deepEqual(after.list.filter(x=>x.countryCode==='GE').map(x=>x.files.length),[13],
    'Legacy pause recovery: '+JSON.stringify(after));
});

test('automatic public download survives rebuilding the guide during a language change', async t => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const {page} = await openClient(t, {waitForReady:false, audioGate:() => gate});
  try {
    await page.locator('#langBtn').click();
    await page.locator('.dg-dictionary > summary').click();
    assert.equal(await page.locator('[data-dg-audio-pack]').count(),0);
    assert.equal((await page.evaluate(async()=>DestinationAudioPacks.list())).length,0);
    release();
    await waitForSavedAudio(page,'גיאורגיה');
    assert.equal(await page.locator('[data-dg-audio-pack]').count(),0);
    const after=await diagnosticPublicPacks(page);
    const packs=after.list;
    assert.equal(packs.length,1,'Language change: '+JSON.stringify(after));
    assert.equal(packs[0].countryCode, 'GE');
    assert.equal(packs[0].files.length, 13);
  } finally { release(); }
});
