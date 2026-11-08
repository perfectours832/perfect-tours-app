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
const panels = ['home', 'itinerary', 'documents', 'contact'];
const mimeTypes = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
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
    hash = '', fixedTime = '2026-11-06T12:00:00Z', timezoneId = 'Asia/Jerusalem',
    ...overrides
  } = options;
  const config = {
    feedbackEnabled: true, authenticated: false, trips: [navigationTrip()],
    settings: { ...settings, email: 'travel@example.test' }, ...overrides,
  };
  const context = await browser.newContext({ viewport, timezoneId, isMobile: true, hasTouch: true, deviceScaleFactor: 1, serviceWorkers: 'block' });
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

test('the client starts on home and switches explicitly between four accessible mobile panels', async t => {
  const page = await openFixture(t);
  await assertActivePanel(page, 'home');
  assert.equal(await page.locator('#heroTitle').innerText(), navigationTrip().destination);
  assert.match(await page.locator('#heroDates').innerText(), /2026/);
  assert.equal(await page.locator('#client-home #hotelText, #client-home #outbound, #client-home #booking, #client-home #welcome, #client-home #heroGreeting').count(), 0, 'Home contains only the destination cover and dates');
  assert.match(await tab(page, 'documents').innerText(), /פרטי החופשה/);
  await page.waitForFunction(() => document.querySelector('#client-home .hero-photo')?.naturalWidth > 0);
  assert.equal(await page.locator('#client-home .hero-photo').isVisible(), true);
  assert.equal(await page.locator('#clientNav [data-client-tab]').count(), 4);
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
  assert.equal(await page.locator('#flightDetails').getAttribute('open'), null);
  assert.equal(await page.locator('#hotelSection').getAttribute('open'), null);
  await screenshot(page, 'client-documents-android.png');
  await openDetailsAncestors(page.locator('#outbound'));
  await openDetailsAncestors(page.locator('#hotelLink'));
  assert.equal(await page.locator('#client-documents #hotelText').innerText(), navigationTrip().hotel_name);
  assert.equal(await page.locator('#hotelText').isVisible(), true, 'The expanded hotel card contains its hotel name');
  assert.match(await page.locator('#outbound').innerText(), /TEST 101/);
  assert.equal(await page.locator('#hotelLink').isVisible(), true);
  await screenshot(page, 'client-trip-details-android.png');
  await chooseTab(page, 'contact');
  await assertActivePanel(page, 'contact');
  await screenshot(page, 'client-contact-android.png');
  for (const width of [360, 393]) {
    await page.setViewportSize({ width, height: 851 });
    for (const key of panels) {
      await chooseTab(page, key);
      await assertNoOverflow(page);
      if (key === 'home') {
        const hero = await page.locator('#client-home .hero').boundingBox();
        const header = await page.locator('.client-header').boundingBox();
        const navigation = await page.locator('#clientNav').boundingBox();
        assert.ok(hero && header && navigation);
        assert.ok(hero.height >= (navigation.y - header.y - header.height) * .85, 'The cover fills almost all space between header and navigation');
        assert.ok(hero.y + hero.height <= navigation.y - 2 && hero.y + hero.height >= navigation.y - 32, 'The cover ends just above the bottom navigation');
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
  const unknownHash = await openFixture(t, { hash: '#constructor' });
  await assertActivePanel(unknownHash, 'home');
});

test('hash links and Back restore the selected panel without rebuilding itinerary cards or losing drafts', async t => {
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
  // Let the browser finish anchoring after the unsaved-feedback message changes
  // layout; the position we preserve is the one visible when leaving the panel.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const itineraryScroll = await page.evaluate(() => window.scrollY);
  assert.ok(itineraryScroll > 50, 'Itinerary is scrollable for the restoration check');
  await chooseTab(page, 'documents');
  await openDetailsAncestors(page.locator('#welcome'));
  await page.evaluate(() => window.scrollTo({ top: 300, behavior: 'instant' }));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const detailsScroll = await page.evaluate(() => window.scrollY);
  assert.ok(detailsScroll > 50);
  await chooseTab(page, 'contact');
  await page.goBack();
  await panel(page, 'documents').waitFor({ state: 'visible' });
  await assertActivePanel(page, 'documents');
  await page.waitForFunction(expected => Math.abs(window.scrollY - expected) < 3, detailsScroll, { timeout: 3000 });
  await page.goBack();
  await panel(page, 'itinerary').waitFor({ state: 'visible' });
  await assertActivePanel(page, 'itinerary');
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
  assert.equal(await page.locator('#client-contact a[href^="https://wa.me/972500000000"]').count(), 1);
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
  const review = page.locator('.cf-trip-form');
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
