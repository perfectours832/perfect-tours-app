/* A separate scope for public, explicitly downloaded dictionary packs. */
'use strict';
importScripts('/offline-dictionary/config.js', '/destination-recordings-generated.js', '/destination-recordings.js');
const config = self.DestinationAudioConfig;
const shell = new Set(config.shell);
const recordings = new Set(self.DestinationRecordings.entries.map(item => item.url));

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

async function rangeResponse(response, value) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value || '');
  if (!match || (!match[1] && !match[2])) return response;
  const data = await response.arrayBuffer(), length = data.byteLength;
  const start = match[1] ? Number(match[1]) : Math.max(0, length - Number(match[2]));
  const end = match[1] ? (match[2] ? Math.min(Number(match[2]), length - 1) : length - 1) : length - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= length || end < start) {
    return new Response(null, {status: 416, headers: {'Content-Range': `bytes */${length}`}});
  }
  const headers = new Headers(response.headers);
  headers.set('Content-Range', `bytes ${start}-${end}/${length}`);
  headers.set('Content-Length', String(end - start + 1));
  headers.set('Accept-Ranges', 'bytes');
  return new Response(data.slice(start, end + 1), {status: 206, headers});
}

self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.search || url.hash) return;
  const pathname = url.pathname === config.scope ? '/offline-dictionary/index.html' : url.pathname;
  if (!shell.has(pathname) && !recordings.has(pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(recordings.has(pathname) ? config.audioCache : config.shellCache);
    const response = await cache.match(new URL(pathname, self.location.origin).href);
    if (response) return recordings.has(pathname) && request.headers.has('Range')
      ? rangeResponse(response, request.headers.get('Range')) : response;
    try { return await fetch(request); }
    catch (_) { return new Response('This dictionary file is not saved. Download it while online.', {status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}}); }
  })());
});
