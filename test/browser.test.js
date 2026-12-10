'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const { existsSync } = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { structuredTrip, legacyTrip, mockScript } = require('./fixtures');

const root = path.resolve(__dirname, '..');
let server;
let browser;
let baseURL;
const mimeTypes = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

before(async () => {
  server = http.createServer(async (req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = path.resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
    if (!file.startsWith(`${root}${path.sep}`)) { res.writeHead(403).end(); return; }
    try {
      const contents = await fs.readFile(file);
      res.writeHead(200, { 'Content-Type': mimeTypes[path.extname(file)] || 'application/octet-stream' });
      res.end(contents);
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

async function openFixture(t, options = {}) {
  const { viewport = { width: 393, height: 851 }, pathname = '/?trip=synthetic-test-token', ...mockOptions } = options;
  const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const errors = [];
  const external = [];
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    external.push(url.href);
    if (url.hostname === 'cdn.jsdelivr.net' && /^\/npm\/@supabase\/supabase-js@2(?:\.\d+\.\d+)?$/.test(url.pathname)) {
      return route.fulfill({ status: 200, contentType: 'application/javascript', body: mockScript(mockOptions) });
    }
    if (url.hostname === 'images.example.test') {
      return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="600"><rect width="1000" height="600" fill="#6d8c86"/><path d="M0 450 L220 240 L390 350 L620 140 L1000 430 V600 H0Z" fill="#324f57"/><text x="500" y="520" fill="white" text-anchor="middle" font-family="sans-serif" font-size="32">TEST ONLY · Synthetic attraction image</text></svg>' });
    }
    return route.abort();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  t.after(async () => {
    assert.deepEqual(errors, [], 'No unhandled browser exceptions');
    assert.equal(external.some(url => new URL(url).hostname.endsWith('.supabase.co')), false, 'All Supabase behavior stays inside the mock');
    await context.close();
  });
  await page.goto(`${baseURL}${pathname}`);
  return page;
}

async function assertNoOverflow(page) {
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  assert.ok(dimensions.scroll <= dimensions.width + 1, `Page should fit phone viewport: ${JSON.stringify(dimensions)}`);
}

async function editTrip(page) {
  await page.locator('[data-tab="tripListCard"]').click();
  await page.locator('#tripList [data-action="edit-trip"]').first().click();
  await page.locator('#itineraryEditor').waitFor({ state: 'visible' });
  await page.waitForFunction(() => !document.getElementById('adminPage').inert && !document.getElementById('tripForm').inert);
}

async function chooseCountry(page, name) {
  // New destinations must come from the catalog; legacy text may only stay unchanged.
  await page.locator('#destination').fill(name);
  await page.locator('#destinationOptions').getByRole('option')
    .filter({has: page.getByText(name, {exact: true})}).click();
}

async function waitPublication(page, count = 1) {
  await page.waitForFunction(count => window.__testRpcWrites.filter(write => write.rpc === 'pt_trip_publish_draft').length === count, count);
  await page.waitForFunction(() => !document.getElementById('adminPage').inert && !document.getElementById('tripForm').inert);
}

const draftPayload = (page, index = 0) => page.evaluate(index => window.__testRpcWrites.filter(write => write.rpc === 'pt_trip_save_draft')[index].args.p_data, index);

async function openLegacyDocuments(page) {
  const field = page.locator('#documents');
  const ancestors = field.locator('xpath=ancestor::details');
  for (let i = 0; i < await ancestors.count(); i++) {
    const details = ancestors.nth(i);
    if (await details.getAttribute('open') === null) await details.locator(':scope > summary').click();
  }
}

async function openClientItinerary(page) {
  await page.locator('#clientNav [data-client-tab="itinerary"]').click();
  await page.locator('#client-itinerary').waitFor({ state: 'visible' });
}

test('Peru preview uses real customer UI with three full days and uniformly sized interactive cards', async t => {
  const page = await openFixture(t, {pathname: '/peru-demo.html'});
  await page.locator('#client-itinerary').waitFor({state:'visible'});
  const loading = page.locator('#loading');
  assert.equal(await loading.isVisible(), false,
    'Loading splash must disappear when the customer itinerary is ready');
  const layout = await page.evaluate(() => ({
    customerTop: Math.round(document.getElementById('clientPage').getBoundingClientRect().top),
    loadingHeight: Math.round(document.getElementById('loading').getBoundingClientRect().height)
  }));
  assert.equal(layout.loadingHeight, 0, 'Hidden loading section must not reserve a viewport');
  assert.ok(layout.customerTop <= 1, `Customer app should start at the top: ${JSON.stringify(layout)}`);
  const timeline = page.locator('#timeline');
  assert.equal(await timeline.locator('.pt-day-button').count(), 3);
  assert.match(await timeline.locator('.pt-itinerary-hero').innerText(), /פרו|קוסקו/);
  assert.doesNotMatch(await page.locator('#clientPage').innerText(), /TEST ONLY|טיוטת בדיקה/,
    'Customer-facing demo uses realistic editorial labels');
  assert.equal(await page.locator('#clientPage .peru-demo-notice').count(), 1);
  assert.match(await page.locator('#clientPage .peru-demo-notice').innerText(), /להמחשה בלבד/);
  for (const [index, expected] of [[0,5],[1,6],[2,5]]) {
    await timeline.locator('.pt-day-button').nth(index).click();
    assert.equal(await timeline.locator('.pt-day-heading').count(), 0,
      'Redundant daily summary section is completely removed');
    assert.equal(await timeline.locator('.pt-day-map-frame').count(), 1,
      'Each illustrated Peru day has a real embedded OpenStreetMap frame');
    assert.match(await timeline.locator('.pt-day-map-frame').getAttribute('src'), /^https:\/\/www\.openstreetmap\.org\/export\/embed\.html\?/);
    const route = timeline.locator('.pt-day-map-link');
    assert.match(await route.getAttribute('href'), /^https:\/\/www\.google\.com\/maps\/dir\//);
    assert.equal(await route.count(), 1);
    const cards = timeline.locator('.pt-activity');
    assert.equal(await cards.count(), expected, 'Day '+(index+1)+' has a complete schedule');
    const heights = await cards.locator(':scope > summary').evaluateAll(items =>
      items.map(item => Math.round(item.getBoundingClientRect().height)));
    assert.ok(heights.every(height => height === heights[0] && height === 154),
      'All collapsed attraction headings have identical 154px height: '+JSON.stringify(heights));
    await assertNoOverflow(page);
  }
  await timeline.locator('.pt-day-button').first().click();
  const cards = timeline.locator('.pt-activity');
  await cards.first().locator(':scope > summary').click();
  assert.equal(await cards.first().getAttribute('open'), '');
  await cards.nth(1).locator(':scope > summary').click();
  assert.equal(await cards.first().getAttribute('open'), null);
  assert.equal(await cards.nth(1).getAttribute('open'), '');
  assert.equal(await cards.nth(1).locator('.peru-demo-feedback .cf-details').count(), 2);
  const compact = await cards.nth(1).locator('.peru-demo-feedback > .cf-details > summary').evaluateAll(nodes =>
    nodes.map(node => ({top: Math.round(node.getBoundingClientRect().top),
      height: Math.round(node.getBoundingClientRect().height)})));
  assert.equal(compact.length, 2);
  assert.equal(compact[0].top, compact[1].top, 'Report and change options share one compact row');
  assert.ok(compact.every(x => x.height <= 44), 'Closed feedback actions take no more than one compact row');
  await cards.nth(1).locator('.peru-demo-feedback .cf-details').nth(1).locator(':scope > summary').click();
  await cards.nth(1).locator('[data-demo-request]').fill('נעדיף שעה מאוחרת יותר');
  await cards.nth(1).locator('[data-demo-send]').click();
  assert.match(await cards.nth(1).locator('.peru-demo-result').last().innerText(), /לא נשלח מידע/);
  await cards.nth(1).locator(':scope > summary').click();
  assert.equal(await cards.nth(1).getAttribute('open'), null);
  await fs.mkdir(path.join(root,'artifacts'), {recursive:true});
  await page.screenshot({path:path.join(root,'artifacts','peru-demo-client-android.png'),fullPage:false});
});

test('Android client groups days, keeps summaries compact and distinguishes booked tickets from entry time', async t => {
  const page = await openFixture(t);
  await openClientItinerary(page);
  await page.locator('#timeline .pt-day-button').first().click();
  await page.locator('#timeline details').first().waitFor();
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  assert.equal(await page.locator('html').getAttribute('lang'), 'he');
  await assertNoOverflow(page);
  const cards = page.locator('#timeline details');
  assert.equal(await page.locator('#timeline .pt-day-button').count(), 2);
  assert.equal(await cards.count(), 2);
  assert.match(await cards.first().locator('summary').innerText(), /08:30.*קפה/s, 'Client activities are chronological');
  const museum = cards.filter({ hasText: 'מוזיאון הוותיקן' });
  const summary = museum.locator('summary');
  const summaryText = await summary.innerText();
  assert.match(summaryText, /10:00/);
  assert.match(summaryText, /כרטיס/);
  assert.match(summaryText, /קומה ראשונה/, 'Customer timeline shows a short activity preview');
  assert.doesNotMatch(summaryText, /10:15|כתובת|supplier_reference/,
    'Fixed booking details and internal metadata remain in the opened card');
  assert.equal(await summary.locator('a, button, input').count(), 0);
  assert.equal(await museum.getAttribute('open'), null);
  await summary.click();
  assert.match(await museum.innerText(), /10:15/);
  assert.match(await museum.innerText(), /120|שעתיים|2 שעות/);
  assert.match(await museum.innerText(), /קומה ראשונה \| סיור מודרך/);
  assert.equal(await museum.locator(':scope > summary img.pt-activity-cover').count(), 1, 'The attraction photo forms its heading background');
  assert.equal(await museum.locator('.pt-activity-body .pt-activity-photo').count(), 0, 'No repeated giant hero image inside the expanded card');
  assert.equal(await museum.locator('a[href="https://maps.example.test/museum"]').count(), 1);
  assert.equal(await museum.locator('a[href="https://documents.example.test/ticket.pdf"]').count(), 1);
  assert.match(await museum.innerText(), /דילוג|לוותר/);
  assert.match(await museum.innerText(), /החזר/);
  assert.equal(await page.locator('#clientPage a[href^="javascript:"], #clientPage img[src^="data:text/html"]').count(), 0);
  await fs.mkdir(path.join(root, 'artifacts'), { recursive: true });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: path.join(root, 'artifacts', 'client-android-393.png'), fullPage: true });
  await page.setViewportSize({ width: 360, height: 800 });
  await assertNoOverflow(page);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: path.join(root, 'artifacts', 'client-android-360.png'), fullPage: true });
  await page.locator('#timeline .pt-day-button').nth(1).click();
  assert.equal(await cards.count(), 1);
  const garden = cards.filter({ hasText: 'הגנים של רומא' });
  assert.doesNotMatch(await garden.locator('summary').innerText(), /כרטיס/);
  await page.locator('#langBtn').click();
  assert.equal(await page.locator('html').getAttribute('dir'), 'ltr');
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  await assertNoOverflow(page);
});

test('customer premium timeline opens a full attraction detail and returns without losing day choice', async t => {
  const page = await openFixture(t);
  await openClientItinerary(page);
  const timeline = page.locator('#timeline');
  assert.equal(await timeline.locator('.pt-itinerary-hero').count(), 1);
  assert.match(await timeline.locator('.pt-itinerary-hero').innerText(), /רומא/);
  assert.equal(await timeline.locator('.pt-day-button').count(), 2);
  const firstDay = timeline.locator('.pt-day-button').first();
  await firstDay.click();
  assert.equal(await timeline.locator('.pt-activity-cover').count(), 1, 'Only sourced imagery is used; missing activity photos get a quiet gradient');
  const museum = timeline.locator('.pt-activity').filter({hasText:'מוזיאון הוותיקן'});
  await museum.locator(':scope > summary').click();
  await page.waitForFunction(() => document.querySelector('#timeline .pt-day-content')?.classList.contains('pt-detail-mode'));
  assert.equal(await museum.isVisible(), true);
  assert.equal(await timeline.locator('.pt-activity[open]').count(), 1);
  assert.match(await museum.locator(':scope > summary .pt-title').textContent(), /מוזיאון הוותיקן/);
  assert.equal(await museum.locator('.pt-detail-header').count(), 0, 'Title does not repeat after expansion');
  assert.equal(await museum.locator('.pt-detail-booking').count(), 1);
  assert.equal(await museum.locator('.pt-detail-description').count(), 1);
  assert.equal(await museum.locator('[data-return-to-day]').count(), 0, 'No redundant back-to-schedule button');
  assert.equal(await timeline.locator('.pt-activity:not([open])').first().isVisible(), true,
    'Other activities remain keyboard/touch accessible while a detail is open');
  const breakfast = timeline.locator('.pt-activity').first();
  await breakfast.locator(':scope > summary').click();
  assert.equal(await museum.getAttribute('open'), null, 'Opening a second activity closes the previous one');
  await museum.locator(':scope > summary').click();
  assert.equal(await breakfast.getAttribute('open'), null);
  assert.equal(await museum.locator('.pt-detail-address .pt-map').getAttribute('href'), 'https://maps.example.test/museum');
  assert.equal(await museum.locator('.pt-activity-actions .pt-document').getAttribute('href'), 'https://documents.example.test/ticket.pdf');
  await assertNoOverflow(page);
  await museum.locator(':scope > summary').click();
  assert.equal(await museum.getAttribute('open'), null);
  assert.equal(await timeline.locator('.pt-day-content').evaluate(node => node.classList.contains('pt-detail-mode')), false);
  assert.equal(await timeline.locator('.pt-activity').count(), 2);
  assert.equal(await firstDay.getAttribute('aria-pressed'), 'true');
  await timeline.locator('.pt-day-button').nth(1).click();
  assert.equal(await timeline.locator('.pt-activity').count(), 1);
  assert.equal(await page.evaluate(() => window.__testRpcWrites.length), 0,
    'Viewing trip and navigating attraction detail never changes the official itinerary');
});

test('ticket purchase alone does not invent a mandatory entry time', async t => {
  const trip = structuredClone(structuredTrip);
  trip.itinerary = [{ ...trip.itinerary[0], entry_time: '' }];
  const page = await openFixture(t, { trips: [trip] });
  await openClientItinerary(page);
  await page.locator('#timeline summary').click();
  assert.equal(await page.locator('#timeline .pt-ticket').count(), 1);
  assert.equal(await page.locator('#timeline .pt-fixed-entry, #timeline .pt-entry-note').count(), 0);
  assert.match(await page.locator('#timeline .pt-ticket-note').innerText(), /החזר/);
});

test('ambiguous legacy rows remain one preserved text block instead of invented activity cards', async t => {
  const page = await openFixture(t, { trips: [legacyTrip], pathname: '/?trip=synthetic-legacy-token' });
  await openClientItinerary(page);
  await page.locator('#timeline').getByText('מוזיאון הוותיקן', { exact: false }).waitFor();
  assert.equal(await page.locator('#timeline details').count(), 0);
  const text = await page.locator('#timeline').innerText();
  assert.match(text, /יום 1/);
  assert.match(text, /09:00/);
  assert.match(text, /להגיע 15 דקות/);
  assert.doesNotMatch(text, /custom_legacy|retain-me|"day"/, 'Only itinerary text is projected; internal metadata is not exposed as JSON');
  await assertNoOverflow(page);
});

test('unsupported itinerary shapes show a useful fallback without exposing raw metadata', async t => {
  for (const itinerary of [
    { internal_note: 'PRIVATE-TEST-SENTINEL', nested: { supplier_cost: 'PRIVATE-COST-SENTINEL' } },
    [null, { internal_note: 'PRIVATE-TEST-SENTINEL' }, ['PRIVATE-NESTED-SENTINEL']],
  ]) {
    const trip = { ...structuredClone(structuredTrip), itinerary };
    const page = await openFixture(t, { trips: [trip] });
    await openClientItinerary(page);
    await page.locator('#timeline .pt-empty').waitFor();
    assert.match(await page.locator('#timeline').innerText(), /המסלול יתווסף בהמשך/);
    assert.doesNotMatch(await page.locator('#clientPage').innerText(), /PRIVATE-|internal_note|supplier_cost/);
    assert.equal(await page.locator('#timeline details, #timeline .pt-legacy-text').count(), 0);
    await assertNoOverflow(page);
  }
});

test('unrelated trip edits preserve legacy data and document metadata verbatim', async t => {
  const page = await openFixture(t, { trips: [legacyTrip], authenticated: true, pathname: '/' });
  await editTrip(page);
  await page.locator('#clientName').fill('שם בדיקה מעודכן TEST ONLY');
  await page.locator('#saveBtn').click();
  await waitPublication(page);
  const payload = await draftPayload(page);
  assert.equal(await page.evaluate(() => window.__testWrites.length), 0, 'Published edits use guarded draft RPCs, not direct table updates');
  assert.equal(payload.client_name, 'שם בדיקה מעודכן TEST ONLY');
  assert.deepEqual(payload.itinerary, legacyTrip.itinerary);
  assert.deepEqual(payload.documents, legacyTrip.documents);
  assert.deepEqual(await page.evaluate(() => window.__testTrips[0].itinerary), legacyTrip.itinerary);
});

test('structured editing preserves multiline text, unknown metadata and order through save and reload', async t => {
  const trip = structuredClone(structuredTrip);
  trip.itinerary[1].map_url = '';
  trip.itinerary[1].image_url = '';
  trip.itinerary[1].document_url = '';
  const page = await openFixture(t, { trips: [trip], authenticated: true, pathname: '/' });
  await editTrip(page);
  await page.locator('[data-activity-panel="0-0"] > summary').click();
  const field = key => page.locator(`#itineraryEditor [data-day-index="0"][data-activity-index="0"][data-field="${key}"]`);
  await field('title').fill('מוזיאון מעודכן · נתוני בדיקה');
  await field('description').fill('הערה ראשונה | שער מערבי\nהערה שנייה — בלי פיצול לכרטיסים');
  await field('duration_minutes').fill('135');
  await field('entry_time').fill('10:20');
  await page.locator('[data-action="move-activity-down"][data-day-index="0"][data-activity-index="0"]').click();
  await assertNoOverflow(page);
  await fs.mkdir(path.join(root, 'artifacts'), { recursive: true });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: path.join(root, 'artifacts', 'editor-android.png'), fullPage: true });
  // A component capture has no page chrome. Make the sticky header static only
  // during this capture so it cannot appear halfway down the tall editor image.
  await page.locator('#itineraryEditor').screenshot({ path: path.join(root, 'artifacts', 'editor-days-android.png'), style: '.top { position: static !important; }' });
  await page.locator('#saveBtn').click();
  await waitPublication(page);
  const payload = await draftPayload(page);
  assert.deepEqual(payload.itinerary.map(item => item.activity_id), ['test-breakfast', 'test-museum', 'test-gardens']);
  const museum = payload.itinerary.find(item => item.activity_id === 'test-museum');
  assert.equal(museum.title, 'מוזיאון מעודכן · נתוני בדיקה');
  assert.equal(museum.description, 'הערה ראשונה | שער מערבי\nהערה שנייה — בלי פיצול לכרטיסים');
  assert.equal(museum.duration_minutes, 135);
  assert.equal(museum.entry_time, '10:20');
  assert.deepEqual(museum.supplier_reference, trip.itinerary[0].supplier_reference);
  assert.deepEqual(payload.documents, trip.documents);

  await editTrip(page);
  await page.locator('[data-activity-panel="0-1"] > summary').click();
  assert.equal(await page.locator('[data-day-index="0"][data-activity-index="1"][data-field="description"]').inputValue(), museum.description);
  assert.equal(await page.locator('[data-day-index="0"][data-activity-index="1"][data-field="duration_minutes"]').inputValue(), '135');
});

test('a Hebrew agent can generate all dated itinerary days without replacing any existing work', async t => {
  const page = await openFixture(t, {trips: [], authenticated: true, pathname: '/'});
  await page.locator('[data-new-trip]').first().click();
  const generate = page.locator('[data-action="create-days-from-dates"]');
  assert.equal(await generate.isVisible(), true);
  // An incomplete date range must not create any partial itinerary.
  await generate.click();
  assert.equal(await page.locator('.editor-day').count(), 0);
  await page.locator('#clientName').fill('לקוח פיילוט לבדיקה TEST ONLY');
  await chooseCountry(page, 'יוון');
  await page.locator('#startDate').fill('2026-11-29');
  await page.locator('#endDate').fill('2026-12-02');
  await generate.click();
  assert.equal(await page.locator('.editor-day').count(), 4);
  assert.equal(await page.locator('[data-action="create-days-from-dates"]').count(), 0,
    'Never expose an overwrite action once a route has been started');
  const dates = await page.locator('.editor-day [data-field="date"]').evaluateAll(nodes => nodes.map(n => n.value));
  assert.deepEqual(dates, ['2026-11-29','2026-11-30','2026-12-01','2026-12-02']);
  assert.equal(await page.locator('.editor-day [data-field="label"]').first().inputValue(), 'יום 1');
  assert.equal(await page.evaluate(() => window.__testRpcWrites.length), 0,
    'Scaffolding changes only the local draft, never the published trip');
  await page.locator('#saveDraftBtn').click();
  await page.waitForFunction(() => window.__testRpcWrites.some(write => write.rpc === 'pt_trip_save_draft'));
  const saved = await draftPayload(page);
  assert.deepEqual(saved.itinerary.map(row => row.day_date), dates);
  assert.ok(saved.itinerary.every(row => row.kind === 'day'));
  assert.equal(await page.evaluate(() => window.__testRpcWrites.some(write => write.rpc === 'pt_trip_publish_draft')), false);
});

test('a new draft trip saves an empty day and a moved activity, then reloads both', async t => {
  const page = await openFixture(t, { trips: [], authenticated: true, pathname: '/' });
  await page.locator('[data-new-trip]').first().click();
  await page.locator('#clientName').fill('לקוח חדש לבדיקה TEST ONLY');
  await chooseCountry(page, 'גיאורגיה');
  await page.locator('#startDate').fill('2026-11-10');
  await page.locator('#endDate').fill('2026-11-12');
  assert.equal(await page.locator('#tripStatus').inputValue(), 'draft');
  await page.locator('[data-action="add-day"]').click();
  await page.locator('[data-day-index="0"][data-field="label"]').fill('יום מנוחה');
  await page.locator('[data-day-index="0"][data-field="date"]').fill('2026-11-10');
  await page.locator('[data-action="add-day"]').click();
  await page.locator('[data-day-index="1"][data-field="label"]').fill('יום סיורים');
  await page.locator('[data-day-index="1"][data-field="date"]').fill('2026-11-11');
  await page.locator('[data-action="add-activity"][data-day-index="0"]').click();
  await page.locator('[data-day-index="0"][data-activity-index="0"][data-field="title"]').fill('סיור חדש לבדיקה');
  await page.locator('[data-day-index="0"][data-activity-index="0"][data-field="description"]').fill('פעילות בדיקה | שעה מומלצת\nאפשר לבחור בקצב אישי');
  await page.locator('[data-day-index="0"][data-activity-index="0"][data-field="time"]').fill('09:30');
  await page.locator('[data-day-index="0"][data-activity-index="0"][data-field="duration_minutes"]').fill('60');
  await page.locator('[data-move-to][data-day-index="0"][data-activity-index="0"]').selectOption('1');
  assert.equal(await page.locator('[data-day-panel="0"] .editor-activity').count(), 0);
  assert.equal(await page.locator('[data-day-panel="1"] .editor-activity').count(), 1);
  await page.locator('#saveDraftBtn').click();
  await page.waitForFunction(() => window.__testRpcWrites.some(write => write.rpc === 'pt_trip_save_draft'));
  await page.waitForFunction(() => !document.getElementById('adminPage').inert && !document.getElementById('tripForm').inert);
  const write = await page.evaluate(() => window.__testWrites[0]);
  assert.equal(write.operation, 'insert');
  assert.equal(write.payload.status, 'draft');
  assert.match(write.payload.public_id, /^[a-f0-9]{32}$/);
  const savedDraft = await draftPayload(page);
  assert.equal(savedDraft.itinerary.length, 2);
  const emptyDay = savedDraft.itinerary[0];
  const activity = savedDraft.itinerary[1];
  assert.equal(await page.evaluate(() => window.__testRpcWrites.some(write => write.rpc === 'pt_trip_publish_draft')), false);
  assert.equal(await page.evaluate(() => window.__testTrips[0].status), 'draft');
  assert.equal(emptyDay.kind, 'day');
  assert.equal(emptyDay.day, 'יום מנוחה');
  assert.equal(emptyDay.day_date, '2026-11-10');
  assert.equal(activity.day, 'יום סיורים');
  assert.equal(activity.day_date, '2026-11-11');
  assert.equal(activity.title, 'סיור חדש לבדיקה');
  assert.equal(activity.time, '09:30');
  assert.equal(activity.duration_minutes, 60);
  assert.ok(activity.activity_id);
  assert.notEqual(emptyDay.day_id, activity.day_id);
  await editTrip(page);
  assert.equal(await page.locator('.editor-day').count(), 2);
  assert.equal(await page.locator('[data-day-index="0"][data-field="label"]').inputValue(), 'יום מנוחה');
  assert.equal(await page.locator('[data-day-panel="0"] .editor-activity').count(), 0);
  await page.locator('[data-activity-panel="1-0"] > summary').click();
  assert.equal(await page.locator('[data-day-index="1"][data-activity-index="0"][data-field="title"]').inputValue(), activity.title);
  assert.equal(await page.locator('[data-day-index="1"][data-activity-index="0"][data-field="description"]').inputValue(), activity.description);
  await page.locator('#clientName').fill('לקוח חדש אחרי טעינה TEST ONLY');
  await page.locator('#saveBtn').click();
  await waitPublication(page);
  assert.deepEqual((await draftPayload(page, 1)).itinerary, savedDraft.itinerary);
  assert.deepEqual(await page.evaluate(() => window.__testTrips[0].itinerary), savedDraft.itinerary);
});

test('duplicate a booked attraction without copying ticket, document, supplier reference or old activity ID', async t => {
  const page = await openFixture(t, {trips:[structuredClone(structuredTrip)], authenticated:true, pathname:'/'});
  await editTrip(page);
  const original = page.locator('.editor-activity').filter({hasText:'מוזיאון הוותיקן'}).first();
  const previousId = await original.getAttribute('data-activity-id');
  const panel = await original.getAttribute('data-activity-panel');
  await original.locator(':scope > summary').click();
  await original.locator('[data-action="duplicate-activity"]').click();
  const [di,ai] = panel.split('-').map(Number);
  const clone = page.locator(`[data-activity-panel="${di}-${ai + 1}"]`);
  assert.equal(await clone.count(), 1);
  assert.notEqual(await clone.getAttribute('data-activity-id'), previousId);
  assert.equal(await clone.locator('[data-field="title"]').inputValue(), 'מוזיאון הוותיקן · בדיקה');
  assert.equal(await clone.locator('[data-field="time"]').inputValue(), '10:00');
  assert.equal(await clone.locator('[data-field="address"]').inputValue(), 'כתובת בדיקה, רומא');
  assert.equal(await clone.locator('[data-field="ticket_purchased"]').isChecked(), false);
  assert.equal(await clone.locator('[data-field="entry_time"]').inputValue(), '');
  assert.equal(await clone.locator('[data-field="reservation_status"]').inputValue(), '');
  assert.equal(await clone.locator('[data-field="document_url"]').inputValue(), '');
  assert.equal(await page.evaluate(() => window.__testRpcWrites.length), 0,
    'A duplicate is a local draft change, not a server write');
  await clone.locator('[data-field="title"]').fill('סיור נוסף · ללא כרטיס');
  assert.equal(await page.locator(`[data-activity-panel="${di}-${ai}"] [data-field="title"]`).inputValue(), 'מוזיאון הוותיקן · בדיקה');
  await page.locator('#saveDraftBtn').click();
  await page.waitForFunction(() => window.__testRpcWrites.some(x => x.rpc === 'pt_trip_save_draft'));
  const draft = await draftPayload(page);
  // Legacy unsafe links on unrelated activities must not block a normal
  // itinerary edit or leak into a newly persisted structured itinerary.
  const older = draft.itinerary.find(x => x.activity_id === 'test-breakfast');
  assert.equal(older.map_url, '');
  assert.equal(older.image_url, '');
  assert.equal(older.document_url, '');
  const copied = draft.itinerary.find(x => x.title === 'סיור נוסף · ללא כרטיס');
  assert.ok(copied);
  assert.notEqual(copied.activity_id, previousId);
  assert.equal(copied.ticket_purchased, false);
  assert.ok(!copied.entry_time && !copied.document_url && !copied.supplier_reference);
  assert.ok(!copied.reservation_status || copied.reservation_status === 'none');
  assert.equal(await page.evaluate(() =>
    window.__testRpcWrites.some(x => x.rpc === 'pt_trip_publish_draft')), false);
});

test('legacy import requires a valid preview and explicit apply, and leaves the source available', async t => {
  const page = await openFixture(t, { trips: [legacyTrip], authenticated: true, pathname: '/' });
  await editTrip(page);
  await page.locator('.editor-import > summary').click();
  await page.locator('[data-import-text]').fill('09:00\nשם פעילות\nהערה');
  await page.locator('[data-action="preview-import"]').click();
  assert.equal(await page.locator('[data-action="apply-import"]').count(), 0);
  assert.equal(await page.evaluate(() => window.__testWrites.length), 0);
  await page.locator('[data-import-text]').fill('יום 1 | 09:00 | סיור בדיקה | להגיע לשער | | |');
  await page.locator('[data-action="preview-import"]').click();
  await page.locator('[data-action="apply-import"]').waitFor();
  assert.equal(await page.locator('.editor-day').count(), 0, 'Preview has not changed the active itinerary');
  assert.equal(await page.evaluate(() => window.__testWrites.length), 0);
  await page.locator('[data-action="apply-import"]').click();
  assert.equal(await page.locator('.editor-day').count(), 1);
  assert.equal(await page.locator('[data-action="download-original"]').count(), 1);
  assert.equal(await page.evaluate(() => window.__testWrites.length), 0, 'Apply is still local until the trip is saved');
  await page.locator('#saveBtn').click();
  await waitPublication(page);
  const payload = await draftPayload(page);
  assert.equal(payload.itinerary.length, 1);
  assert.equal(payload.itinerary[0].title, 'סיור בדיקה');
});

test('a failed save keeps unsaved editor changes available for retry', async t => {
  const page = await openFixture(t, { authenticated: true, pathname: '/' });
  await editTrip(page);
  await page.locator('#clientName').fill('שינוי ממתין לשמירה TEST ONLY');
  await page.evaluate(() => { window.__testFailure = 'Synthetic save failure'; });
  await page.locator('#saveBtn').click();
  await page.locator('#saveError').waitFor({state: 'visible'});
  assert.match(await page.locator('#saveError').innerText(), /לא התקבל אישור שמירה/);
  assert.equal(await page.locator('#clientName').inputValue(), 'שינוי ממתין לשמירה TEST ONLY');
  assert.equal(await page.locator('#itineraryEditor').isVisible(), true);
  assert.equal(await page.evaluate(() => window.__testWrites.length), 0);
  assert.equal(await page.evaluate(() => window.__testRpcWrites.filter(write => write.rpc === 'pt_trip_publish_draft').length), 0);
  await page.evaluate(() => { window.__testFailure = null; });
  await page.locator('#saveBtn').click();
  await waitPublication(page);
});

test('unknown public trip token shows a useful error without loading admin data', async t => {
  const page = await openFixture(t, { pathname: '/?trip=unknown-synthetic-token' });
  await page.getByText(/הקישור.*(?:תקין|זמין)/).waitFor();
  assert.equal(await page.locator('#adminPage').isVisible(), false);
  const calls = await page.evaluate(() => window.__testCalls);
  assert.equal(calls.some(call => call.table === 'trips'), false);
  assert.equal(await page.evaluate(() => window.__testWrites.length), 0);
});

test('login and logout continue to use the Supabase auth flow and clear the dashboard', async t => {
  const page = await openFixture(t, { pathname: '/' });
  await page.locator('#loginCard').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#dashboard').isVisible(), false);
  assert.equal(await page.evaluate(() => window.__testCalls.some(call => call.table === 'trips')), false);
  await page.locator('#email').fill('test@example.test');
  await page.locator('#password').fill('SYNTHETIC-NOT-A-REAL-PASSWORD');
  await page.locator('#loginForm button[type="submit"], #loginForm button').first().click();
  await page.locator('#dashboard').waitFor({ state: 'visible' });
  await page.waitForFunction(() => window.__testCalls.some(call => call.table === 'trips'));
  assert.equal(await page.locator('#password').inputValue(), '');
  assert.equal(await page.locator('#loginCard').isVisible(), false);
  await page.locator('#logoutBtn').click();
  await page.locator('#loginCard').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#dashboard').isVisible(), false);
  assert.equal(await page.locator('#tripList .trip').count(), 0);
  assert.equal(await page.evaluate(() => window.__testWrites.length), 0);
});

test('historical entry pages preserve personal links and anchors when routing to the canonical app', async t => {
  const page = await openFixture(t, { pathname: '/client.html?id=synthetic-test-token&source=test#schedule' });
  await page.locator('#clientNav').waitFor();
  let url = new URL(page.url());
  assert.equal(url.pathname, '/');
  assert.equal(url.searchParams.get('trip'), structuredTrip.public_id);
  assert.equal(url.searchParams.get('source'), 'test');
  assert.equal(url.searchParams.has('id'), false);
  assert.equal(url.hash, '#schedule');
  assert.equal(await page.locator('#client-itinerary').isVisible(), true);
  await page.goto(`${baseURL}/index-new.html?trip=synthetic-test-token#docs`);
  await page.locator('#clientNav').waitFor();
  url = new URL(page.url());
  assert.equal(url.pathname, '/');
  assert.equal(url.searchParams.get('trip'), structuredTrip.public_id);
  assert.equal(url.hash, '#docs');
  assert.equal(await page.locator('#client-documents').isVisible(), true);
  await openClientItinerary(page);
  await page.locator('#timeline details').first().waitFor();
  await page.goto(`${baseURL}/admin.html?source=recovery#loginCard`);
  await page.locator('#loginCard').waitFor({ state: 'visible' });
  url = new URL(page.url());
  assert.equal(url.pathname, '/');
  assert.equal(url.searchParams.get('source'), 'recovery');
  assert.equal(url.hash, '#loginCard');
});

test('document reordering, deletion and renaming preserve metadata on the correct document', async t => {
  const trip = structuredClone(structuredTrip);
  trip.documents = [
    { id: 'test-doc-a', name: 'טיסה לבדיקה', url: 'https://documents.example.test/a.pdf', private_metadata: { source: 'A' } },
    { id: 'test-doc-b', name: 'מלון לבדיקה', url: 'https://documents.example.test/b.pdf', private_metadata: { source: 'B' } },
    { id: 'test-doc-c', name: 'סיור לבדיקה', url: 'https://documents.example.test/c.pdf', private_metadata: { source: 'C' } },
  ];
  const page = await openFixture(t, { trips: [trip], authenticated: true, pathname: '/' });
  await editTrip(page);
  await openLegacyDocuments(page);
  await page.locator('#documents').fill([
    'סיור לבדיקה | https://documents.example.test/c.pdf',
    'טיסה לבדיקה | https://documents.example.test/a.pdf',
    'מלון לבדיקה | https://documents.example.test/b.pdf',
  ].join('\n'));
  await page.locator('#saveBtn').click();
  await waitPublication(page);
  assert.deepEqual((await draftPayload(page)).documents, [trip.documents[2], trip.documents[0], trip.documents[1]]);
  await editTrip(page);
  await openLegacyDocuments(page);
  await page.locator('#documents').fill([
    'מלון בשם חדש לבדיקה | https://documents.example.test/b.pdf',
    'סיור לבדיקה | https://documents.example.test/c-updated.pdf',
    'מסמך חדש לבדיקה | https://documents.example.test/new.pdf',
  ].join('\n'));
  await page.locator('#saveBtn').click();
  await waitPublication(page, 2);
  const documents = (await draftPayload(page, 1)).documents;
  assert.deepEqual(documents, [
    { ...trip.documents[1], name: 'מלון בשם חדש לבדיקה' },
    { ...trip.documents[2], url: 'https://documents.example.test/c-updated.pdf' },
    { name: 'מסמך חדש לבדיקה', url: 'https://documents.example.test/new.pdf' },
  ]);
});

test('dismissing cancellation of metadata-only edits preserves the unsaved form', async t => {
  const otherTrip = { ...structuredClone(structuredTrip), id: 'test-other-trip', public_id: 'test-other-public', client_name: 'לקוח בדיקה אחר' };
  const page = await openFixture(t, { trips: [structuredTrip, otherTrip], authenticated: true, pathname: '/' });
  const dialogs = [];
  page.on('dialog', async dialog => { dialogs.push(dialog.message()); await dialog.dismiss(); });
  await editTrip(page);
  await page.locator('#clientName').fill('שם שלא נשמר TEST ONLY');
  await page.locator('#hotelName').fill('מלון שלא נשמר TEST ONLY');
  await page.locator('#cancelBtn').click();
  assert.equal(dialogs.length, 1);
  assert.equal(await page.locator('#clientName').inputValue(), 'שם שלא נשמר TEST ONLY');
  assert.equal(await page.locator('#hotelName').inputValue(), 'מלון שלא נשמר TEST ONLY');
  assert.equal(await page.locator('#itineraryEditor').isVisible(), true);
  await page.locator('[data-new-trip]').first().click();
  assert.equal(dialogs.length, 2);
  assert.equal(await page.locator('#editId').inputValue(), structuredTrip.id);
  await page.locator('[data-tab="tripListCard"]').click();
  await page.locator('#tripList [data-action="edit-trip"][data-id="test-other-trip"]').click();
  assert.equal(dialogs.length, 3);
  assert.equal(await page.locator('#editId').inputValue(), structuredTrip.id);
  assert.equal(await page.locator('#clientName').inputValue(), 'שם שלא נשמר TEST ONLY');
  assert.equal(await page.evaluate(() => window.__testWrites.length), 0);
});

test('an in-flight save locks administrative controls until the response completes', async t => {
  const page = await openFixture(t, { authenticated: true, pathname: '/' });
  await editTrip(page);
  await page.locator('#clientName').fill('שם בזמן שמירה TEST ONLY');
  await page.evaluate(() => { window.__testDelay.pt_trip_save_draft = true; });
  await page.locator('#saveBtn').click();
  await page.waitForFunction(() => window.__testPending.some(item => item.key === 'pt_trip_save_draft'));
  assert.equal(await page.locator('#adminPage').evaluate(element => element.inert), true);
  assert.equal(await page.locator('#tripForm').getAttribute('aria-busy'), 'true');
  assert.equal(await page.locator('#saveBtn').isDisabled(), true);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.getElementById('adminPage').contains(document.activeElement)), false, 'The pending form is excluded from keyboard focus');
  await assert.rejects(page.locator('[data-new-trip]').first().click({ timeout: 250 }), /Timeout/);
  assert.equal(await page.locator('#editId').inputValue(), structuredTrip.id);
  assert.equal(await page.locator('#clientName').inputValue(), 'שם בזמן שמירה TEST ONLY');
  await page.evaluate(() => { window.__testRelease('pt_trip_save_draft'); });
  await page.waitForFunction(() => !document.getElementById('adminPage').inert && !document.getElementById('tripForm').inert);
  assert.equal(await page.locator('#tripForm').getAttribute('aria-busy'), null);
  assert.equal(await page.locator('#saveBtn').isDisabled(), false);
  assert.equal(await page.locator('#tripListCard').isVisible(), true);
  assert.equal(await page.locator('#editId').inputValue(), '');
  assert.equal(await page.evaluate(() => window.__testWrites.length), 0);
  assert.equal(await page.evaluate(() => window.__testRpcWrites.filter(write => write.rpc === 'pt_trip_publish_draft').length), 1);
});

test('late responses from the previous session cannot restore customer data after logout', async t => {
  const page = await openFixture(t, { pathname: '/' });
  await page.locator('#loginCard').waitFor({ state: 'visible' });
  await page.evaluate(() => {
    window.__testDelay['trips:select'] = true;
    window.__testDelay['business_settings:select'] = true;
    window.__testAuthEvent({ user: { id: 'test-owner-only', email: 'previous@example.test' } });
  });
  await page.waitForFunction(() => window.__testPending.length === 2);
  await page.locator('#logoutBtn').click();
  await page.locator('#loginCard').waitFor({ state: 'visible' });
  await page.evaluate(async () => {
    window.__testRelease();
    await new Promise(resolve => requestAnimationFrame(resolve));
  });
  assert.equal(await page.locator('#dashboard').isVisible(), false);
  assert.equal(await page.locator('#tripList .trip').count(), 0);
  assert.equal(await page.locator('#tripCount').innerText(), '0');
  assert.equal(await page.locator('#adminBrandName').innerText(), 'Perfect Tours');
  assert.equal(await page.locator('#businessName').inputValue(), 'Perfect Tours');
  assert.equal(await page.evaluate(() => window.__testWrites.length), 0);
});

test('a draft returned by the RPC remains hidden in the client presentation', async t => {
  const trip = { ...structuredClone(structuredTrip), status: 'draft' };
  const page = await openFixture(t, { trips: [trip] });
  await page.getByText(/המסלול עדיין בהכנה/).waitFor();
  assert.equal(await page.locator('#clientPage').isVisible(), false);
  assert.equal(await page.locator('#timeline details').count(), 0);
  assert.equal(await page.locator('#adminPage').isVisible(), false);
  assert.equal(await page.evaluate(() => window.__testWrites.length), 0);
});

test('an agent can save a private working draft, preview it without writes, reload it and publish explicitly', async t => {
  const page = await openFixture(t, { authenticated: true, pathname: '/' });
  await editTrip(page);
  await chooseCountry(page, 'יוון');
  await page.locator('#coverImageLink').fill('https://images.example.test/dedicated-cover.jpg');
  await page.locator('#destinationTimezoneChoice').selectOption('Europe/Rome');
  await page.locator('#coverFocusX').evaluate(element => { element.value = '24'; element.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#coverFocusY').evaluate(element => { element.value = '71'; element.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#saveDraftBtn').click();
  await page.waitForFunction(() => window.__testRpcWrites.some(write => write.rpc === 'pt_trip_save_draft'));
  await page.waitForFunction(() => !document.getElementById('adminPage').inert);
  assert.equal(await page.evaluate(() => window.__testTrips[0].destination), structuredTrip.destination);
  assert.equal(await page.evaluate(() => window.__testTrips[0].updated_at), structuredTrip.updated_at);
  assert.equal(await page.evaluate(() => window.__testDrafts['test-trip-1'].data.destination), 'יוון');
  assert.equal(await page.evaluate(() => window.__testRpcWrites.some(write => write.rpc === 'pt_trip_publish_draft')), false);
  await page.reload();
  await editTrip(page);
  assert.equal(await page.locator('#destination').inputValue(), 'יוון');
  assert.equal(await page.locator('#coverImageLink').inputValue(), 'https://images.example.test/dedicated-cover.jpg');
  assert.equal(await page.locator('#coverFocusX').inputValue(), '24');
  assert.equal(await page.locator('#coverFocusY').inputValue(), '71');
  const originalUrl = page.url();
  const callsBeforePreview = await page.evaluate(() => window.__testRpcWrites.length);
  await chooseCountry(page, 'גיאורגיה');
  await page.locator('#previewBtn').click();
  await page.locator('#agentPreviewToolbar').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#client-home').isVisible(), true);
  assert.equal(await page.locator('#heroTitle').innerText(), 'גיאורגיה');
  assert.equal(await page.locator('.hero-photo').getAttribute('src'), 'https://images.example.test/dedicated-cover.jpg');
  assert.equal(await page.locator('.cf-activity-form, .cf-request-form, .cf-trip-form').count(), 0, 'Preview never exposes pretend feedback saves');
  assert.equal(await page.evaluate(() => window.__testRpcWrites.length), callsBeforePreview);
  assert.equal(await page.evaluate(() => window.__testWrites.length), 0);
  await page.locator('#clientNav [data-client-tab="documents"]').click();
  await fs.mkdir(path.join(root, 'artifacts'), { recursive: true });
  await page.screenshot({ path: path.join(root, 'artifacts', 'admin-client-preview-android.png'), fullPage: false });
  await page.locator('#closePreviewBtn').click();
  assert.equal(await page.locator('#adminPage').isVisible(), true);
  assert.equal(await page.locator('#clientPage').isVisible(), false);
  assert.equal(await page.locator('#destination').inputValue(), 'גיאורגיה');
  assert.equal(page.url(), originalUrl);
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  await page.locator('#saveBtn').click();
  await waitPublication(page);
  assert.equal(await page.evaluate(() => window.__testTrips[0].destination), 'גיאורגיה');
  assert.equal(await page.evaluate(() => window.__testTrips[0].cover_image_url), 'https://images.example.test/dedicated-cover.jpg');
  assert.equal(await page.evaluate(() => window.__testTrips[0].cover_focus_x), 24);
  assert.equal(await page.evaluate(() => window.__testTrips[0].cover_focus_y), 71);
  assert.equal(await page.evaluate(() => window.__testTrips[0].destination_timezone), 'Europe/Rome');
  assert.equal(await page.evaluate(() => window.__testDrafts['test-trip-1'] || null), null);
  assert.equal(await page.evaluate(() => window.__testWrites.length), 0);
});

test('a concurrent working draft cannot be overwritten by an editor loaded before it was saved', async t => {
  const page = await openFixture(t, { authenticated: true, pathname: '/' });
  await editTrip(page);
  await page.locator('#clientName').fill('טיוטה מקומית לפני התנגשות TEST ONLY');
  await page.evaluate(() => {
    window.__testDrafts['test-trip-1'] = { data: { client_name: 'טיוטה שנשמרה בחלון אחר TEST ONLY' }, published_updated_at: window.__testTrips[0].updated_at, updated_at: '2026-11-07T15:00:00.000Z' };
  });
  await page.locator('#saveDraftBtn').click();
  await page.locator('#saveError').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#clientName').inputValue(), 'טיוטה מקומית לפני התנגשות TEST ONLY');
  assert.equal(await page.evaluate(() => window.__testDrafts['test-trip-1'].data.client_name), 'טיוטה שנשמרה בחלון אחר TEST ONLY');
  assert.equal(await page.evaluate(() => window.__testTrips[0].client_name), structuredTrip.client_name);
  assert.equal(await page.evaluate(() => window.__testRpcWrites.length), 0);
});

test('a failed publication leaves a real saved private draft and allows retry without reporting public success', async t => {
  const page = await openFixture(t, { authenticated: true, pathname: '/' });
  await editTrip(page);
  await page.locator('#hotelName').fill('מלון חדש שממתין לפרסום TEST ONLY');
  await page.evaluate(() => { window.__testRpcFailures.pt_trip_publish_draft = { code: 'TEST_FAILURE', message: 'Synthetic publish failure' }; });
  await page.locator('#saveBtn').click();
  await page.locator('#saveError').waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => window.__testTrips[0].hotel_name), structuredTrip.hotel_name);
  assert.equal(await page.evaluate(() => window.__testDrafts['test-trip-1'].data.hotel_name), 'מלון חדש שממתין לפרסום TEST ONLY');
  assert.equal(await page.locator('#hotelName').inputValue(), 'מלון חדש שממתין לפרסום TEST ONLY');
  assert.equal(await page.locator('#tripListCard').isVisible(), false);
  assert.equal(await page.evaluate(() => window.__testRpcWrites.filter(write => write.rpc === 'pt_trip_publish_draft').length), 0);
  await page.evaluate(() => { delete window.__testRpcFailures.pt_trip_publish_draft; });
  await page.locator('#saveBtn').click();
  await waitPublication(page);
  assert.equal(await page.evaluate(() => window.__testTrips[0].hotel_name), 'מלון חדש שממתין לפרסום TEST ONLY');
  assert.equal(await page.evaluate(() => window.__testDrafts['test-trip-1'] || null), null);
});

test('a late private-draft read cannot restore a previous account after logout', async t => {
  const page = await openFixture(t, { authenticated: true, pathname: '/', delays: { pt_trip_get_draft: true }, drafts: { 'test-trip-1': { data: { client_name: 'טיוטה פרטית מהחשבון הקודם TEST ONLY' }, published_updated_at: structuredTrip.updated_at, updated_at: '2026-11-07T10:00:00.000Z' } } });
  await page.locator('[data-tab="tripListCard"]').click();
  await page.locator('#tripList [data-action="edit-trip"]').first().click();
  await page.waitForFunction(() => window.__testPending.some(item => item.key === 'pt_trip_get_draft'));
  await page.locator('#logoutBtn').click();
  await page.locator('#loginCard').waitFor({ state: 'visible' });
  await page.evaluate(async () => { window.__testRelease('pt_trip_get_draft'); await new Promise(resolve => requestAnimationFrame(resolve)); });
  assert.equal(await page.locator('#dashboard').isVisible(), false);
  assert.equal(await page.locator('#clientName').inputValue(), '');
  assert.equal(await page.locator('#tripList .trip').count(), 0);
  assert.equal(await page.locator('#clientPage').isVisible(), false);
  assert.equal(await page.evaluate(() => window.__testWrites.length + window.__testRpcWrites.length), 0);
});

test('the agent can choose a raster cover from the phone and retain the crop in a private draft', async t => {
  const page = await openFixture(t, { authenticated: true, pathname: '/' });
  await editTrip(page);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  await page.locator('#coverImageFile').setInputFiles({ name: 'TEST-ONLY-cover.png', mimeType: 'image/png', buffer: png });
  await page.waitForFunction(() => document.getElementById('coverImageUrl').value.startsWith('data:image/jpeg;base64,'));
  const source = await page.locator('#coverImageUrl').inputValue();
  assert.ok(source.length < 750000);
  await page.locator('#coverFocusY').evaluate(element => { element.value = '64'; element.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.locator('#coverPreviewImage').waitFor({ state: 'visible' });
  await page.locator('#coverPreviewImage').screenshot({ path: path.join(root, 'artifacts', 'admin-cover-crop-android.png') });
  await page.locator('#saveDraftBtn').click();
  await page.waitForFunction(() => window.__testRpcWrites.some(write => write.rpc === 'pt_trip_save_draft'));
  await page.waitForFunction(() => !document.getElementById('adminPage').inert);
  assert.equal(await page.evaluate(() => window.__testDrafts['test-trip-1'].data.cover_image_url), source);
  assert.equal(await page.evaluate(() => window.__testDrafts['test-trip-1'].data.cover_focus_y), 64);
  assert.equal(await page.evaluate(() => window.__testTrips[0].cover_image_url || null), null);
  await page.locator('#previewBtn').click();
  await page.locator('#clientPage').waitFor({ state: 'visible' });
  assert.equal(await page.locator('.hero-photo').getAttribute('src'), source);
  assert.equal(await page.locator('.hero-photo').evaluate(element => getComputedStyle(element).objectPosition), '50% 64%');
  await page.locator('#closePreviewBtn').click();
  await assertNoOverflow(page);
});

test('unavailable working-draft RPCs never fall back to publishing a direct table update', async t => {
  const page = await openFixture(t, { authenticated: true, pathname: '/', draftEnabled: false });
  await editTrip(page);
  await page.locator('#clientName').fill('עריכה בלי שירות טיוטות TEST ONLY');
  await page.locator('#saveDraftBtn').click();
  await page.locator('#saveError').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#clientName').inputValue(), 'עריכה בלי שירות טיוטות TEST ONLY');
  assert.equal(await page.evaluate(() => window.__testTrips[0].client_name), structuredTrip.client_name);
  assert.equal(await page.evaluate(() => window.__testWrites.length + window.__testRpcWrites.length), 0);
  assert.equal(await page.locator('#retryDraftBtn').isVisible(), true);
});

test('switching accounts closes an unsaved customer preview and removes the previous account draft', async t => {
  const page = await openFixture(t, { authenticated: true, pathname: '/' });
  await editTrip(page);
  await chooseCountry(page, 'גיאורגיה');
  await page.locator('#welcomeMessage').fill('תצוגה פרטית מהחשבון הקודם TEST ONLY');
  await page.locator('#previewBtn').click();
  await page.locator('#agentPreviewToolbar').waitFor({ state: 'visible' });
  assert.match(await page.locator('#clientPage').textContent(), /תצוגה פרטית מהחשבון הקודם TEST ONLY/, 'The preview contains the private marker before the account changes');
  await page.evaluate(() => window.__testAuthEvent({ user: { id: 'different-synthetic-owner', email: 'different@example.test' } }));
  await page.waitForFunction(() => document.getElementById('agentPreviewToolbar').hidden && document.getElementById('clientPage').classList.contains('hidden'));
  assert.equal(await page.locator('#adminPage').isVisible(), true);
  assert.equal(await page.locator('#destination').inputValue(), '');
  assert.equal(await page.locator('#tripList .trip').count(), 0);
  assert.doesNotMatch(await page.locator('#clientPage').textContent(), /תצוגה פרטית מהחשבון הקודם TEST ONLY/, 'Account switching scrubs private preview content even from hidden DOM');
  assert.equal(await page.evaluate(() => window.__testWrites.length + window.__testRpcWrites.length), 0);
});

test('structured document editing preserves metadata and groups the edited documents in the unsaved preview', async t => {
  const trip = structuredClone(structuredTrip);
  trip.documents = [{ id: 'TEST-DOC-ID', name: 'שובר מקורי TEST ONLY', url: 'https://documents.example.test/original.pdf', category: 'other', private_metadata: { retain: 'TEST-ONLY-METADATA' } }];
  const page = await openFixture(t, { authenticated: true, pathname: '/', trips: [trip] });
  await editTrip(page);
  const first = page.locator('[data-document-row="0"]');
  await first.locator('[data-document-field="name"]').fill('שובר המלון המעודכן TEST ONLY');
  await first.locator('[data-document-field="category"]').selectOption('hotel');
  await first.locator('[data-document-field="url"]').fill('https://documents.example.test/hotel-updated.pdf');
  await page.locator('[data-document-action="add"]').click();
  const added = page.locator('[data-document-row="1"]');
  await added.locator('[data-document-field="name"]').fill('כרטיס טיסת הלוך TEST ONLY');
  await added.locator('[data-document-field="category"]').selectOption('flights');
  await added.locator('[data-document-field="url"]').fill('https://documents.example.test/outbound.pdf');
  await page.locator('#previewBtn').click();
  await page.locator('#agentPreviewToolbar').waitFor({ state: 'visible' });
  await page.locator('#clientNav [data-client-tab="documents"]').click();
  assert.equal(await page.locator('#docs [data-document-category="hotel"] a[href="https://documents.example.test/hotel-updated.pdf"]').count(), 1);
  assert.equal(await page.locator('#docs [data-document-category="flights"] a[href="https://documents.example.test/outbound.pdf"]').count(), 1);
  assert.doesNotMatch(await page.locator('#clientPage').innerText(), /TEST-ONLY-METADATA/);
  assert.equal(await page.evaluate(() => window.__testWrites.length + window.__testRpcWrites.length), 0);
  await page.locator('#closePreviewBtn').click();
  await page.locator('#saveBtn').click();
  await waitPublication(page);
  const documents = await page.evaluate(() => window.__testTrips[0].documents);
  assert.deepEqual(documents[0], { ...trip.documents[0], name: 'שובר המלון המעודכן TEST ONLY', category: 'hotel', url: 'https://documents.example.test/hotel-updated.pdf' });
  assert.equal(documents[1].category, 'flights');
  assert.equal(documents[1].name, 'כרטיס טיסת הלוך TEST ONLY');
});

test('a same-account token refresh cannot unlock a pending private-draft save', async t => {
  const page = await openFixture(t, { authenticated: true, pathname: '/', delays: { pt_trip_save_draft: true } });
  await editTrip(page);
  await page.locator('#clientName').fill('שמירה בזמן חידוש התחברות TEST ONLY');
  await page.locator('#saveDraftBtn').click();
  await page.waitForFunction(() => window.__testPending.some(item => item.key === 'pt_trip_save_draft'));
  await page.evaluate(async () => {
    window.__testAuthEvent({ user: { id: 'test-owner-only', email: 'test@example.test' } }, 'TOKEN_REFRESHED');
    await new Promise(resolve => setTimeout(resolve, 0));
  });
  assert.equal(await page.locator('#adminPage').evaluate(element => element.inert), true, 'Refreshing the existing session does not end an in-flight operation');
  assert.equal(await page.locator('#saveDraftBtn').isDisabled(), true);
  assert.equal(await page.locator('#saveBtn').isDisabled(), true);
  assert.equal(await page.locator('#clientName').inputValue(), 'שמירה בזמן חידוש התחברות TEST ONLY');
  await page.evaluate(() => window.__testRelease('pt_trip_save_draft'));
  await page.waitForFunction(() => !document.getElementById('adminPage').inert);
  assert.equal(await page.evaluate(() => window.__testRpcWrites.filter(write => write.rpc === 'pt_trip_save_draft').length), 1);
  assert.equal(await page.evaluate(() => window.__testRpcWrites.filter(write => write.rpc === 'pt_trip_publish_draft').length), 0);
  assert.equal(await page.evaluate(() => window.__testTrips[0].client_name), structuredTrip.client_name);
  assert.equal(await page.evaluate(() => window.__testDrafts['test-trip-1'].data.client_name), 'שמירה בזמן חידוש התחברות TEST ONLY');
});

test('working-draft staleness retains PostgreSQL microseconds instead of accepting a millisecond match', async t => {
  const trip = structuredClone(structuredTrip);
  trip.updated_at = '2026-11-01T00:00:00.000002+00:00';
  const page = await openFixture(t, {
    authenticated: true, pathname: '/', trips: [trip],
    drafts: { 'test-trip-1': { data: { destination: 'יעד מתוך טיוטה ישנה TEST ONLY' }, published_updated_at: '2026-11-01T00:00:00.000001Z', updated_at: '2026-11-07T12:00:00.000001Z' } },
  });
  await editTrip(page);
  assert.equal(await page.locator('#discardDraftBtn').isVisible(), true);
  assert.match(await page.locator('#draftState').innerText(), /טיוטה|עדכון/);
  assert.equal(await page.locator('#destination').inputValue(), trip.destination, 'An older working draft is not overlaid on the latest published itinerary');
  await page.locator('#saveDraftBtn').click();
  await page.locator('#saveError').waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => window.__testRpcWrites.length), 0, 'Stale data is never submitted for publication');
  assert.equal(await page.evaluate(() => window.__testDrafts['test-trip-1'].data.destination), 'יעד מתוך טיוטה ישנה TEST ONLY', 'The prior draft remains available until explicitly discarded');
});

test('a delayed working-draft read cannot overwrite a different trip selected afterward', async t => {
  const other = { ...structuredClone(structuredTrip), id: 'test-other-trip', public_id: 'synthetic-other-trip', client_name: 'לקוח שני TEST ONLY', destination: 'יעד שני TEST ONLY' };
  const page = await openFixture(t, {
    authenticated: true, pathname: '/', trips: [structuredClone(structuredTrip), other], delays: { pt_trip_get_draft: true },
    drafts: {
      'test-trip-1': { data: { client_name: 'טיוטת הלקוח הראשון TEST ONLY' }, published_updated_at: structuredTrip.updated_at, updated_at: '2026-11-07T12:00:00.000Z' },
      'test-other-trip': { data: { client_name: 'טיוטת הלקוח השני TEST ONLY' }, published_updated_at: other.updated_at, updated_at: '2026-11-07T13:00:00.000Z' },
    },
  });
  await page.locator('[data-tab="tripListCard"]').click();
  await page.locator('#tripList [data-action="edit-trip"][data-id="test-trip-1"]').click();
  await page.waitForFunction(() => window.__testPending.filter(item => item.key === 'pt_trip_get_draft').length === 1);
  await page.locator('[data-tab="tripListCard"]').click();
  await page.locator('#tripList [data-action="edit-trip"][data-id="test-other-trip"]').click();
  await page.waitForFunction(() => window.__testPending.filter(item => item.key === 'pt_trip_get_draft').length === 2);
  await page.evaluate(() => window.__testRelease('pt_trip_get_draft'));
  await page.waitForFunction(() => !document.getElementById('tripForm').inert);
  assert.equal(await page.locator('#editId').inputValue(), other.id);
  assert.equal(await page.locator('#clientName').inputValue(), 'טיוטת הלקוח השני TEST ONLY');
  assert.equal(await page.locator('#destination').inputValue(), other.destination);
  assert.equal(await page.evaluate(() => window.__testWrites.length + window.__testRpcWrites.length), 0);
});

test('a save response that omits the submitted draft cannot report success or discard unsaved changes', async t => {
  const page = await openFixture(t, { authenticated: true, pathname: '/' });
  await editTrip(page);
  await page.locator('#clientName').fill('שינוי שטיוטתו טרם אושרה TEST ONLY');
  await page.evaluate(() => {
    window.__testRpcResponseOverrides.pt_trip_save_draft = { version: 1, draft: { data: {}, published_updated_at: window.__testTrips[0].updated_at, updated_at: '2026-11-07T18:00:00.000Z' } };
  });
  await page.locator('#saveDraftBtn').click();
  await page.locator('#saveError').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#clientName').inputValue(), 'שינוי שטיוטתו טרם אושרה TEST ONLY');
  assert.equal(await page.evaluate(() => window.__testTrips[0].client_name), structuredTrip.client_name);
  assert.notEqual(await page.locator('#draftState').getAttribute('data-state'), 'saved');
  let confirmationShown = false;
  page.once('dialog', async dialog => { confirmationShown = true; await dialog.dismiss(); });
  await page.locator('#cancelBtn').click();
  assert.equal(confirmationShown, true, 'Unconfirmed draft changes still require confirmation before discarding');
  assert.equal(await page.locator('#editId').inputValue(), structuredTrip.id, 'An unconfirmed save does not clear the unsaved-change warning');
});

test('an invalid publication timestamp leaves the editor intact without showing public success', async t => {
  const page = await openFixture(t, { authenticated: true, pathname: '/' });
  await editTrip(page);
  await page.locator('#clientName').fill('פרסום שלא התקבל עבורו אישור תקין TEST ONLY');
  await page.evaluate(() => {
    window.__testRpcResponseOverrides.pt_trip_publish_draft = { version: 1, trip: { id: 'test-trip-1', public_id: 'synthetic-test-token', updated_at: 'invalid-revision', status: 'active' }, draft: null };
  });
  await page.locator('#saveBtn').click();
  await page.locator('#saveError').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#clientName').inputValue(), 'פרסום שלא התקבל עבורו אישור תקין TEST ONLY');
  assert.equal(await page.locator('#tripEditor').isVisible(), true);
  assert.equal(await page.locator('#tripListCard').isVisible(), false);
  assert.doesNotMatch(await page.locator('#toast').textContent(), /החופשה פורסמה/);
});

test('discarding a stale draft requires confirmation that the server draft is actually absent', async t => {
  const draft = { data: { destination: 'טיוטה ישנה שמיועדת להסרה TEST ONLY' }, published_updated_at: '2026-10-31T00:00:00.000Z', updated_at: '2026-11-07T12:00:00.000Z' };
  const page = await openFixture(t, { authenticated: true, pathname: '/', drafts: { 'test-trip-1': draft }, rpcResponseOverrides: { pt_trip_discard_draft: { version: 1, draft } } });
  await editTrip(page);
  assert.equal(await page.locator('#discardDraftBtn').isVisible(), true);
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#discardDraftBtn').click();
  await page.waitForFunction(() => document.getElementById('draftState').dataset.state === 'error');
  assert.equal(await page.locator('#discardDraftBtn').isVisible(), true, 'A contradictory response does not claim that the stale draft was removed');
  assert.equal(await page.locator('#destination').inputValue(), structuredTrip.destination);
  assert.doesNotMatch(await page.locator('#draftState').innerText(), /הטיוטה הישנה הוסרה/);
});


// Genuine browser screenshots: the app's own client-view renderer populated
// with the existing synthetic Rome fixture. No production data, Supabase calls
// or AI-generated interface is involved. Only included in pull-request QA.
test('capture real demo screenshots of the synthetic Rome itinerary and its actual attraction card', async t => {
  const page = await openFixture(t, {trips:[structuredClone(structuredTrip)]});
  await page.setViewportSize({width:393,height:852});
  await openClientItinerary(page);
  await page.locator('#timeline .pt-day-button').first().click();
  const museum=page.locator('#timeline details').filter({hasText:'מוזיאון הוותיקן'});
  await museum.locator('summary').waitFor({state:'visible'});
  const folder=path.join(root,'artifacts');
  await fs.mkdir(folder,{recursive:true});
  await page.screenshot({path:path.join(folder,'demo-itinerary.jpg'),type:'jpeg',quality:82,fullPage:true,animations:'disabled'});
  await museum.locator('summary').click();
  assert.equal(await museum.getAttribute('open'),'');
  assert.match(await museum.innerText(),/כניסה|כרטיס|10:15/);
  await page.screenshot({path:path.join(folder,'demo-attraction.jpg'),type:'jpeg',quality:82,fullPage:true,animations:'disabled'});
  assert.ok((await fs.stat(path.join(folder,'demo-itinerary.jpg'))).size>3000);
  assert.ok((await fs.stat(path.join(folder,'demo-attraction.jpg'))).size>3000);
});
