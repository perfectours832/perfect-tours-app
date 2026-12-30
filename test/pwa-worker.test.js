'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const code = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
const origin = 'https://travel.example.test';

function harness({offline = false} = {}) {
  const listeners = new Map(), stores = new Map(), requests = [], additions = [], deleted = [];
  let claimed = 0, skipped = 0;
  const url = value => new URL(typeof value === 'string' ? value : value.url, origin).href;
  const cacheFor = name => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    return {
      async add(request) {
        additions.push({url: url(request), cache: request.cache});
        const content = new URL(url(request)).pathname === '/index.html' ? 'PUBLIC CLIENT APP SHELL' : 'PUBLIC STATIC ASSET';
        store.set(url(request), new Response(content));
      },
      async addAll(requests) { for (const request of requests) await this.add(request); },
      async match(request) { return store.get(url(request))?.clone(); }
    };
  };
  const caches = {
    open: async name => cacheFor(name),
    keys: async () => [...stores.keys()],
    delete: async name => { deleted.push(name); return stores.delete(name); }
  };
  const context = vm.createContext({
    URL, Response, Set, Promise, caches,
    Request: class {constructor(value, options) { this.url = url(value); this.cache = options?.cache; }},
    fetch: async request => {
      requests.push(request);
      if (offline) throw new TypeError('No network on flight');
      return new Response('CURRENT NETWORK PAGE');
    },
    self: {
      location: {origin}, addEventListener: (name, callback) => listeners.set(name, callback),
      skipWaiting: async () => { skipped++; },
      clients: {claim: async () => { claimed++; }}
    }
  });
  vm.runInContext(code, context);
  async function lifecycle(name) {
    let promise;
    listeners.get(name)({waitUntil(p) {promise = p;}});
    await promise;
  }
  function request(path, {method = 'GET', mode = 'navigate'} = {}) {
    let intercepted = false, response;
    const item = {url: new URL(path, origin).href, method, mode};
    listeners.get('fetch')({request: item, respondWith(p) {intercepted = true; response = p;}});
    return {intercepted, response, item};
  }
  return {stores, requests, additions, deleted, lifecycle, request,
    get claimed() {return claimed;}, get skipped() {return skipped;}};
}

test('service worker and both offline modules always agree on their current public cache version', () => {
  const base=path.join(__dirname,'..');
  const sources=['sw.js','auto-offline.js']
    .map(file=>fs.readFileSync(path.join(base,file),'utf8'));
  const versions=sources.map(source=>source.match(/perfect-tours-public-shell-v[0-9]+/)?.[0]);
  assert.ok(versions.every(Boolean),'Every offline module declares a cache version');
  assert.equal(new Set(versions).size,1,'The encrypted offline module and worker share a fresh cache version');
});

test('install prepares a public shell without any personal trip URL or Supabase request', async () => {
  const h = harness();
  await h.lifecycle('install');
  assert.ok(h.additions.length >= 30, 'The entire static shell is bundled for airplane use');
  for (const file of ['/index.html','/offline.html','/app.js','/client-view.js',
    '/auto-offline.js','/destination-guide.js','/client.css']) {
    assert.ok(h.additions.some(item => item.url === origin + file), file);
  }
  assert.ok(h.additions.every(item => item.cache === 'reload'));
  assert.ok(h.additions.every(item => !/\?|supabase|\/documents\//i.test(item.url)));
  assert.equal(h.skipped, 1);
  assert.deepEqual(h.requests, []);
});

test('activation only removes old Perfect Tours cache families, never unrelated app data', async () => {
  const h = harness();
  await h.lifecycle('install');
  h.stores.set('another-app-cache', new Map());
  h.stores.set('perfect-tours-public-shell-old', new Map());
  h.stores.set('perfect-tours-offline-old', new Map());
  await h.lifecycle('activate');
  assert.deepEqual(h.deleted.sort(), ['perfect-tours-offline-old','perfect-tours-public-shell-old']);
  assert.equal(h.stores.has('another-app-cache'), true);
  assert.equal(h.claimed, 1);
});

test('online personal-link navigation gets fresh server HTML, never caches a secret token', async () => {
  const h = harness(); await h.lifecycle('install');
  for (const page of ['/?trip=PRIVATE-TEST-TOKEN', '/index.html?trip=PRIVATE-TEST-TOKEN',
    '/admin.html', '/client.html']) {
    const result = h.request(page);
    assert.equal(result.intercepted, true);
    assert.equal(await (await result.response).text(), 'CURRENT NETWORK PAGE');
  }
  const keys = [...h.stores.values()].flatMap(store => [...store.keys()]);
  assert.ok(keys.some(key => key === origin + '/index.html'));
  assert.ok(keys.every(key => !key.includes('PRIVATE-TEST-TOKEN')));
});

test('offline personal URL launches the PUBLIC shell; admin and unprepared routes get a connection message', async () => {
  const h = harness({offline: true}); await h.lifecycle('install');
  for (const page of ['/?trip=PRIVATE-TEST-TOKEN', '/index.html?trip=PRIVATE-TEST-TOKEN']) {
    const result = h.request(page);
    assert.equal(result.intercepted, true);
    assert.equal(await (await result.response).text(), 'PUBLIC CLIENT APP SHELL');
    assert.equal(new URL(result.item.url).searchParams.get('trip'), 'PRIVATE-TEST-TOKEN');
  }
  for (const page of ['/', '/admin.html', '/client.html', '/index-new.html']) {
    const result = h.request(page);
    assert.equal(await (await result.response).text(), 'PUBLIC STATIC ASSET');
  }
  const noInstall = harness({offline: true});
  const result = noInstall.request('/?trip=PRIVATE-TEST-TOKEN');
  const failure = await result.response;
  assert.equal(failure.status, 503);
  assert.doesNotMatch(await failure.text(), /PRIVATE-TEST-TOKEN/);
});

test('foreign/private API, documents, unknown assets and non-GET requests bypass the worker', async () => {
  const h = harness(); await h.lifecycle('install');
  for (const [path, options] of [
    ['https://project.supabase.co/rest/v1/rpc/get_public_trip',{mode:'cors',method:'POST'}],
    ['/docs/private-ticket.pdf?token=PRIVATE-TEST-TOKEN',{mode:'no-cors'}],
    ['/.netlify/functions/app-manifest?trip=PRIVATE-TEST-TOKEN',{mode:'cors'}],
    ['/assets/personal-document.pdf',{mode:'no-cors'}],
    ['/some-user-photo.jpg',{mode:'no-cors'}],
    ['/app.js?trip=PRIVATE-TEST-TOKEN',{mode:'no-cors'}],
    ['/?trip=PRIVATE-TEST-TOKEN',{method:'POST'}]
  ]) assert.equal(h.request(path,options).intercepted,false,path);
  const known = h.request('/app.js',{mode:'no-cors'});
  assert.equal(known.intercepted,true);
  assert.equal(await (await known.response).text(),'CURRENT NETWORK PAGE',
    'Online static assets must be refreshed instead of serving stale code');
  assert.equal(h.requests.length,1);
  const offline = harness({offline:true});
  await offline.lifecycle('install');
  const saved = offline.request('/app.js',{mode:'no-cors'});
  assert.equal(await (await saved.response).text(),'PUBLIC STATIC ASSET',
    'Airplane mode still serves the cached public app shell');
});
