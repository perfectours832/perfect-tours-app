'use strict';

const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const {existsSync} = require('node:fs');
const {chromium} = require('playwright');
const {structuredTrip, mockScript} = require('./fixtures');

const root = path.resolve(__dirname, '..');
const token = structuredTrip.public_id;
const mime = {'.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json'};
let server, browser, baseURL;

before(async () => {
  server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/.netlify/functions/app-manifest') {
      try {
        const {handler} = require('../netlify/functions/app-manifest');
        const result = await handler({httpMethod: req.method, queryStringParameters: Object.fromEntries(url.searchParams)});
        res.writeHead(result.statusCode, result.headers).end(result.body);
      } catch (error) { res.writeHead(500).end(error.message); }
      return;
    }
    const file = path.resolve(root, `.${url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)}`);
    if (!file.startsWith(`${root}${path.sep}`)) { res.writeHead(403).end(); return; }
    try {
      const content = await fs.readFile(file);
      res.writeHead(200, {'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store'}).end(content);
    } catch (_) { res.writeHead(404).end('Synthetic server: file not found'); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  baseURL = `http://127.0.0.1:${server.address().port}`;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
  browser = await chromium.launch({executablePath, headless: true, args: ['--no-sandbox']});
});

after(async () => {
  await browser?.close();
  if (server) await new Promise(resolve => server.close(resolve));
});

async function openFixture(t, {viewport = {width: 393, height: 851}, language = 'he', initScript, serviceWorkers = 'block', authenticated = false, pathname, userAgent, ...options} = {}) {
  const context = await browser.newContext({viewport, isMobile: viewport.width < 700, hasTouch: viewport.width < 700, deviceScaleFactor: 1, serviceWorkers, ...(userAgent ? {userAgent} : {})});
  if (initScript) await context.addInitScript(initScript);
  const trip = {...structuredClone(structuredTrip), language};
  const errors = [], forbidden = [];
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (url.hostname === 'cdn.jsdelivr.net' && /^\/npm\/@supabase\/supabase-js@2(?:\.\d+\.\d+)?$/.test(url.pathname)) {
      return route.fulfill({status: 200, contentType: 'application/javascript', body: mockScript({trips: [trip], authenticated, ...options})});
    }
    if (url.hostname.endsWith('.supabase.co')) forbidden.push(url.href);
    if (url.hostname === 'images.example.test') return route.fulfill({status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><rect width="900" height="600" fill="#314e5c"/></svg>'});
    return route.abort();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  t.after(async () => {
    try {
      assert.deepEqual(errors, [], 'The PWA UI has no unhandled browser exceptions');
      assert.deepEqual(forbidden, [], 'Tests never send a request to a real customer API');
    } finally { await context.close(); }
  });
  await page.goto(`${baseURL}${pathname || (authenticated ? '/' : `/?trip=${token}#contact`)}`);
  await page.locator(authenticated ? '#adminPage' : '#clientNav').waitFor({state: 'visible'});
  if (!authenticated && pathname === undefined) await page.locator('#client-contact').waitFor({state: 'visible'});
  return {page, context};
}

const installButton = page => page.locator('#installAppBtn');
const status = page => page.locator('#clientInstall [data-pwa-status]');
const instructions = page => page.locator('#clientInstall [data-pwa-instructions]');
const manifestURL = async page => new URL(await page.locator('#appManifest').getAttribute('href'), page.url());

async function syntheticPrompt(page, outcome = 'accepted', failure = false) {
  return page.evaluate(({outcome, failure}) => {
    const event = new Event('beforeinstallprompt', {cancelable: true});
    const record = {promptCalls: 0, outcome, prevented: false};
    window.__pwaPrompt = record;
    Object.defineProperty(event, 'prompt', {value: () => {
      record.promptCalls++;
      if (failure) return Promise.reject(new Error('Synthetic install refusal'));
      return Promise.resolve({outcome});
    }});
    Object.defineProperty(event, 'userChoice', {value: Promise.resolve({outcome, platform: 'web'})});
    window.dispatchEvent(event);
    record.prevented = event.defaultPrevented;
    return record;
  }, {outcome, failure});
}

function standaloneDevice() {
  const original = window.matchMedia.bind(window);
  window.matchMedia = query => query === '(display-mode: standalone)' ? {
    matches: true, media: query, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return true; }
  } : original(query);
}

test('the HTTP manifest preserves the personal trip on icon launch and Chrome parses the real manifest and icons', async t => {
  const {page} = await openFixture(t);
  const url = await manifestURL(page);
  assert.equal(url.origin, baseURL);
  assert.equal(url.pathname, '/.netlify/functions/app-manifest');
  assert.equal(url.searchParams.get('trip'), token);
  assert.equal(url.searchParams.get('lang'), 'he');
  const response = await page.request.get(url.href);
  assert.equal(response.status(), 200);
  assert.match(response.headers()['content-type'], /application\/manifest\+json/);
  assert.match(response.headers()['cache-control'], /no-store/);
  const manifest = await response.json();
  assert.equal(manifest.id, `/?trip=${token}`);
  assert.equal(manifest.start_url, `/?trip=${token}#home`);
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.scope, '/');
  for (const icon of manifest.icons) {
    const image = await page.request.get(new URL(icon.src, baseURL).href);
    assert.equal(image.status(), 200);
    assert.match(image.headers()['content-type'], /image\/png/);
  }
  const session = await page.context().newCDPSession(page);
  const chrome = await session.send('Page.getAppManifest');
  assert.equal(new URL(chrome.url).href, url.href);
  assert.deepEqual(chrome.errors.filter(item => item.critical), []);
  assert.equal(JSON.parse(chrome.data).start_url, manifest.start_url);
  await session.detach();
  await page.goto(new URL(manifest.start_url, baseURL).href);
  await page.locator('#client-home').waitFor({state: 'visible'});
  assert.equal(await page.locator('#heroTitle').innerText(), structuredTrip.destination);
  assert.equal(await page.locator('#adminPage').isVisible(), false, 'An icon launch opens the same trip instead of the agent login');
  const storage = await page.evaluate(() => ({local: Object.keys(localStorage), session: Object.keys(sessionStorage)}));
  assert.equal(storage.local.some(key => /trip|install|pwa/i.test(key)), false, 'The install flow does not persist a bearer token in localStorage');
  assert.equal(storage.session.some(key => /install|pwa/i.test(key)), false);
});

test('installation stays a short row and opens accessible setup in a modal, not the Contact page', async t => {
  for (const width of [320, 393, 1280]) {
    const {page} = await openFixture(t, {viewport: {width, height: 851}});
    assert.equal(await installButton(page).isVisible(), true);
    assert.equal(await instructions(page).isVisible(), false);
    assert.ok((await page.locator('#clientInstall .pt-install-card').boundingBox()).height < 100,
      'The installation row stays short even on a narrow phone');
    assert.equal(await installButton(page).innerText(), 'התקנה');
    await installButton(page).click();
    assert.equal(await instructions(page).isVisible(), true);
    assert.equal(await instructions(page).getAttribute('aria-labelledby'), 'installGuideHeading');
    assert.equal(await instructions(page).evaluate(node => node.matches(':modal')), true);
    assert.match(await instructions(page).innerText(), /Chrome|Safari/);
    assert.equal(await page.locator('#client-home #installAppBtn').count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true);
    await page.locator('#clientInstall [data-pwa-close]').click();
    assert.equal(await instructions(page).isVisible(), false);
    await page.locator('#langBtn').click();
    assert.equal(await page.locator('html').getAttribute('dir'), 'ltr');
    const url = await manifestURL(page);
    assert.equal(url.searchParams.get('lang'), 'en');
    assert.equal(url.searchParams.get('trip'), token);
    assert.equal(await installButton(page).innerText(), 'Install');
    await installButton(page).click();
    assert.match(await instructions(page).innerText(), /Chrome|Safari/);
    await page.keyboard.press('Escape');
    assert.equal(await instructions(page).isVisible(), false, 'Escape closes the setup modal');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true);
    const box = await installButton(page).boundingBox();
    assert.ok(box && box.width >= 44 && box.height >= 40);
  }
});

test('Android Chrome and iPhone Safari show correct concise manual steps', async t => {
  const devices = [
    {
      name: 'Android Chrome',
      userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Mobile Safari/537.36',
      he: /Chrome.*⋮/s,
      en: /Chrome.*Install app/s,
      forbidden: /פתחו את קישור החופשה ב־Safari/
    },
    {
      name: 'iPhone Safari',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1',
      he: /Safari.*שיתוף/s,
      en: /Safari.*Share/s,
      forbidden: /ב־Chrome לחצו/
    }
  ];
  for (const device of devices) {
    const {page} = await openFixture(t, {viewport: {width: 375, height: 812}, userAgent: device.userAgent});
    assert.equal(await installButton(page).isVisible(), true, device.name);
    assert.equal(await instructions(page).isVisible(), false, device.name);
    await installButton(page).click();
    assert.match(await instructions(page).innerText(), device.he, device.name);
    assert.doesNotMatch(await instructions(page).innerText(), device.forbidden, device.name);
    assert.equal(await instructions(page).locator('li').count(), 2, device.name);
    await page.locator('#clientInstall [data-pwa-close]').click();
    await page.locator('#langBtn').click();
    await installButton(page).click();
    assert.equal(await instructions(page).isVisible(), true, device.name);
    assert.match(await instructions(page).innerText(), device.en, device.name);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true, device.name);
  }
});

test('native install prompt waits for a tap and claims installation only on appinstalled', async t => {
  const {page} = await openFixture(t);
  const dispatched = await syntheticPrompt(page);
  assert.equal(dispatched.prevented, true);
  assert.equal(dispatched.promptCalls, 0, 'No automatic install prompt is shown');
  await page.locator('#langBtn').click();
  assert.equal(await page.evaluate(() => window.__pwaPrompt.promptCalls), 0);
  await installButton(page).click();
  await page.waitForFunction(() => window.__pwaPrompt.promptCalls === 1);
  assert.equal(await instructions(page).isVisible(), false, 'A native install prompt does not open manual guidance');
  assert.equal(await page.locator('#clientInstall').isVisible(), true, 'Accepting the prompt is not a completed installation');
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  assert.equal(await page.locator('#clientInstall').isVisible(), false);
});

test('dismissed or failed native install prompts offer manual help without false success', async t => {
  const {page} = await openFixture(t);
  await syntheticPrompt(page, 'dismissed');
  await installButton(page).click();
  await page.waitForFunction(() => window.__pwaPrompt.promptCalls === 1);
  assert.equal(await instructions(page).isVisible(), true, 'Dismissed native prompt opens short help');
  assert.equal(await status(page).isVisible(), true);
  await page.locator('#clientInstall [data-pwa-close]').click();
  assert.equal(await instructions(page).isVisible(), false);
  await installButton(page).click();
  assert.equal(await instructions(page).isVisible(), true, 'A consumed native event opens manual help on later taps');
  assert.equal(await page.evaluate(() => window.__pwaPrompt.promptCalls), 1, 'A consumed event is never reused');
  await page.locator('#clientInstall [data-pwa-close]').click();
  await syntheticPrompt(page, 'accepted', true);
  await installButton(page).click();
  await page.waitForFunction(() => window.__pwaPrompt.promptCalls === 1);
  assert.equal(await installButton(page).isEnabled(), true);
  assert.equal(await status(page).isVisible(), true);
  assert.doesNotMatch(await status(page).innerText(), /הותקנה בהצלחה|installed successfully/i);
  await page.locator('#clientInstall [data-pwa-close]').click();
  await syntheticPrompt(page);
  await installButton(page).click();
  await page.waitForFunction(() => window.__pwaPrompt.promptCalls === 1);
});

test('standalone launches hide installation controls and the agent preview never installs a customer trip', async t => {
  const standalone = await openFixture(t, {initScript: standaloneDevice});
  assert.equal(await standalone.page.locator('#clientInstall').isVisible(), false);
  const {page} = await openFixture(t, {authenticated: true});
  await page.locator('[data-tab="tripListCard"]').click();
  await page.locator('#tripList [data-action="edit-trip"]').first().click();
  await page.locator('#previewBtn').click();
  await page.locator('#agentPreviewToolbar').waitFor({state: 'visible'});
  await page.locator('[data-client-tab="contact"]').click();
  assert.equal(await page.locator('#clientInstall').isVisible(), false);
  assert.equal((await manifestURL(page)).pathname, '/app.webmanifest');
  const record = await syntheticPrompt(page);
  assert.equal(record.prevented, false, 'An agent preview does not capture a client installation prompt');
});


async function assertFlightUnlock(page, expectedForm = false) {
  // Fast, self-contained diagnostics on the actual offline page instead of a 30s
  // blind timeout. Only synthetic fixture data may appear in CI logs.
  try {
    await page.locator(expectedForm ? '#loading .pt-offline-unlock form' : '#loading .pt-offline-unlock')
      .waitFor({timeout: 9000});
  } catch (error) {
    const diagnostic = await page.evaluate(() => ({
      path:location.pathname, search:location.search, online:navigator.onLine,
      controller: Boolean(navigator.serviceWorker?.controller),
      body: document.body?.innerText?.slice(0,500),
      loading:document.getElementById('loading')?.outerHTML?.slice(0,650),
      app:Boolean(window.ClientView), offlineModule:Boolean(window.PerfectToursOffline),
      sdk:Boolean(window.supabase),
      scriptCount: document.scripts.length
    }));
    throw new Error('Flight unlock unavailable: ' + JSON.stringify(diagnostic) + ' | ' + error.message);
  }
}

test('public worker shell never caches private URLs and missing automatic data fails safely offline', async t => {
  const {page,context}=await openFixture(t,{serviceWorkers:'allow'});
  await page.waitForFunction(() => document.querySelector('#clientOffline [data-auto-status]')?.dataset.autoStatus === 'ready', null, {timeout:20000});
  assert.equal(await page.locator('#clientOffline .pt-auto-offline-card').isVisible(), false,
    'Successful offline preparation must not leave a status card on Contact');
  const cached=await page.evaluate(async()=>{
    const entries=[];
    for(const name of await caches.keys()){
      const cache=await caches.open(name);
      for(const req of await cache.keys()) entries.push(req.url);
    }
    return entries;
  });
  assert.ok(cached.length>30);
  for(const file of ['/index.html','/auto-offline.js','/client-view.js','/destination-guide.js'])
    assert.ok(cached.some(url=>new URL(url).pathname===file),file);
  assert.ok(cached.every(url=>new URL(url).search===''));
  assert.doesNotMatch(JSON.stringify(cached),/synthetic-test-token|supabase\.co|rest\/v1|private-ticket\.pdf/);
  await page.evaluate(async token=>window.PerfectToursAutoOffline.remove(token),token);
  await context.setOffline(true);
  await page.goto(baseURL+'/?trip='+token+'&flight-missing=1#home',{waitUntil:'domcontentloaded'});
  await assertFlightUnlock(page);
  assert.equal(await page.locator('#clientPage').isVisible(),false);
  assert.match(await page.locator('#loading').innerText(),/פעם אחת עם אינטרנט|טרם נשמר/);
});

test('first online visit automatically saves the destination and opens offline with no password or button',async t=>{
  const {page,context}=await openFixture(t,{serviceWorkers:'allow'});
  await page.waitForFunction(() => document.querySelector('#clientOffline [data-auto-status]')?.dataset.autoStatus === 'ready', null, {timeout:20000});
  assert.equal(await page.locator('#clientOffline input[type=password]').count(),0);
  assert.equal(await page.locator('#clientOffline .pt-offline-button').count(),0);
  const dbNames=await page.evaluate(async()=>(await indexedDB.databases()).map(x=>x.name));
  assert.ok(dbNames.includes('perfect-tours-auto-knowledge-v1'));
  const details=await page.evaluate(async token=>window.PerfectToursAutoOffline.open(token),token);
  assert.equal(details.trip.destination,structuredTrip.destination);
  assert.equal(details.trip.client_name,undefined);
  assert.equal(details.trip.booking_number,undefined);
  assert.equal(details.trip.hotel_name,undefined);
  assert.deepEqual(details.trip.documents,[]);
  assert.equal(details.trip.itinerary[0].document_url,undefined);
  assert.equal(details.trip.itinerary[0].image_url,undefined);
  await context.setOffline(true);
  await page.goto(baseURL+'/?trip='+token+'&flight-auto=1#itinerary',{waitUntil:'domcontentloaded'});
  await page.locator('#clientNav').waitFor({state:'visible'});
  assert.equal(await page.locator('#loading .pt-offline-unlock form').count(),0);
  assert.equal(await page.locator('#heroTitle').innerText(),structuredTrip.destination);
  assert.equal(await page.locator('#clientOfflineBanner').isVisible(),true);
  await page.locator('#client-tab-itinerary').click();
  assert.match(await page.locator('#timeline').innerText(),/מוזיאון הוותיקן/);
  assert.equal(await page.locator('#tripFeedback .cf-section').count(),0);
  assert.equal(await page.locator('#docs a').count(),0);
  assert.equal(await page.locator('#booking').innerText(),'');
  assert.equal(await page.locator('#clientOffline .pt-offline-button').count(),0);
});

test('old encrypted flight requests stay recoverable and sync only after server confirmation',async t=>{
  const {page,context}=await openFixture(t,{serviceWorkers:'allow',feedbackEnabled:true});
  await page.waitForFunction(() => document.querySelector('#clientOffline [data-auto-status]')?.dataset.autoStatus === 'ready', null, {timeout:20000});
  const password='FlightPassphrase2026';
  await page.evaluate(async ({token,password})=>{
    // A real encrypted copy prepared by a previous preview is never silently
    // converted to the new passwordless format or discarded.
    await window.PerfectToursOffline.save(token,window.__testTrips[0],{},password);
    await window.PerfectToursAutoOffline.remove(token);
  },{token,password});
  await context.setOffline(true);
  await page.goto(baseURL+'/?trip='+token+'&old-flight=1#itinerary',{waitUntil:'domcontentloaded'});
  await assertFlightUnlock(page,true);
  await page.locator('#loading .pt-offline-unlock input').fill(password);
  await page.locator('#loading .pt-offline-button').click();
  await page.locator('#clientNav').waitFor({state:'visible'});
  await page.locator('#client-tab-itinerary').click();
  const card=page.locator('.pt-activity[data-activity-id="test-museum"]');
  await card.locator(':scope > summary').click();
  const request=card.locator('.cf-request-details');
  await request.locator(':scope > summary').click();
  await request.locator('textarea[name=message]').fill('Move museum to afternoon - LEGACY FLIGHT TEST');
  await request.locator('button[type=submit]').click();
  await request.locator('.cf-request-status[data-status=queued]').waitFor();
  const pending=await page.evaluate(async ({token,password})=>
    (await window.PerfectToursOffline.open(token,password)).pending,{token,password});
  assert.equal(pending.length,1);
  await context.setOffline(false);
  await page.goto(baseURL+'/?trip='+token+'&landed=1#contact',{waitUntil:'domcontentloaded'});
  await page.locator('#clientNav').waitFor({state:'visible'});
  await page.locator('#client-tab-contact').click();
  const legacy=page.locator('#clientOffline .pt-legacy-requests');
  await legacy.waitFor({state:'attached'});
  await legacy.locator(':scope > summary').click();
  await legacy.locator('input[type=password]').fill(password);
  await legacy.locator('button[type=submit]').click();
  await legacy.locator('.pt-offline-status').getByText(/1 בקשות אושרו/).waitFor();
  const stillPending=await page.evaluate(async ({token,password})=>
    (await window.PerfectToursOffline.open(token,password)).pending,{token,password});
  assert.equal(stillPending.length,0);
  const writes=await page.evaluate(()=>window.__testRpcWrites.filter(row=>row.rpc==='pt_feedback_request_change'));
  assert.equal(writes.length,1);
  assert.equal(writes[0].args.p_message,'Move museum to afternoon - LEGACY FLIGHT TEST');
});
