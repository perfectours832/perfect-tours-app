'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
const origin = 'https://travel.example.test';

function harness({offline = false} = {}) {
  const listeners = new Map(), stores = new Map(), requests = [], added = [], deleted = [];
  let claimed = 0, skipped = 0;
  const key = value => new URL(typeof value === 'string' ? value : value.url, origin).href;
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        async add(request) { added.push({url: key(request), cache: request.cache}); store.set(key(request), new Response('PUBLIC OFFLINE PAGE')); },
        async match(request) { return store.get(key(request))?.clone(); }
      };
    },
    async keys() { return [...stores.keys()]; },
    async delete(name) { deleted.push(name); return stores.delete(name); }
  };
  const context = vm.createContext({
    URL, Response, Set, Promise, caches,
    Request: class {constructor(url, options) { this.url = key(url); this.cache = options?.cache; }},
    fetch: async request => {
      requests.push(request);
      if (offline) throw new TypeError('Synthetic offline network');
      return new Response('CURRENT ONLINE PAGE');
    },
    self: {
      location: {origin},
      addEventListener: (type, handler) => listeners.set(type, handler),
      skipWaiting: async () => {skipped++;},
      clients: {claim: async () => {claimed++;}}
    }
  });
  vm.runInContext(source, context);
  async function lifecycle(type) {
    let promise;
    listeners.get(type)({waitUntil(value) {promise = value;}});
    await promise;
  }
  function request(url, {method = 'GET', mode = 'navigate'} = {}) {
    let intercepted = false, response;
    const request = {url: new URL(url, origin).href, method, mode};
    listeners.get('fetch')({request, respondWith(value) {intercepted = true; response = value;}});
    return {intercepted, response, request};
  }
  return {stores, requests, added, deleted, lifecycle, request, get claimed() {return claimed;}, get skipped() {return skipped;}};
}

test('installation precaches only the public offline page and cleanup is limited to its own cache family', async () => {
  const h = harness();
  h.stores.set('another-app-cache', new Map());
  h.stores.set('perfect-tours-offline-old', new Map());
  await h.lifecycle('install');
  assert.deepEqual(h.added, [{url: `${origin}/offline.html`, cache: 'reload'}]);
  assert.equal(h.skipped, 1);
  await h.lifecycle('activate');
  assert.deepEqual(h.deleted, ['perfect-tours-offline-old']);
  assert.equal(h.stores.has('another-app-cache'), true);
  assert.equal(h.claimed, 1);
});

test('online personal-link navigation returns the current network response without caching its HTML or token', async () => {
  const h = harness();
  await h.lifecycle('install');
  for (const entry of ['/', '/index.html', '/client.html', '/index-new.html', '/admin.html']) {
    const result = h.request(`${entry}?trip=PRIVATE-TEST-ONLY-LINK`);
    assert.equal(result.intercepted, true);
    assert.equal(await (await result.response).text(), 'CURRENT ONLINE PAGE');
    assert.equal(h.requests.at(-1), result.request);
  }
  const cacheKeys = [...h.stores.values()].flatMap(store => [...store.keys()]);
  assert.deepEqual(cacheKeys, [`${origin}/offline.html`]);
  assert.equal(h.added.length, 1);
});

test('Supabase, authentication, private documents, manifests and static assets bypass the worker', async () => {
  const h = harness();
  for (const [url, options] of [
    ['https://project.supabase.co/rest/v1/rpc/read_trip', {mode: 'cors', method: 'POST'}],
    ['https://project.supabase.co/auth/v1/user', {mode: 'cors'}],
    ['/password.html#access_token=PRIVATE-TEST-ONLY', {}],
    ['/docs/private-ticket.pdf?token=PRIVATE-TEST-ONLY', {}],
    ['/.netlify/functions/app-manifest?trip=PRIVATE-TEST-ONLY', {mode: 'cors'}],
    ['/assets/private-photo.jpg', {mode: 'no-cors'}],
    ['/app.js', {mode: 'no-cors'}],
    ['/?trip=PRIVATE-TEST-ONLY', {method: 'POST'}]
  ]) {
    assert.equal(h.request(url, options).intercepted, false, url);
  }
  assert.deepEqual(h.requests, []);
  assert.deepEqual(h.added, []);
  assert.deepEqual([...h.stores.keys()], []);
});

test('offline navigation shows a public connection message and never a cached customer trip', async () => {
  const h = harness({offline: true});
  await h.lifecycle('install');
  const result = h.request('/?trip=PRIVATE-TEST-ONLY-LINK');
  assert.equal(result.intercepted, true);
  assert.equal(await (await result.response).text(), 'PUBLIC OFFLINE PAGE');
  assert.deepEqual([...h.stores.values()].flatMap(store => [...store.keys()]), [`${origin}/offline.html`]);
  const missing = harness({offline: true});
  const response = await missing.request('/?trip=PRIVATE-TEST-ONLY-LINK').response;
  assert.equal(response.status, 503);
  const body = await response.text();
  assert.match(body, /Connect to the internet/);
  assert.doesNotMatch(body, /PRIVATE-TEST-ONLY/);
});
