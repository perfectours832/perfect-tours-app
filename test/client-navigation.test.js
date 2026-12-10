'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const { existsSync } = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { structuredTrip, settings, mockScript } = require('./fixtures');

const root = path.resolve(__dirname, '..');
const panels = ['home', 'destination', 'itinerary', 'documents', 'contact'];
const mimeTypes = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };
let server, browser, baseURL;

before(async () => {
  server = http.createServer(async (req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = path.resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
    if (!file.startsWith(`${root}${path.sep}`)) { res.writeHead(403).end(); return; }
    try {
      const body = await fs.readFile(file);
      res.writeHead(200, { 'Content-Type': mimeTypes[path.extname(file)] || 'application/octet-stream' });
      res.end(body);
    } catch { res.writeHead(404).end('Not found'); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  baseURL = `http://127.0.0.1:${server.address().port}`;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
  browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] });
});

after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise(resolve => server.close(resolve));
});

function navigationTrip() {
  const trip = structuredClone(structuredTrip);
  trip.client_name = 'לקוח בדיקה TEST ONLY';
  trip.destination = 'רומא · נתוני בדיקה';
  trip.itinerary[1].image_url = '';
  trip.itinerary[1].map_url = '';
  trip.itinerary[1].document_url = '';
  trip.documents = [
    { name: 'כרטיס טיסה TEST ONLY', url: 'https://documents.example.test/flight.pdf', category: 'flights' },
    { name: 'שובר מלון TEST ONLY', url: 'https://documents.example.test/hotel.pdf', type: 'hotel' },
    { name: 'כרטיס כניסה TEST ONLY', url: 'https://documents.example.test/museum.pdf', category: 'tickets' },
    { name: 'הנחיות נסיעה TEST ONLY', url: 'https://documents.example.test/notes.pdf', category: 'other' },
  ];
  return trip;
}

async function openFixture(t, options = {}) {
  const {
    viewport = { width: 393, height: 851 },
    hash = '', fixedTime = '2026-11-06T12:00:00Z', timezoneId = 'Asia/Jerusalem', initScript,
    ...overrides
  } = options;
  const config = {
    feedbackEnabled: true, authenticated: false, trips: [navigationTrip()],
    settings: { ...settings, email: 'travel@example.test' }, ...overrides,
  };
  const context = await browser.newContext({ viewport, timezoneId, isMobile: true, hasTouch: true, deviceScaleFactor: 1, serviceWorkers: 'block' });
  if (initScript) await context.addInitScript(initScript);
  const errors = [];
  const attemptedSupabase = [];
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    if (url.hostname.endsWith('.supabase.co')) attemptedSupabase.push(url.href);
    if (url.hostname === 'cdn.jsdelivr.net' && /^\/npm\/@supabase\/supabase-js@2(?:\.\d+\.\d+)?$/.test(url.pathname)) {
      return route.fulfill({ status: 200, contentType: 'application/javascript', body: mockScript(config) });
    }
    if (url.hostname === 'images.example.test') {
      if (url.pathname.includes('failed')) return route.fulfill({ status: 404, body: 'Synthetic missing image' });
      return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="700"><rect width="1000" height="700" fill="#748b8c"/><path d="M0 530L210 290L450 440L720 160L1000 480V700H0Z" fill="#264653"/><text x="500" y="620" fill="white" text-anchor="middle" font-family="sans-serif" font-size="30">TEST ONLY · Synthetic trip image</text></svg>' });
    }
    return route.abort();
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(fixedTime));
  page.on('pageerror', error => errors.push(error.message));
  t.after(async () => {
    try {
      assert.deepEqual(errors, [], 'Client navigation has no unhandled browser exceptions');
      assert.deepEqual(attemptedSupabase, [], 'Only intercepted synthetic data is used');
    } finally { await context.close(); }
  });
  await page.goto(`${baseURL}/?trip=synthetic-test-token${hash}`);
  await page.locator('#clientNav').waitFor({ state: 'visible' });
  return page;
}

const tab = (page, key) => page.locator(`#clientNav [data-client-tab="${key}"]`);
const panel = (page, key) => page.locator(`#client-${key}`);
async function chooseTab(page, key) {
  await tab(page, key).click();
  await panel(page, key).waitFor({ state: 'visible' });
  // Visibility changes synchronously, while navigation restores the viewport
  // on the next frame. Wait for that restoration before simulating a scroll.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}
async function assertActivePanel(page, key) {
  for (const candidate of panels) {
    assert.equal(await panel(page, candidate).isVisible(), candidate === key, `Only ${key} is visible`);
    assert.equal(await tab(page, candidate).getAttribute('aria-current'), candidate === key ? 'page' : null);
  }
}
async function assertNoOverflow(page) {
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
  assert.ok(dimensions.content <= dimensions.width + 1, `Panel fits phone viewport: ${JSON.stringify(dimensions)}`);
}
async function screenshot(page, name) {
  await fs.mkdir(path.join(root, 'artifacts'), { recursive: true });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: path.join(root, 'artifacts', name), fullPage: false });
}
async function openDetailsAncestors(locator) {
  const ancestors = locator.locator('xpath=ancestor::details');
  for (let index = 0; index < await ancestors.count(); index += 1) {
    const details = ancestors.nth(index);
    if (await details.getAttribute('open') === null) await details.locator(':scope > summary').click();
  }
}

test('the client starts on home and switches explicitly between five accessible mobile panels', async t => {
  const page = await openFixture(t);
  await assertActivePanel(page, 'home');
  assert.equal(await page.locator('#heroTitle').innerText(), navigationTrip().destination);
  assert.match(await page.locator('#heroDates').innerText(), /2026/);
  assert.equal(await page.locator('#homeTripDetails').getAttribute('open'), null, 'Home details start collapsed');
  assert.equal(await page.locator('#hotelText').isVisible(), false);
  assert.equal(await page.locator('#homeTripDetails #hotelText, #homeTripDetails #outbound, #homeTripDetails #booking, #homeTripDetails #welcome').count(), 4);
  assert.match(await tab(page, 'documents').innerText(), /מסמכים/);
  await page.waitForFunction(() => document.querySelector('#client-home .hero-photo')?.naturalWidth > 0);
  assert.equal(await page.locator('#client-home .hero-photo').isVisible(), true);
  assert.equal(await page.locator('#clientNav [data-client-tab]').count(), 5);
  const hebrewNavigation = await page.locator('#clientNav [data-client-tab]').evaluateAll(elements => elements.map(element => ({key: element.dataset.clientTab, label: element.textContent.trim(), x: element.getBoundingClientRect().x})));
  assert.deepEqual(hebrewNavigation.map(item => item.key), panels, 'Keyboard and screen-reader navigation follows the agreed menu order');
  assert.deepEqual(hebrewNavigation.map(item => item.label), ['בית', 'היעד', 'מסלולים', 'מסמכים', 'צור קשר']);
  assert.ok(hebrewNavigation.every((item, index) => index === 0 || hebrewNavigation[index - 1].x > item.x), 'The Hebrew menu presents the agreed sequence from right to left');
  assert.equal(await page.locator('#client-itinerary details.pt-activity[open]').count(), 0);
  await screenshot(page, 'client-home-android.png');
  await chooseTab(page, 'itinerary');
  await assertActivePanel(page, 'itinerary');
  assert.equal(new URL(page.url()).hash, '#itinerary');
  assert.equal(await page.locator('#timeline details.pt-activity[open]').count(), 0);
  assert.equal(await page.locator('#timeline summary a, #timeline summary button').count(), 0);
  await screenshot(page, 'client-itinerary-android.png');
  const previous = page.locator('details[data-activity-id="test-breakfast"]');
  await previous.locator(':scope > summary').click();
  const card = page.locator('details[data-activity-id="test-museum"]');
  await card.locator(':scope > summary').click();
  assert.equal(await previous.getAttribute('open'), null, 'Opening the next activity closes the previous activity');
  assert.equal(await page.locator('#timeline .pt-activity[open]').count(), 1);
  assert.equal(await card.locator('.pt-description').isVisible(), true);
  assert.equal(await card.locator('.cf-activity-form').isVisible(), false, 'Reporting remains collapsed inside the open activity');
  assert.deepEqual(await card.locator('.cf-activity > details').evaluateAll(elements => elements.map(element => element.classList.contains('cf-request-details') ? 'request' : 'report')), ['request', 'report']);
  assert.equal(await card.locator('a[href^="https://wa.me/"]').count(), 0, 'Generic contact belongs to the persistent contact tab');
  await screenshot(page, 'client-activity-android.png');
  await chooseTab(page, 'documents');
  await assertActivePanel(page, 'documents');
  assert.equal(await page.locator('#docs a').count(), 4, 'All documents stay in Documents');
  assert.equal(await page.locator('#client-documents #hotelText, #client-documents #outbound').count(), 0);
  await screenshot(page, 'client-documents-android.png');
  await chooseTab(page, 'home');
  await page.locator('#homeTripDetails > summary').click();
  assert.equal(await page.locator('#client-home #hotelText').innerText(), navigationTrip().hotel_name);
  assert.equal(await page.locator('#hotelText').isVisible(), true);
  assert.match(await page.locator('#outbound').innerText(), /TEST 101/);
  assert.equal(await page.locator('#hotelLink').isVisible(), true);
  assert.equal(await page.locator('#homeTripDetails a.doc').count(), 0, 'No duplicate document shortcuts on Home');
  await screenshot(page, 'client-trip-details-android.png');
  await page.locator('#homeTripDetails > summary').click();
  await chooseTab(page, 'contact');
  await assertActivePanel(page, 'contact');
  await screenshot(page, 'client-contact-android.png');
  for (const width of [360, 393]) {
    await page.setViewportSize({ width, height: 851 });
    for (const key of panels) {
      await chooseTab(page, key);
      // Measure the final layout after the real 220ms entrance animation.
      // chooseTab intentionally permits in-progress motion for interruption
      // tests; its two scroll-restoration frames are not an animation barrier.
      await panel(page, key).evaluate(async element => {
        await Promise.all(element.getAnimations().map(animation => animation.finished.catch(() => {})));
        await new Promise(resolve => requestAnimationFrame(resolve));
      });
      await assertNoOverflow(page);
      if (key === 'home') {
        const hero = await page.locator('#client-home .hero').boundingBox();
        const header = await page.locator('.client-header').boundingBox();
        const navigation = await page.locator('#clientNav').boundingBox();
        assert.ok(hero && header && navigation);
        assert.ok(hero.height >= (navigation.y - header.y - header.height) * .8 && hero.height <= (navigation.y - header.y - header.height) * .91, 'The cover fills 80–90% of the usable Home screen');
        const details = await page.locator('#homeTripDetails').boundingBox();
        assert.ok(details && details.y >= hero.y + hero.height && details.y + details.height <= navigation.y, 'The closed trip card fits between the cover and bottom navigation: ' + JSON.stringify({width,hero,header,navigation,details,scroll:await page.evaluate(()=>window.scrollY)}));
      }
    }
    const boxes = await page.locator('#clientNav [data-client-tab]').evaluateAll(elements => elements.map(element => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height, label: element.getAttribute('aria-label') || element.textContent.trim() };
    }));
    assert.ok(Math.max(...boxes.map(box => box.width)) - Math.min(...boxes.map(box => box.width)) <= 1, 'Bottom navigation buttons share equal width');
    assert.ok(boxes.every(box => box.width >= 44 && box.height >= 44 && box.label), 'Navigation has named phone-sized targets');
    assert.equal(await page.locator('#clientNav').evaluate(element => getComputedStyle(element).position), 'fixed');
    const bounds = await page.locator('#clientNav').boundingBox();
    assert.ok(bounds.y + bounds.height <= 852, 'Fixed navigation remains inside the viewport');
  }
  await tab(page, 'documents').focus();
  assert.equal(await tab(page, 'documents').evaluate(element => document.activeElement === element), true);
  await page.keyboard.press('Enter');
  await assertActivePanel(page, 'documents');
  await page.locator('#langBtn').click();
  assert.equal(await page.locator('html').getAttribute('dir'), 'ltr');
  const englishNavigation = await page.locator('#clientNav [data-client-tab]').evaluateAll(elements => elements.map(element => ({key: element.dataset.clientTab, label: element.textContent.trim(), x: element.getBoundingClientRect().x})));
  assert.deepEqual(englishNavigation.map(item => item.key), panels, 'Switching languages retains the semantic menu order');
  assert.deepEqual(englishNavigation.map(item => item.label), ['Home', 'Destination', 'Itinerary', 'Documents', 'Contact']);
  assert.ok(englishNavigation.every((item, index) => index === 0 || englishNavigation[index - 1].x < item.x), 'The English menu presents the agreed sequence from left to right');
  await assertNoOverflow(page);
  const unknownHash = await openFixture(t, { hash: '#constructor' });
  await assertActivePanel(unknownHash, 'home');
});

test('deep links and Home/Back preserve scroll, feedback drafts, expanded cards and language', async t => {
  const trip = navigationTrip();
  trip.welcome_message = 'הודעת בדיקה ארוכה לצורך בדיקת שמירת גלילה. '.repeat(80);
  const page = await openFixture(t, { trips: [trip], hash: '#documents' });
  await assertActivePanel(page, 'documents');
  await chooseTab(page, 'itinerary');
  await page.locator('#timeline .pt-day-button').nth(1).click();
  const card = page.locator('details[data-activity-id="test-gardens"]');
  await card.locator(':scope > summary').click();
  const form = card.locator('.cf-activity-form');
  await openDetailsAncestors(form);
  await form.locator('[name="comment"]').fill('טיוטת משוב TEST ONLY שלא נשמרה');
  await card.evaluate(element => { window.__navigationCard = element; });
  await page.evaluate(() => window.scrollTo({ top: 380, behavior: 'instant' }));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const itineraryScroll = await page.evaluate(() => window.scrollY);
  assert.ok(itineraryScroll > 50, 'Itinerary is scrollable for the restoration check');

  // The Home tab and Android Back use the same single history step.
  await chooseTab(page, 'home');
  await assertActivePanel(page, 'home');
  assert.equal(new URL(page.url()).hash, '#home', 'Direct deep links keep a dedicated Home history entry');
  await openDetailsAncestors(page.locator('#welcome'));
  await page.evaluate(() => window.scrollTo({ top: 300, behavior: 'instant' }));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const detailsScroll = await page.evaluate(() => window.scrollY);
  assert.ok(detailsScroll > 50);
  await chooseTab(page, 'contact');
  await page.goBack();
  await panel(page, 'home').waitFor({ state: 'visible' });
  await assertActivePanel(page, 'home');
  await page.waitForFunction(expected => Math.abs(window.scrollY - expected) < 3, detailsScroll, { timeout: 3000 });

  // Opening the itinerary again restores its existing DOM and unsaved form.
  await chooseTab(page, 'itinerary');
  await page.waitForFunction(expected => Math.abs(window.scrollY - expected) < 3, itineraryScroll, { timeout: 3000 }).catch(async () => {
    assert.fail(`Itinerary scroll was not restored: expected ${itineraryScroll}, actual ${await page.evaluate(() => window.scrollY)}`);
  });
  assert.equal(await card.evaluate(element => element === window.__navigationCard), true, 'Changing panels preserves itinerary DOM');
  assert.equal(await card.getAttribute('open'), '');
  assert.equal(await form.locator('[name="comment"]').inputValue(), 'טיוטת משוב TEST ONLY שלא נשמרה');
  assert.equal(await page.locator('#timeline .pt-day-button').nth(1).getAttribute('aria-pressed'), 'true');
  await page.locator('#langBtn').click();
  await assertActivePanel(page, 'itinerary');
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.equal(await page.locator('#timeline .pt-day-button').nth(1).getAttribute('aria-pressed'), 'true');
  assert.equal(await card.getAttribute('open'), '');
  await openDetailsAncestors(card.locator('.cf-activity-form'));
  assert.equal(await card.locator('.cf-activity-form [name="comment"]').inputValue(), 'טיוטת משוב TEST ONLY שלא נשמרה');
  assert.equal(await page.evaluate(() => window.__testRpcWrites.length), 0);
  await page.goBack();
  await assertActivePanel(page, 'home');
});

test('Android Back skips utility tabs and returns to the most recently used Home or Itinerary', async t => {
  const page = await openFixture(t);
  const initialHistory = await page.evaluate(() => history.length);
  for (const name of ['destination', 'itinerary', 'documents', 'contact']) {
    await chooseTab(page, name);
    await assertActivePanel(page, name);
  }
  assert.equal(await page.evaluate(() => history.length), initialHistory + 2,
    'Home and Itinerary anchor entries are kept, but utility tabs do not accumulate');
  assert.equal(new URL(page.url()).searchParams.get('trip'), 'synthetic-test-token');
  assert.equal(new URL(page.url()).hash, '#contact');
  await page.goBack();
  await assertActivePanel(page, 'itinerary');
  assert.equal(new URL(page.url()).searchParams.get('trip'), 'synthetic-test-token', 'Back keeps the personal trip link');
  await page.goForward();
  await assertActivePanel(page, 'contact');

  // Visiting Home makes Home the new anchor; only one step is needed back.
  await chooseTab(page, 'home');
  await chooseTab(page, 'documents');
  await chooseTab(page, 'destination');
  await page.goBack();
  await assertActivePanel(page, 'home');

  // Re-enter Itinerary; after changing multiple utility tabs Back picks it.
  await chooseTab(page, 'itinerary');
  await chooseTab(page, 'destination');
  await chooseTab(page, 'contact');
  await page.goBack();
  await assertActivePanel(page, 'itinerary');
  assert.equal(await page.evaluate(() => window.__testRpcWrites.length), 0);
});

test('the anchor button returns via Back without duplicating Home or Itinerary, and Forward keeps the last anchor', async t => {
  const page = await openFixture(t);
  const initialLength = await page.evaluate(() => history.length);
  await chooseTab(page, 'destination');
  assert.equal(await page.evaluate(() => history.length), initialLength + 1);
  await chooseTab(page, 'home');
  await assertActivePanel(page, 'home');
  assert.equal(new URL(page.url()).hash, '#home');
  // Returning via the home button has not inserted a duplicate Home entry.
  await chooseTab(page, 'itinerary');
  await chooseTab(page, 'documents');
  const beforeReturn = await page.evaluate(() => history.length);
  await chooseTab(page, 'itinerary');
  await assertActivePanel(page, 'itinerary');
  assert.equal(await page.evaluate(() => history.length), beforeReturn,
    'Anchor button consumes history Back rather than pushing another anchor');
  await page.goForward();
  await assertActivePanel(page, 'documents');
  // A restored Forward entry still remembers Itinerary as its anchor.
  await chooseTab(page, 'itinerary');
  await assertActivePanel(page, 'itinerary');
  assert.equal(new URL(page.url()).searchParams.get('trip'), 'synthetic-test-token');
});

test('deep-link and reload keep the most recent anchor instead of walking intermediate utility tabs', async t => {
  const page = await openFixture(t, {hash:'#docs'});
  await assertActivePanel(page, 'documents');
  await page.goBack();
  await assertActivePanel(page, 'home');
  await chooseTab(page, 'itinerary');
  await chooseTab(page, 'contact');
  await chooseTab(page, 'destination');
  await page.reload();
  await assertActivePanel(page, 'destination');
  await page.goBack();
  await assertActivePanel(page, 'itinerary');
  assert.equal(new URL(page.url()).searchParams.get('trip'), 'synthetic-test-token');
  assert.equal(await page.evaluate(() => window.__testRpcWrites.length), 0);
});

test('tab and Android Back transitions are subtle, interruptible and respect reduced motion', async t => {
  const recordTransitions = () => {
    window.__panelTransitions = [];
    const nativeAnimate = Element.prototype.animate;
    Element.prototype.animate = function (frames, timing) {
      if (this.matches?.('[data-client-panel]')) {
        window.__panelTransitions.push({panel: this.dataset.clientPanel, frames, timing});
      }
      return nativeAnimate.call(this, frames, timing);
    };
  };
  const page = await openFixture(t, {initScript: recordTransitions});
  const transitions = () => page.evaluate(() => window.__panelTransitions);
  assert.equal((await transitions()).length, 0, 'Initial home load is not animated');

  await chooseTab(page, 'destination');
  await chooseTab(page, 'itinerary');
  let seen = await transitions();
  assert.deepEqual(seen.map(item => item.panel), ['destination', 'itinerary']);
  for (const item of seen) {
    assert.equal(item.timing.duration, 220, 'Transition is short enough to feel responsive');
    assert.equal(item.frames[0].opacity, 0.55, 'Entrance fades in instead of appearing abruptly');
    assert.equal(item.frames[0].transform, 'translateY(8px)', 'Entrance moves only eight pixels');
    assert.equal(item.frames[1].opacity, 1);
  }
  await page.goBack();
  await assertActivePanel(page, 'home');
  seen = await transitions();
  assert.deepEqual(seen.map(item => item.panel), ['destination', 'itinerary', 'home'],
    'System Back uses the same smooth transition');

  await page.locator('#langBtn').click();
  assert.equal((await transitions()).length, 3, 'Language re-render does not replay the transition');
  await page.emulateMedia({reducedMotion: 'reduce'});
  await chooseTab(page, 'documents');
  await chooseTab(page, 'contact');
  await page.goBack();
  await assertActivePanel(page, 'home');
  assert.equal((await transitions()).length, 3, 'Reduced-motion preference suppresses both tabs and Back animation');
  assert.equal(new URL(page.url()).searchParams.get('trip'), 'synthetic-test-token');

  await page.emulateMedia({reducedMotion: 'no-preference'});
  await chooseTab(page, 'destination');
  await chooseTab(page, 'itinerary');
  await assertActivePanel(page, 'itinerary');
  assert.equal((await transitions()).length, 5, 'Quick successive tab changes can replace an in-progress animation');

  const deepLink = await openFixture(t, {hash: '#documents', initScript: recordTransitions});
  assert.equal((await deepLink.evaluate(() => window.__panelTransitions.length)), 0,
    'Opening a deep link does not flash or slide the initial panel');
});

test('direct and legacy deep links return Home once after reload and then exit normally', async t => {
  const page = await openFixture(t);
  await page.goto(`${baseURL}/offline.html`);
  await page.goto(`${baseURL}/?trip=synthetic-test-token#docs`);
  await panel(page, 'documents').waitFor({state: 'visible'});
  await page.reload();
  await panel(page, 'documents').waitFor({state: 'visible'});
  await page.goBack();
  await assertActivePanel(page, 'home');
  assert.equal(new URL(page.url()).searchParams.get('trip'), 'synthetic-test-token', 'Direct links keep the same trip on Home');
  await page.goBack();
  assert.equal(new URL(page.url()).pathname, '/offline.html', 'Reload must not add a second Home history entry');
  const alias = await openFixture(t, {hash: '#schedule'});
  await assertActivePanel(alias, 'itinerary');
  await alias.goBack();
  await assertActivePanel(alias, 'home');
  const details = await openFixture(t, {hash: '#trip-details'});
  await assertActivePanel(details, 'home');
  assert.equal(await details.locator('#homeTripDetails').getAttribute('open'), '', 'Legacy trip-details deep link opens Home details');
  await chooseTab(details, 'itinerary');
  await details.goBack();
  await assertActivePanel(details, 'home');
  assert.equal(await details.locator('#homeTripDetails').getAttribute('open'), '', 'Return preserves expanded Home details');
});

for (const scenario of [
  { name: 'today in the customer timezone', fixedTime: '2026-11-10T22:30:00Z', expectedDay: 1 },
  { name: 'before departure', fixedTime: '2026-11-08T12:00:00Z', expectedDay: 0 },
  { name: 'after returning home', fixedTime: '2026-11-15T12:00:00Z', expectedDay: 0 },
  { name: 'an unmatched official date range despite a stale day matching today', fixedTime: '2026-11-10T22:30:00Z', expectedDay: 0, startDate: '2026-11-12', endDate: '2026-11-14' },
]) {
  test(`the initial itinerary day uses ${scenario.name} while keeping home active`, async t => {
    const options = { fixedTime: scenario.fixedTime };
    if (scenario.startDate) {
      const trip = navigationTrip();
      trip.start_date = scenario.startDate;
      trip.end_date = scenario.endDate;
      options.trips = [trip];
    }
    const page = await openFixture(t, options);
    await assertActivePanel(page, 'home');
    await chooseTab(page, 'itinerary');
    assert.equal(await page.locator('#timeline .pt-day-button').nth(scenario.expectedDay).getAttribute('aria-pressed'), 'true');
    await page.locator('#langBtn').click();
    await assertActivePanel(page, 'itinerary');
    assert.equal(await page.locator('#timeline .pt-day-button').nth(scenario.expectedDay).getAttribute('aria-pressed'), 'true');
  });
}

test('documents use populated categories, conservative filename inference and safe links', async t => {
  const trip = navigationTrip();
  trip.documents.push(
    { name: 'flight-ticket-TEST.pdf', url: 'https://documents.example.test/boarding.pdf' },
    { name: 'קובץ לא מזוהה TEST ONLY', url: 'https://documents.example.test/unknown.pdf', category: 'constructor' },
    { name: 'סוג מסמך ישן TEST ONLY', url: 'https://documents.example.test/legacy-category.pdf', category: {toString: 'legacy'} },
    { name: 'קישור לא תקין TEST ONLY', url: 'javascript:alert(1)', category: 'other' },
  );
  const page = await openFixture(t, { trips: [trip] });
  await chooseTab(page, 'documents');
  const groups = page.locator('.pt-document-group');
  assert.equal(await groups.count(), 4);
  for (const category of ['flights', 'hotel', 'tickets', 'other']) assert.equal(await page.locator(`.pt-document-group[data-document-category="${category}"]`).count(), 1);
  assert.equal(await page.locator('[data-document-category="flights"] a[href="https://documents.example.test/boarding.pdf"]').count(), 1);
  assert.equal(await page.locator('[data-document-category="other"] a[href="https://documents.example.test/unknown.pdf"]').count(), 1);
  assert.equal(await page.locator('[data-document-category="other"] a[href="https://documents.example.test/legacy-category.pdf"]').count(), 1);
  assert.equal(await page.locator('#client-documents a[href^="javascript:"]').count(), 0);
  const onlyFlights = navigationTrip();
  onlyFlights.documents = [onlyFlights.documents[0]];
  const sparse = await openFixture(t, { trips: [onlyFlights] });
  await chooseTab(sparse, 'documents');
  assert.equal(await sparse.locator('.pt-document-group').count(), 1, 'Empty categories are omitted');
});

test('contact methods are real phone, WhatsApp and email links, with an honest empty state', async t => {
  const page = await openFixture(t);
  await chooseTab(page, 'contact');
  assert.equal(await page.locator('#client-contact a[href="tel:0500000000"]').count(), 1);
  assert.equal(await page.locator('#contactWa').getAttribute('href'), 'https://wa.me/972500000000',
    'Contact must open an empty WhatsApp chat without a prefilled greeting or query string');
  assert.equal(await page.locator('#client-contact a[href="mailto:travel@example.test"]').count(), 1);
  assert.equal(await page.locator('#client-contact a[href="#"]').count(), 0);
  assert.equal(await page.locator('#contactEmpty').isVisible(), false);
  for (const email of ['', 'javascript:alert(1)']) {
    const empty = await openFixture(t, { settings: { ...settings, contact_phone: '', whatsapp_phone: '', email, website: '' } });
    await chooseTab(empty, 'contact');
    assert.equal(await empty.locator('#client-contact a[href^="tel:"], #client-contact a[href^="mailto:"], #client-contact a[href^="https://wa.me/"]').count(), 0);
    assert.equal(await empty.locator('#client-contact a[href="#"]').count(), 0);
    assert.equal(await empty.locator('#contactEmpty').isVisible(), true);
    assert.match(await empty.locator('#contactEmpty').innerText(), /קשר|סוכן|זמינ/);
    await assertNoOverflow(empty);
  }
});

test('the hero uses the first safe supplied photo and falls back cleanly when a photo is unavailable', async t => {
  const trip = navigationTrip();
  trip.itinerary[0].image_url = 'javascript:alert(1)';
  trip.itinerary[1].image_url = 'https://images.example.test/first-real-photo.svg';
  trip.itinerary[2].image_url = 'https://images.example.test/second-real-photo.svg';
  const page = await openFixture(t, { trips: [trip] });
  const photo = page.locator('#client-home .hero-photo');
  await photo.waitFor({ state: 'visible' });
  assert.equal(await photo.getAttribute('src'), trip.itinerary[1].image_url);
  await page.waitForFunction(() => document.querySelector('#client-home .hero-photo')?.naturalWidth > 0);
  assert.equal(await page.locator('#clientPage img[src^="javascript:"]').count(), 0);
  const failedTrip = navigationTrip();
  failedTrip.itinerary[0].image_url = 'https://images.example.test/failed-photo.jpg';
  const failed = await openFixture(t, { trips: [failedTrip] });
  await failed.waitForFunction(() => {
    const image = document.querySelector('#client-home .hero-photo');
    return !image || (image.complete && image.hidden);
  });
  assert.equal(await failed.locator('#client-home .hero-photo:visible').count(), 0);
  assert.equal(await failed.locator('#client-home .hero.has-photo').count(), 0);
  const noPhoto = navigationTrip();
  noPhoto.itinerary.forEach(item => { item.image_url = 'data:text/html,unsafe'; });
  const fallback = await openFixture(t, { trips: [noPhoto] });
  assert.equal(await fallback.locator('#client-home .hero-photo:visible').count(), 0);
  assert.equal(await fallback.locator('#clientPage img[src^="data:text/html"]').count(), 0);
});

test('a pending report survives panel changes, hidden panels stay out of focus and the final form clears the fixed navigation', async t => {
  const page = await openFixture(t);
  await chooseTab(page, 'itinerary');
  const card = page.locator('details[data-activity-id="test-museum"]');
  await card.locator(':scope > summary').click();
  const form = card.locator('.cf-activity-form');
  await openDetailsAncestors(form);
  await form.locator('[name="status"][value="done"]').check();
  await form.locator('[name="comment"]').fill('דיווח בדיקה שנשמר בזמן מעבר בין מסכים');
  await page.evaluate(() => { window.__testDelay.pt_feedback_save_activity = true; });
  await form.locator('button[type="submit"]').click();
  await page.waitForFunction(() => window.__testPending.some(item => item.key === 'pt_feedback_save_activity'));
  assert.equal(await form.locator('button[type="submit"]').isDisabled(), true);
  await chooseTab(page, 'contact');
  await page.evaluate(() => window.__testRelease('pt_feedback_save_activity'));
  await page.waitForFunction(() => document.querySelector('[data-cf-activity="test-museum"] .cf-current-status')?.dataset.status === 'done');
  await assertActivePanel(page, 'contact');
  await page.locator('#langBtn').focus();
  for (let step = 0; step < 16; step += 1) {
    await page.keyboard.press('Tab');
    const focusedPanel = await page.evaluate(() => document.activeElement?.closest('[data-client-panel]')?.dataset.clientPanel || null);
    assert.ok(focusedPanel === null || focusedPanel === 'contact', 'Hidden client panels cannot receive keyboard focus');
  }
  await chooseTab(page, 'itinerary');
  assert.equal(await card.getAttribute('open'), '');
  assert.equal(await form.locator('[name="comment"]').inputValue(), 'דיווח בדיקה שנשמר בזמן מעבר בין מסכים');
  assert.equal(await form.locator('button[type="submit"]').isDisabled(), false);
  assert.equal(await page.evaluate(() => window.__testRpcWrites.filter(write => write.rpc === 'pt_feedback_save_activity').length), 1);
  // The vacation/service review now belongs to the Contact tab, not Itinerary.
  assert.equal(await page.locator('#client-itinerary .cf-trip-form').count(), 0);
  await chooseTab(page, 'contact');
  const review = page.locator('#client-contact .cf-trip-form');
  await openDetailsAncestors(review);
  for (const width of [360, 393]) {
    await page.setViewportSize({ width, height: 851 });
    await page.evaluate(() => window.scrollTo({ top: document.scrollingElement.scrollHeight, behavior: 'instant' }));
    const button = await review.locator('button[type="submit"]').boundingBox();
    const navigation = await page.locator('#clientNav').boundingBox();
    assert.ok(button && navigation && button.y + button.height <= navigation.y - 3, `The last form action clears fixed navigation at ${width}px`);
    await assertNoOverflow(page);
  }
});

test('activity expansion is exclusive, preserves optional feedback drafts and keeps the new heading reachable', async t => {
  const page = await openFixture(t);
  await chooseTab(page, 'itinerary');
  const breakfast = page.locator('.pt-activity[data-activity-id="test-breakfast"]');
  const museum = page.locator('.pt-activity[data-activity-id="test-museum"]');
  await breakfast.locator(':scope > summary').click();
  const breakfastReport = breakfast.locator('.cf-report-details');
  await breakfastReport.locator(':scope > summary').click();
  await breakfastReport.locator('[name="comment"]').fill('טיוטה נשמרת כשפותחים אטרקציה אחרת TEST ONLY');
  await museum.locator(':scope > summary').click();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await breakfast.getAttribute('open'), null);
  assert.equal(await museum.getAttribute('open'), '');
  assert.equal(await page.locator('.pt-activity[open]').count(), 1);
  const heading = await museum.locator(':scope > summary').boundingBox();
  const header = await page.locator('.client-header').boundingBox();
  const nav = await page.locator('#clientNav').boundingBox();
  assert.ok(heading && header && nav && heading.y >= header.y + header.height - 2 && heading.y + heading.height <= nav.y, 'The opened heading remains visible between the header and bottom navigation');
  await museum.locator('.cf-request-details > summary').click();
  await museum.locator('.cf-report-details > summary').click();
  assert.equal(await museum.getAttribute('open'), '', 'Nested optional actions do not close their parent activity');
  assert.equal(await page.locator('.pt-activity[open]').count(), 1);
  await breakfast.locator(':scope > summary').focus();
  await page.keyboard.press('Enter');
  assert.equal(await museum.getAttribute('open'), null);
  assert.equal(await breakfast.getAttribute('open'), '');
  assert.equal(await breakfastReport.locator('[name="comment"]').inputValue(), 'טיוטה נשמרת כשפותחים אטרקציה אחרת TEST ONLY');
  assert.equal(await page.evaluate(() => window.__testRpcWrites.length), 0);
});

test('a dedicated cover and crop take precedence over activity photos while unsafe cover data falls back', async t => {
  const trip = navigationTrip();
  trip.cover_image_url = 'https://images.example.test/destination-cover.jpg';
  trip.cover_focus_x = 22;
  trip.cover_focus_y = 81;
  const page = await openFixture(t, { trips: [trip] });
  await page.waitForFunction(() => document.querySelector('.hero-photo')?.naturalWidth > 0);
  assert.equal(await page.locator('.hero-photo').getAttribute('src'), trip.cover_image_url);
  assert.equal(await page.locator('.hero-photo').evaluate(element => getComputedStyle(element).objectPosition), '22% 81%');
  await page.reload();
  await page.locator('#clientNav').waitFor();
  assert.equal(await page.locator('.hero-photo').getAttribute('src'), trip.cover_image_url);
  for (const invalid of ['javascript:alert(1)', 'data:image/svg+xml;base64,PHN2Zy8+', 'data:text/html;base64,PHNjcmlwdD4=']) {
    const unsafeTrip = { ...navigationTrip(), cover_image_url: invalid, cover_focus_x: -4, cover_focus_y: 101 };
    const unsafe = await openFixture(t, { trips: [unsafeTrip] });
    await unsafe.locator('.hero-photo').waitFor();
    assert.equal(await unsafe.locator('.hero-photo').getAttribute('src'), unsafeTrip.itinerary[0].image_url);
    assert.equal(await unsafe.locator('#clientPage img[src^="javascript:"], #clientPage img[src^="data:image/svg"], #clientPage img[src^="data:text/html"]').count(), 0);
  }
});

test('the configured destination timezone selects the destination day rather than the device day', async t => {
  const trip = navigationTrip();
  trip.destination_timezone = 'America/New_York';
  const page = await openFixture(t, { trips: [trip], fixedTime: '2026-11-10T22:30:00Z', timezoneId: 'Asia/Jerusalem' });
  await chooseTab(page, 'itinerary');
  assert.equal(await page.locator('.pt-day-button').nth(0).getAttribute('aria-pressed'), 'true', 'New York is still November 10 while the device is November 11');
  assert.equal(await page.locator('#itineraryTimezone').isVisible(), true);
  assert.match(await page.locator('#itineraryTimezone').innerText(), /שעות המסלול לפי הזמן המקומי ביעד/);
  assert.doesNotMatch(await page.locator('#itineraryTimezone').innerText(), /America\/New_York|Asia\/Jerusalem/);
  await page.locator('#langBtn').click();
  assert.equal(await page.locator('.pt-day-button').nth(0).getAttribute('aria-pressed'), 'true');
  const invalid = await openFixture(t, { trips: [{ ...trip, destination_timezone: 'Invalid/Timezone' }], fixedTime: '2026-11-10T22:30:00Z' });
  await chooseTab(invalid, 'itinerary');
  assert.equal(await invalid.locator('.pt-day-button').nth(1).getAttribute('aria-pressed'), 'true', 'Unconfigured legacy timezone falls back to the device without inventing a destination zone');
});

function georgiaTrip(destination = 'גיאורגיה · TEST ONLY') {
  return {...navigationTrip(), destination, destination_timezone: 'Asia/Tbilisi'};
}

test('the destination guide resolves the country, preserves Documents and provides safe current-service links in Hebrew and English', async t => {
  const page = await openFixture(t, {trips: [georgiaTrip('טביליסי, גאורגיה · TEST ONLY')], hash: '#destination'});
  await assertActivePanel(page, 'destination');
  const guide = page.locator('#destinationGuide');
  assert.match(await guide.innerText(), /גאורגיה|גיאורגיה/);
  assert.match(await guide.innerText(), /3,941,100|3.94|3,941.1/);
  assert.equal(await guide.locator('[data-guide-phrase]').count(), 13);
  const image = guide.locator('img').first();
  await image.waitFor();
  await page.waitForFunction(() => document.querySelector('#destinationGuide img')?.naturalWidth > 0);
  assert.match(await image.getAttribute('src'), /georgia\.jpg$/);
  const translate = guide.locator('a[href^="https://translate.google.com/"]').first();
  const translation = new URL(await translate.getAttribute('href'));
  assert.equal(translation.searchParams.get('sl'), 'he');
  assert.equal(translation.searchParams.get('tl'), 'ka');
  const currency = new URL(await guide.locator('[data-guide-card="currency"]').getAttribute('href'));
  assert.equal(currency.origin, 'https://www.google.com');
  assert.equal(currency.pathname, '/search');
  assert.equal(currency.searchParams.get('q'), '1 GEL to ILS');
  assert.equal(currency.searchParams.get('hl'), 'he');
  assert.match(await guide.innerText(), /ILS/);
  assert.match(await guide.innerText(), /GEL/);
  assert.doesNotMatch(await guide.innerText(), /שער יציג/);
  assert.equal(await guide.locator('a[href^="https://www.google.com/maps"]').count() >= 1, true);
  const unsafe = await guide.locator('a[href^="http"]').evaluateAll(links => links.filter(a => a.target !== '_blank' || !a.rel.includes('noopener') || !a.rel.includes('noreferrer') || a.referrerPolicy !== 'no-referrer').map(a => a.href));
  assert.deepEqual(unsafe, []);
  assert.equal(await guide.locator('a[href="tel:112"]').count(), 1);
  assert.equal(await guide.locator('a[href="tel:+995322556500"]').count(), 1);
  await screenshot(page, 'destination-guide-android-he.png');
  await page.locator('#langBtn').click();
  await assertActivePanel(page, 'destination');
  assert.equal(await page.locator('html').getAttribute('dir'), 'ltr');
  assert.match(await guide.innerText(), /Georgia/);
  assert.equal(await guide.locator('[data-guide-phrase]').count(), 13);
  const englishCurrency = new URL(await guide.locator('[data-guide-card="currency"]').getAttribute('href'));
  assert.equal(englishCurrency.origin, 'https://www.google.com');
  assert.equal(englishCurrency.pathname, '/search');
  assert.equal(englishCurrency.searchParams.get('q'), '1 GEL to ILS');
  assert.equal(englishCurrency.searchParams.get('hl'), 'en');
  await screenshot(page, 'destination-guide-android-en.png');
  await chooseTab(page, 'documents');
  assert.equal(await page.locator('#docs a').count(), 4);
  assert.equal(new URL(page.url()).searchParams.get('trip'), 'synthetic-test-token');
  assert.equal(await page.evaluate(() => window.__testWrites.length + window.__testRpcWrites.length), 0, 'Country guides never write customer data');
});

test('destination clocks use the actual timezone and adapt the difference from Israel to summer time', async t => {
  for (const [fixedTime, expected] of [['2026-01-15T12:00:00Z', 2], ['2026-07-15T12:00:00Z', 1]]) {
    const page = await openFixture(t, {trips: [georgiaTrip()], hash: '#destination', fixedTime, timezoneId: 'America/New_York'});
    const clock = page.locator('[data-guide-card="clock"]');
    assert.match(await clock.innerText(), /16:00/);
    assert.equal(await page.evaluate(at => window.DestinationGuide.clockSnapshot('Asia/Tbilisi', 'he', at).differenceMinutes, fixedTime), expected * 60);
    assert.match(await clock.innerText(), expected === 2 ? /שעתיים/ : /בשעה/);
    assert.doesNotMatch(await clock.innerText(), /12:00/);
  }
});

test('unknown destinations show an honest empty guide while all existing trip screens remain available', async t => {
  const trip = {...navigationTrip(), destination: 'יעד בדיקה לא מוכר TEST ONLY'};
  const page = await openFixture(t, {trips: [trip], hash: '#destination'});
  assert.match(await page.locator('#destinationGuide').innerText(), /עדיין|בהמשך|בקרוב/);
  assert.equal(await page.locator('#destinationGuide [data-guide-phrase], #destinationGuide [data-guide-card]').count(), 0);
  assert.doesNotMatch(await page.locator('#destinationGuide').innerText(), /GEL|גיאורגיה|גאורגיה/);
  await screenshot(page, 'destination-guide-unavailable-android.png');
  for (const key of ['home', 'itinerary', 'documents', 'contact']) {
    await chooseTab(page, key);
    await assertActivePanel(page, key);
  }
  await chooseTab(page, 'home');
  await page.locator('#homeTripDetails > summary').click();
  assert.equal(await page.locator('#hotelText').isVisible(), true);
  await page.locator('#langBtn').click();
  await chooseTab(page, 'destination');
  assert.match(await page.locator('#destinationGuide').innerText(), /not.*available|soon|being prepared/i);
});

test('country guide cards and phrasebook fit narrow Android and desktop viewports in both directions', async t => {
  const page = await openFixture(t, {trips: [georgiaTrip('Batumi, Georgia TEST ONLY')], hash: '#destination'});
  for (const width of [320, 360, 393, 1280]) {
    await page.setViewportSize({width, height: 851});
    for (let language = 0; language < 2; language++) {
      await page.locator('.dg-dictionary').evaluate(element => {element.open = true;});
      await page.locator('.dg-travel').evaluate(element => {element.open = true;});
      await assertNoOverflow(page);
      const clipped = await page.locator('#destinationGuide a, #destinationGuide button').evaluateAll(items => items.filter(item => {
        const box = item.getBoundingClientRect();
        return box.width > 0 && (box.left < -1 || box.right > document.documentElement.clientWidth + 1);
      }).map(item => item.textContent));
      assert.deepEqual(clipped, []);
      await page.locator('#langBtn').click();
    }
  }
  assert.match(await page.locator('[data-guide-card="weather"]').innerText(), /בטומי|Batumi/);
  await screenshot(page, 'destination-guide-desktop.png');
});

test('an unrecorded language rejects an English default, discovers its matching voice and stops when leaving', async t => {
  const initScript = () => {
    const events = new EventTarget();
    let voices = [{name: 'English TEST ONLY', lang: 'en-US', voiceURI: 'test-en', default: true, localService: true}];
    window.__testSpeech = {spoken: [], cancelled: 0, current: null};
    const synthesis = {
      getVoices: () => voices,
      addEventListener: events.addEventListener.bind(events),
      removeEventListener: events.removeEventListener.bind(events),
      cancel() { window.__testSpeech.cancelled++; },
      speak(utterance) {
        window.__testSpeech.spoken.push({text: utterance.text, lang: utterance.lang, voice: utterance.voice?.lang});
        window.__testSpeech.current = utterance;
        queueMicrotask(() => utterance.onstart?.({}));
      }
    };
    Object.defineProperty(window, 'speechSynthesis', {configurable: true, value: synthesis});
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {configurable: true, value: class {constructor(text) {this.text = text;}}});
    window.__installNauruanVoice = () => {
      voices = [...voices, {name: 'Nauruan TEST ONLY', lang: 'na-NR', voiceURI: 'test-na', localService: true}];
      events.dispatchEvent(new Event('voiceschanged'));
    };
  };
  const page = await openFixture(t, {trips: [{...georgiaTrip(), destination:'נאורו'}], hash: '#destination', initScript});
  await page.locator('.dg-dictionary > summary').click();
  await page.locator('[data-dg-language]').selectOption('na');
  assert.equal(await page.locator('[data-guide-speak]:visible').count(), 0, 'An English default cannot pronounce an unrecorded Nauruan phrase');
  assert.deepEqual(await page.evaluate(() => window.__testSpeech.spoken), [], 'No unrelated device voice is invoked');
  await page.evaluate(() => window.__installNauruanVoice());
  await page.waitForFunction(() => [...document.querySelectorAll('[data-guide-speak]')].filter(item => !item.hidden).length === 10);
  const first = page.locator('[data-guide-speak]').first();
  await first.click();
  await page.waitForFunction(() => window.__testSpeech.spoken.length === 1);
  const spoken = await page.evaluate(() => window.__testSpeech.spoken[0]);
  assert.equal(spoken.lang, 'na-NR');
  assert.equal(spoken.voice, 'na-NR');
  assert.equal(spoken.text, 'Ekamowir omo');
  assert.equal(await first.getAttribute('aria-pressed'), 'true');
  await screenshot(page, 'destination-phrasebook-android.png');
  await chooseTab(page, 'home');
  assert.equal(await page.evaluate(() => window.__testSpeech.cancelled), 1);
  await chooseTab(page, 'destination');
  await first.click();
  await page.evaluate(() => window.__testSpeech.current.onend?.({}));
  await page.waitForFunction(() => document.querySelector('[data-guide-speak]').getAttribute('aria-pressed') === 'false');
  await page.locator('#langBtn').click();
  await page.locator('.dg-dictionary > summary').click();
  await page.locator('[data-dg-language]').selectOption('na');
  await page.locator('[data-guide-speak]').first().click();
  assert.equal((await page.evaluate(() => window.__testSpeech.spoken)).at(-1).voice, 'na-NR');
  await assertNoOverflow(page);
});

test('a device without speech APIs keeps sourced audio, the phrasebook and general translation link usable', async t => {
  const page = await openFixture(t, {trips: [georgiaTrip()], hash: '#destination', initScript: () => {
    Object.defineProperty(window, 'speechSynthesis', {configurable: true, value: undefined});
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {configurable: true, value: undefined});
  }});
  await page.locator('.dg-dictionary > summary').click();
  assert.equal(await page.locator('[data-guide-phrase]').count(), 13);
  assert.equal(await page.locator('[data-guide-speak]:visible').count(), 13);
  assert.equal(await page.locator('[data-guide-speak="hello"]').isVisible(), true);
  assert.match(await page.locator('.dg-phrases').innerText(), /გამარჯობა/);
  assert.equal(await page.locator('[data-guide-card="language"]').getAttribute('target'), '_blank');
});

test('the configured business number keeps working call and WhatsApp links without displaying the number', async t => {
  const page = await openFixture(t, {settings: {...settings, contact_phone: '+972583283262', whatsapp_phone: '+972583283262'}});
  await chooseTab(page, 'contact');
  assert.equal(await page.locator('#contactPhoneDisplay').count(), 0);
  assert.equal(await page.locator('#callBtn').getAttribute('href'), 'tel:+972583283262');
  assert.equal(await page.locator('#contactWa').getAttribute('href'), 'https://wa.me/972583283262');
  assert.doesNotMatch(await page.locator('#client-contact').innerText(), /05-832-832-62|0583283262|\+972583283262/);
});

test('the same destination renderer accepts another country from the catalog without changing its code', async t => {
  const page = await openFixture(t, {hash: '#destination'});
  await page.evaluate(() => {
    const guide = {
      code: 'ZZ', names: {he: 'יעד סינתטי בלבד', en: 'Zedland TEST ONLY'}, aliases: ['Zedland'],
      flag: '', summary: {he: 'נתוני בדיקה בלבד', en: 'Synthetic guide data only'},
      population: {value: 12345, asOf: '2026-01-01'},
      capital: {names: {he: 'עיר בדיקה', en: 'ZedCity TEST ONLY'}, mapQuery: 'ZedCity TEST ONLY'},
      currency: {code: 'ZZZ', names: {he: 'מטבע בדיקה', en: 'Synthetic currency'}},
      languages: [{code: 'zz', locale: 'zz-ZZ', names: {he: 'שפת בדיקה', en: 'Synthetic language'}}],
      timezone: 'Etc/UTC', cities: [{names: {he: 'עיר בדיקה', en: 'ZedCity TEST ONLY'}, timezone: 'Etc/UTC', weatherQuery: 'ZedCity TEST ONLY weather'}],
      facts: [{text: {he: 'עובדת בדיקה', en: 'Synthetic fact'}}], phrases: []
    };
    window.DestinationGuideData = {version: 1, guides: [guide]};
    window.ClientView.render({...window.__testTrips[0], destination: 'Zedland TEST ONLY'}, {}, 'en', {resetNavigation: true});
  });
  await assertActivePanel(page, 'destination');
  assert.match(await page.locator('#destinationGuide').innerText(), /Zedland TEST ONLY/);
  assert.match(await page.locator('[data-guide-card="currency"]').innerText(), /ZZZ/);
  const currency = new URL(await page.locator('[data-guide-card="currency"]').getAttribute('href'));
  assert.equal(currency.origin, 'https://www.google.com');
  assert.equal(currency.pathname, '/search');
  assert.equal(currency.searchParams.get('q'), '1 ZZZ to ILS', 'Currency conversion uses the selected country rather than a hardcoded Georgian currency');
  assert.equal(currency.searchParams.get('hl'), 'en');
  assert.match(await page.locator('[data-guide-card="capital"]').innerText(), /ZedCity TEST ONLY/);
  assert.doesNotMatch(await page.locator('#destinationGuide').innerText(), /Georgia|GEL|גיאורגיה/);
  assert.equal(await page.evaluate(() => window.__testWrites.length + window.__testRpcWrites.length), 0);
});

test('home shows a countdown before the trip and the next activity during it, opening today’s itinerary', async t => {
  const before = await openFixture(t);
  const card = before.locator('#homeNext');
  await card.waitFor({ state: 'visible' });
  assert.equal(await card.getAttribute('data-state'), 'before');
  assert.equal(await before.locator('#homeNextTitle').innerText(), 'עוד 4 ימים לחופשה');

  const trip = navigationTrip();
  trip.destination_timezone = 'Europe/Rome';
  // 07:00 UTC is 08:00 in Rome on the first trip day; breakfast at 08:30 is next.
  const during = await openFixture(t, { trips: [trip], fixedTime: '2026-11-10T07:00:00Z', viewport: { width: 360, height: 740 } });
  const live = during.locator('#homeNext');
  await live.waitFor({ state: 'visible' });
  assert.equal(await live.getAttribute('data-state'), 'today');
  assert.equal(await during.locator('#homeNextLabel').innerText(), 'הבא בתור היום');
  assert.equal(await during.locator('#homeNextTitle').innerText(), 'קפה בשכונה · בדיקה');
  assert.equal(await during.locator('#homeNextMeta').innerText(), '08:30 · בעוד 30 דק׳ · עוד פעילות אחת היום');
  await assertNoOverflow(during);
  const box = await live.boundingBox();
  assert.ok(box.height >= 44, 'the card is a comfortable touch target');
  await screenshot(during, 'home-up-next-he.png');

  await live.click();
  await panel(during, 'itinerary').waitFor({ state: 'visible' });
  await assertActivePanel(during, 'itinerary');
  assert.equal(await during.locator('#timeline .pt-day-button[aria-pressed="true"]').getAttribute('aria-current'), 'date', 'today’s day is selected');

  await tab(during, 'home').click();
  await during.locator('#langBtn').click();
  await during.waitForFunction(() => document.documentElement.lang === 'en');
  assert.equal(await during.locator('#homeNextLabel').innerText(), 'Up next today');
  assert.equal(await during.locator('#homeNextMeta').innerText(), '08:30 · in 30 min · 1 more activity today');
});

test('the up-next card stays hidden after the trip and for legacy text itineraries', async t => {
  const after = await openFixture(t, { fixedTime: '2026-11-20T12:00:00Z' });
  assert.equal(await after.locator('#homeNext').isVisible(), false);
  const legacy = navigationTrip();
  legacy.itinerary = 'יום 1: טקסט חופשי · בדיקה';
  const text = await openFixture(t, { trips: [legacy], fixedTime: '2026-11-10T07:00:00Z' });
  assert.equal(await text.locator('#homeNext').isVisible(), false);
});
