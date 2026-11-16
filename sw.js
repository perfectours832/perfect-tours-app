/* Installation support and a public fallback linking saved dictionaries.
   No trip HTML, API data or documents are cached. */
'use strict';

const OFFLINE_CACHE = 'perfect-tours-offline-v1';
const OFFLINE_PATH = '/offline.html';
const APP_ENTRIES = new Set(['/', '/index.html', '/client.html', '/index-new.html', '/admin.html']);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(OFFLINE_CACHE);
    await cache.add(new Request(OFFLINE_PATH, {cache: 'reload'}));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('perfect-tours-offline-') && name !== OFFLINE_CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.mode !== 'navigate' ||
      url.origin !== self.location.origin || !APP_ENTRIES.has(url.pathname)) return;

  // Always request the current server response. Even the personal-link HTML is
  // never written to Cache Storage; authenticated APIs and documents bypass us.
  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(OFFLINE_CACHE);
    const offline = await cache.match(OFFLINE_PATH);
    if (offline) return offline;
    return new Response('Connect to the internet and reopen Perfect Tours.', {
      status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store'}
    });
  }));
});
