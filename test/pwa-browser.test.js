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

async function openFixture(t, {viewport = {width: 393, height: 851}, language = 'he', initScript, serviceWorkers = 'block', authenticated = false, pathname, ...options} = {}) {
  const context = await browser.newContext({viewport, isMobile: viewport.width < 700, hasTouch: viewport.width < 700, deviceScaleFactor: 1, serviceWorkers});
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

test('install instructions remain usable without a native prompt in Hebrew and English at phone and desktop widths', async t => {
  for (const width of [320, 393, 1280]) {
    const {page} = await openFixture(t, {viewport: {width, height: 851}});
    assert.equal(await installButton(page).isVisible(), true);
    assert.equal(await instructions(page).isVisible(), false);
    await installButton(page).click();
    assert.equal(await instructions(page).isVisible(), true);
    assert.match(await instructions(page).innerText(), /תפריט|מסך הבית|Chrome|Safari/);
    assert.equal(await page.locator('#client-home #installAppBtn').count(), 0, 'The home cover has no added install banner');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true);
    await page.locator('#langBtn').click();
    assert.equal(await page.locator('html').getAttribute('dir'), 'ltr');
    const url = await manifestURL(page);
    assert.equal(url.searchParams.get('lang'), 'en');
    assert.equal(url.searchParams.get('trip'), token);
    await installButton(page).click();
    assert.match(await instructions(page).innerText(), /menu|home screen|Chrome|Safari/i);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true);
    const box = await installButton(page).boundingBox();
    assert.ok(box && box.width >= 44 && box.height >= 44);
  }
});

test('a native install prompt waits for a click, survives a language change and claims success only after appinstalled', async t => {
  const {page} = await openFixture(t);
  const dispatched = await syntheticPrompt(page);
  assert.equal(dispatched.prevented, true);
  assert.equal(dispatched.promptCalls, 0, 'No automatic install prompt is shown');
  await page.locator('#langBtn').click();
  assert.equal(await page.evaluate(() => window.__pwaPrompt.promptCalls), 0);
  await installButton(page).click();
  await page.waitForFunction(() => window.__pwaPrompt.promptCalls === 1);
  assert.equal(await page.locator('#clientInstall').isVisible(), true, 'Accepting the browser prompt is not reported as a completed OS install');
  assert.doesNotMatch(await status(page).innerText(), /installed successfully|הותקנה בהצלחה/i);
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  assert.equal(await page.locator('#clientInstall').isVisible(), false);
});

test('dismissed and failed prompts allow an honest later retry without an unhandled rejection', async t => {
  const {page} = await openFixture(t);
  await syntheticPrompt(page, 'dismissed');
  await installButton(page).click();
  await page.waitForFunction(() => window.__pwaPrompt.promptCalls === 1);
  assert.equal(await installButton(page).isVisible(), true);
  assert.equal(await instructions(page).isVisible(), true, 'Dismissing the native event offers manual instructions immediately');
  await installButton(page).click();
  assert.equal(await instructions(page).isVisible(), false);
  await installButton(page).click();
  assert.equal(await instructions(page).isVisible(), true, 'A consumed native event falls back to manual instructions');
  assert.equal(await page.evaluate(() => window.__pwaPrompt.promptCalls), 1, 'A consumed native event is never reused');
  await syntheticPrompt(page, 'accepted', true);
  await installButton(page).click();
  await page.waitForFunction(() => window.__pwaPrompt.promptCalls === 1);
  assert.equal(await installButton(page).isEnabled(), true);
  assert.equal(await status(page).isVisible(), true);
  assert.doesNotMatch(await status(page).innerText(), /הותקנה בהצלחה|installed successfully/i);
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

test('the service worker caches only the public app shell and opens a safe offline screen before preparation', async t => {
  const {page, context} = await openFixture(t, {serviceWorkers:'allow'});
  const registration = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise(resolve =>
      navigator.serviceWorker.addEventListener('controllerchange', resolve, {once:true}));
    return {scope:reg.scope, scriptURL:reg.active?.scriptURL};
  });
  assert.equal(registration.scope, baseURL + '/');
  assert.equal(registration.scriptURL, baseURL + '/sw.js');
  const cached = await page.evaluate(async () => {
    const entries = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) entries.push({name, url:request.url});
    }
    return entries;
  });
  const paths = cached.map(x=>new URL(x.url).pathname);
  assert.ok(paths.length > 30, 'Full public shell available');
  for (const file of ['/index.html','/offline.html','/app.js','/offline-trip.js','/client-view.js']) {
    assert.ok(paths.includes(file),file);
  }
  assert.equal(cached.every(x=>new URL(x.url).search === ''),true);
  for (const secret of ['synthetic-test-token','supabase.co','rest/v1','private-ticket.pdf']) {
    assert.equal(JSON.stringify(cached).includes(secret),false,secret);
  }
  await context.setOffline(true);
  await page.goto(baseURL + '/?trip=' + token + '&flight-relaunch=1#home',{waitUntil:'domcontentloaded'});
  await assertFlightUnlock(page);
  assert.equal(await page.locator('#clientPage').isVisible(),false);
  assert.match(await page.locator('#loading').innerText(), /לפני הטיסה|לא הוכן/);
  await context.setOffline(false);
  await page.reload();
  await page.locator('#clientNav').waitFor({state:'visible'});
  assert.equal(await page.locator('#heroTitle').innerText(),structuredTrip.destination);
});

test('client prepares encrypted itinerary, disconnects and opens itinerary in flight without contacting a server', async t => {
  const {page, context} = await openFixture(t,{serviceWorkers:'allow'});
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise(resolve =>
      navigator.serviceWorker.addEventListener('controllerchange', resolve, {once:true}));
  });
  await page.locator('#client-tab-contact').click();
  await page.locator('#clientOffline .pt-offline-card').waitFor();
  for (const selector of [
    '#clientOffline .pt-offline-form:not(.pt-offline-sync) .pt-offline-button',
    '#clientOffline .pt-offline-sync .pt-offline-button'
  ]) {
    const computed = await page.locator(selector).evaluate(el => getComputedStyle(el).color);
    assert.equal(computed, 'rgb(255, 255, 255)', 'Flight button text must be readable: ' + selector);
  }
  const password='FlightPassphrase2026';
  const passFields=page.locator('#clientOffline input[type=password]');
  await passFields.nth(0).fill(password);
  await passFields.nth(1).fill(password);
  await page.locator('#clientOffline .pt-offline-form:not(.pt-offline-sync) .pt-offline-button').click();
  await page.locator('#clientOffline .pt-offline-status').getByText(/מוכן לצפייה/).waitFor();
  const dbNames=await page.evaluate(async () => (await indexedDB.databases()).map(x=>x.name));
  assert.ok(dbNames.includes('perfect-tours-flight-v1'));
  await context.setOffline(true);
  await page.goto(baseURL + '/?trip=' + token + '&flight-relaunch=2#itinerary',{waitUntil:'domcontentloaded'});
  await assertFlightUnlock(page, true);
  const buttonColor = await page.locator('#loading .pt-offline-button').evaluate(el => getComputedStyle(el).color);
  assert.equal(buttonColor, 'rgb(255, 255, 255)', 'Flight unlock button text must be readable');
  assert.equal(await page.locator('#clientPage').isVisible(),false);
  await page.locator('#loading .pt-offline-unlock input').fill(password);
  await page.locator('#loading .pt-offline-button').click();
  await page.locator('#clientNav').waitFor({state:'visible'});
  assert.equal(await page.locator('#heroTitle').innerText(),structuredTrip.destination);
  assert.equal(await page.locator('#clientOfflineBanner').isVisible(),true);
  await page.locator('#client-tab-itinerary').click();
  assert.match(await page.locator('#timeline').innerText(),/מוזיאון הוותיקן/);
  assert.equal(await page.locator('#tripFeedback .cf-section').count(),0);
  assert.equal(await page.locator('#docs a').count(),0);
  assert.equal(await page.locator('#booking').innerText(),'');
  await context.setOffline(false);
});

test('an airplane change request stays encrypted and queued until a verified server acknowledgement after landing', async t => {
  const {page,context}=await openFixture(t,{serviceWorkers:'allow',feedbackEnabled:true});
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise(resolve =>
      navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
  });
  await page.locator('#client-tab-contact').click();
  const password='FlightPassphrase2026';
  const prep=page.locator('#clientOffline input[type=password]');
  await prep.nth(0).fill(password);
  await prep.nth(1).fill(password);
  await page.locator('#clientOffline .pt-offline-form > button').first().click();
  await page.locator('#clientOffline .pt-offline-status').getByText(/מוכן לצפייה/).waitFor();

  await context.setOffline(true);
  await page.goto(baseURL+'/?trip='+token+'&flight-requests=1#itinerary',{waitUntil:'domcontentloaded'});
  await page.locator('#loading .pt-offline-unlock form').waitFor();
  await page.locator('#loading .pt-offline-unlock input').fill(password);
  await page.locator('#loading .pt-offline-button').click();
  await page.locator('#clientNav').waitFor({state:'visible'});
  await page.locator('#client-tab-itinerary').click();
  const card=page.locator('.pt-activity[data-activity-id="test-museum"]');
  await card.locator(':scope > summary').click();
  const request=card.locator('.cf-request-details');
  await request.locator(':scope > summary').click();
  await request.locator('textarea[name=message]').fill('Move museum to afternoon - FLIGHT TEST ONLY');
  await request.locator('button[type=submit]').click();
  await request.locator('.cf-request-status[data-status="queued"]').waitFor();
  assert.match(await request.innerText(),/ממתין|ממתינה|נשמר במכשיר/);
  assert.doesNotMatch(await request.locator('.cf-message').innerText(),/נשלח לסוכן|הבקשה נשמרה וממתינה לטיפול הסוכן/);
  const saved=await page.evaluate(async ({token,password}) =>
    (await window.PerfectToursOffline.open(token,password)).pending,{token,password});
  assert.equal(saved.length,1);
  assert.equal(saved[0].kind,'request_change');
  assert.match(saved[0].message,/FLIGHT TEST ONLY/);

  await context.setOffline(false);
  await page.goto(baseURL+'/?trip='+token+'&flight-landed=1#contact',{waitUntil:'domcontentloaded'});
  await page.locator('#clientNav').waitFor({state:'visible'});
  await page.locator('#client-tab-contact').click();
  const sync=page.locator('#clientOffline .pt-offline-sync');
  await sync.waitFor({state:'visible'});
  await sync.locator('input[type=password]').fill(password);
  await sync.locator('button[type=submit]').click();
  await page.locator('#clientOffline .pt-offline-status').getByText(/1 בקשות נשלחו/).waitFor();
  const remaining=await page.evaluate(async ({token,password}) =>
    (await window.PerfectToursOffline.open(token,password)).pending,{token,password});
  assert.equal(remaining.length,0);
  const writes=await page.evaluate(() => window.__testRpcWrites.filter(w=>w.rpc==='pt_feedback_request_change'));
  assert.equal(writes.length,1);
  assert.equal(writes[0].args.p_message,'Move museum to afternoon - FLIGHT TEST ONLY');
});
