'use strict';

const {test, before, after} = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const {existsSync} = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..');
let server, browser, baseURL;
const fixture = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><link rel="stylesheet" href="/client-content-guard.css"><style>.hidden{display:none!important}#clientPage{padding:20px}textarea,input,select,[contenteditable]{display:block;margin:8px}</style></head><body><p id="outside" tabindex="0">Outside client content TEST ONLY</p><div id="adminPage"><input id="adminField" value="Agent text TEST ONLY"></div><main id="clientPage"><h1 id="title" tabindex="0">מסלול בדיקה TEST ONLY</h1><p id="description">Client itinerary text TEST ONLY</p><img id="image" alt="TEST ONLY" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Crect width='40' height='40' fill='navy'/%3E%3C/svg%3E"><a id="link" href="#description">Navigation TEST ONLY</a><textarea id="feedback">Feedback text TEST ONLY</textarea><input id="request" value="Request text TEST ONLY"><select id="choice"><option>Choice TEST ONLY</option></select><div id="editable" contenteditable="true">Editable text TEST ONLY</div><button id="action">Action TEST ONLY</button></main><script src="/client-content-guard.js"></script><script>window.actionCount=0;document.getElementById('action').addEventListener('click',()=>window.actionCount++);ClientContentGuard.setEnabled(document.getElementById('clientPage'),true);</script></body></html>`;

before(async () => {
  server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (pathname === '/') {res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}).end(fixture); return;}
    if (!['/client-content-guard.js', '/client-content-guard.css'].includes(pathname)) {res.writeHead(404).end(); return;}
    res.writeHead(200, {'Content-Type': pathname.endsWith('.css') ? 'text/css' : 'application/javascript'}).end(await fs.readFile(path.join(root, pathname.slice(1))));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  baseURL = `http://127.0.0.1:${server.address().port}`;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
  browser = await chromium.launch({executablePath, headless: true, args: ['--no-sandbox']});
});
after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise(resolve => server.close(resolve));
});

async function openPage(t) {
  const context = await browser.newContext({viewport: {width: 393, height: 851}, serviceWorkers: 'block'});
  await context.route('**/*', route => new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort());
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(async () => {assert.deepEqual(errors, []); await context.close();});
  await page.goto(baseURL);
  return page;
}

async function eventResult(page, selector, type, options = {}) {
  return page.evaluate(({selector, type, options}) => {
    const target = selector === 'document' ? document : document.querySelector(selector);
    const event = type === 'keydown' ? new KeyboardEvent(type, {bubbles: true, cancelable: true, ...options}) : new Event(type, {bubbles: true, cancelable: true});
    target.dispatchEvent(event);
    return event.defaultPrevented;
  }, {selector, type, options});
}
async function select(page, selector) {
  await page.evaluate(selector => {
    const target = document.querySelector(selector), range = document.createRange();
    range.selectNodeContents(target);
    const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range);
  }, selector);
}

test('published client content blocks ordinary copy, cut, selection menus, dragging and common shortcuts', async t => {
  const page = await openPage(t);
  for (const type of ['copy', 'cut', 'contextmenu', 'selectstart', 'dragstart']) assert.equal(await eventResult(page, '#description', type), true, type);
  for (const key of ['a', 'c', 'x', 's', 'p']) {
    assert.equal(await eventResult(page, '#title', 'keydown', {key, ctrlKey: true}), true, `Ctrl+${key}`);
    assert.equal(await eventResult(page, '#title', 'keydown', {key, metaKey: true}), true, `Cmd+${key}`);
  }
  assert.equal(await page.locator('#description').evaluate(node => getComputedStyle(node).userSelect), 'none');
  assert.equal(await page.locator('#image').evaluate(node => getComputedStyle(node).webkitUserDrag), 'none');
});

test('a client selection is protected even when the clipboard event targets body or spans an ancestor', async t => {
  const page = await openPage(t);
  await select(page, '#description');
  assert.equal(await eventResult(page, 'body', 'copy'), true);
  assert.equal(await eventResult(page, 'document', 'cut'), true);
  await page.evaluate(() => {
    const range = document.createRange();
    range.setStart(document.getElementById('outside').firstChild, 0);
    range.setEnd(document.getElementById('description').firstChild, 6);
    const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range);
  });
  assert.equal(await eventResult(page, 'body', 'copy'), true);
  await select(page, '#outside');
  assert.equal(await eventResult(page, 'body', 'copy'), false, 'Unrelated page content is outside the guard');
});

test('feedback, change-request and contenteditable fields retain native editing, copy and paste', async t => {
  const page = await openPage(t);
  for (const selector of ['#feedback', '#request', '#choice', '#editable', '#adminField']) {
    await page.locator(selector).focus();
    for (const type of ['copy', 'cut', 'contextmenu', 'selectstart', 'paste']) assert.equal(await eventResult(page, selector, type), false, `${selector}: ${type}`);
    for (const key of ['a', 'c', 'x', 'v', 'p', 's']) assert.equal(await eventResult(page, selector, 'keydown', {key, ctrlKey: true}), false, `${selector}: Ctrl+${key}`);
    assert.notEqual(await page.locator(selector).evaluate(node => getComputedStyle(node).userSelect), 'none');
  }
  await page.locator('#feedback').fill('טיוטת משוב TEST ONLY');
  await page.keyboard.press('Control+A');
  await page.keyboard.type('Updated draft TEST ONLY');
  assert.equal(await page.locator('#feedback').inputValue(), 'Updated draft TEST ONLY');
  assert.equal(await eventResult(page, 'body', 'copy'), false, 'Body clipboard events preserve the focused editable field');
});

test('navigation, actions, zoom and accessibility/devtools keys remain usable', async t => {
  const page = await openPage(t);
  await page.locator('#action').click();
  assert.equal(await page.evaluate(() => window.actionCount), 1);
  await page.locator('#link').click();
  assert.equal(new URL(page.url()).hash, '#description');
  for (const options of [{key: '+', ctrlKey: true}, {key: '-', ctrlKey: true}, {key: '0', ctrlKey: true}, {key: 'Tab'}, {key: 'F12'}, {key: 'a', ctrlKey: true, altKey: true}, {key: 'ArrowDown'}]) {
    assert.equal(await eventResult(page, '#title', 'keydown', options), false, JSON.stringify(options));
  }
  assert.equal(await eventResult(page, '#outside', 'contextmenu'), false);
});

test('enable is idempotent and disable removes protection without leaving duplicate listeners', async t => {
  const page = await openPage(t);
  const result = await page.evaluate(() => {
    const client = document.getElementById('clientPage');
    for (let index = 0; index < 8; index++) ClientContentGuard.setEnabled(client, true);
    let prevented = 0;
    const event = new Event('copy', {bubbles: true, cancelable: true});
    event.preventDefault = () => {prevented++;};
    document.getElementById('description').dispatchEvent(event);
    return {prevented, notices: client.querySelectorAll('.pt-content-print-notice').length};
  });
  assert.deepEqual(result, {prevented: 1, notices: 1});
  await page.evaluate(() => ClientContentGuard.setEnabled(document.getElementById('clientPage'), false));
  assert.equal(await page.locator('#clientPage').getAttribute('data-content-protected'), null);
  assert.equal(await eventResult(page, '#description', 'copy'), false);
  assert.notEqual(await page.locator('#description').evaluate(node => getComputedStyle(node).userSelect), 'none');
  await page.evaluate(() => ClientContentGuard.setEnabled(document.getElementById('clientPage'), true));
  assert.equal(await eventResult(page, '#description', 'copy'), true);
});

test('hidden views and agent previews never intercept copy or apply print restrictions', async t => {
  const page = await openPage(t);
  for (const hide of ['hiddenAttribute', 'hiddenClass', 'displayNone', 'visibilityHidden', 'agentPreview']) {
    await page.evaluate(hide => {
      const client = document.getElementById('clientPage');
      client.hidden = hide === 'hiddenAttribute';
      client.classList.toggle('hidden', hide === 'hiddenClass');
      client.style.display = hide === 'displayNone' ? 'none' : '';
      client.style.visibility = hide === 'visibilityHidden' ? 'hidden' : '';
      document.body.classList.toggle('agent-preview', hide === 'agentPreview');
    }, hide);
    assert.equal(await eventResult(page, '#description', 'copy'), false, hide);
    assert.equal(await eventResult(page, 'body', 'keydown', {key: 'p', ctrlKey: true}), false, hide);
  }
  await page.emulateMedia({media: 'print'});
  assert.equal(await page.locator('#description').isVisible(), true, 'Agent preview keeps its printable content');
  assert.equal(await page.locator('.pt-content-print-notice').isVisible(), false);
  await page.evaluate(() => ClientContentGuard.setEnabled(document.getElementById('adminPage'), true));
  assert.equal(await page.locator('#adminPage').getAttribute('data-content-protected'), null, 'An accidental call cannot protect the admin root');
});

test('printing the protected client emits a viewing notice while preserving unrelated/admin content', async t => {
  const page = await openPage(t);
  assert.equal(await page.locator('.pt-content-print-notice').isVisible(), false);
  await page.emulateMedia({media: 'print'});
  assert.equal(await page.locator('#description').isVisible(), false);
  assert.equal(await page.locator('.pt-content-print-notice').isVisible(), true);
  assert.match(await page.locator('.pt-content-print-notice').innerText(), /Perfect Tours/);
  assert.equal(await page.locator('#adminField').isVisible(), true);
  await page.evaluate(() => {
    document.documentElement.lang = 'en';
    ClientContentGuard.setEnabled(document.getElementById('clientPage'), true);
  });
  assert.equal(await page.locator('.pt-content-print-notice').innerText(), 'This content is available in the Perfect Tours app.');
});
