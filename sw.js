/* Public application shell for automatic offline destination knowledge.
 * Personal URLs, auth, Supabase, documents and any user data are NEVER cached. */
'use strict';
const CACHE = 'perfect-tours-public-shell-v10';
const OFFLINE_PATH = '/offline.html';
// Explicit allowlist: every file is public static code, never a trip-specific URL.
const SHELL = Object.freeze([
  "/index.html",
  "/offline.html",
  "/admin.css",
  "/destination-picker.css",
  "/client.css",
  "/client-content-guard.css",
  "/pwa-install.css",
  "/destination-guide.css",
  "/editor.css",
  "/feedback.css",
  "/agent-feedback.css",
  "/pwa-manifest.js",
  "/pwa-entry.js",
  "/itinerary-model.js",
  "/trip-presentation.js",
  "/pwa-install.js",
  "/client-content-guard.js",
  "/destination-guides-data.js",
  "/destination-content-engine.js",
  "/destination-country-reference.js",
  "/destination-catalog.js",
  "/destination-picker.js",
  "/destination-speech.js",
  "/destination-hebrew-pronunciation.js",
  "/destination-phrase-library.js",
  "/destination-recordings-generated.js",
  "/destination-recordings.js",
  "/destination-recorded-speech.js",
  "/offline-dictionary/config.js",
  "/destination-audio-packs.js",
  "/destination-audio-controls.js",
  "/destination-guide.js",
  "/client-view.js",
  "/trip-editor.js",
  "/feedback-service.js",
  "/client-feedback.js",
  "/agent-feedback.js",
  "/trip-documents-editor.js",
  "/auto-offline.js",
  "/app.js",
  "/icon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/app.webmanifest"
]);
const STATIC = new Set(SHELL.filter(path => path !== '/index.html' && path !== '/offline.html'));
const PERSONAL_ROUTES = new Set(['/', '/index.html']);
const NETWORK_NAV = new Set(['/', '/index.html', '/client.html', '/index-new.html', '/admin.html']);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Atomic install: do not activate a worker whose flight-mode shell is incomplete.
    await cache.addAll(SHELL.map(file => new Request(file, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key =>
      (key.startsWith('perfect-tours-public-shell-') || key.startsWith('perfect-tours-offline-')) && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Never cache private navigations, query strings or fragments. The public
  // shell is only returned at the normal personal-link route when offline.
  if (request.mode === 'navigate' && NETWORK_NAV.has(url.pathname)) {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(CACHE);
      if (PERSONAL_ROUTES.has(url.pathname) && url.searchParams.has('trip')) {
        const shell = await cache.match('/index.html');
        if (shell) return shell;
      }
      return await cache.match(OFFLINE_PATH) || new Response('Connect to the internet to open Perfect Tours.', {
        status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store'}
      });
    }));
    return;
  }
  // Query-bearing static assets and unknown/private paths are not intercepted.
  if (url.search || !STATIC.has(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Network-first for allowlisted PUBLIC static files fixes stale app code
    // after a Preview update. Offline still works from the last complete shell.
    // Never store personal URLs, query strings, API data, or documents.
    try {
      const fresh = await fetch(request, {cache: 'no-store'});
      if (fresh.ok && !fresh.redirected) {
        try { await cache.put(url.pathname, fresh.clone()); } catch (_) { /* Storage quota: use live response. */ }
        return fresh;
      }
    } catch (_) { /* Airplane mode: use previously verified public assets. */ }
    const cached = await cache.match(url.pathname);
    if (cached) return cached;
    return fetch(request);
  })());
});
