/* Explicit downloads of public phrasebooks and verified recordings. */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DestinationAudioPacks = api;
})(typeof globalThis === 'object' ? globalThis : this, function (root) {
  'use strict';
  function create(platform = root, registry = platform.DestinationRecordings, config = platform.DestinationAudioConfig) {
    const running = new Map();
    const origin = platform.location?.origin || 'https://invalid.example';
    const absolute = value => new URL(value, origin).href;
    const supported = () => Boolean(config && registry && platform.caches && platform.crypto?.subtle &&
      typeof platform.fetch === 'function' && platform.navigator?.serviceWorker && platform.isSecureContext !== false);
    const fail = (code, message = code) => { const error = new Error(message); error.code = code; throw error; };
    const packPath = (country, language) => `/offline-dictionary/packs/${country}-${language}.json`;
    const abort = signal => { if (signal?.aborted) fail('aborted', 'Download cancelled'); };
    function options(input) {
      if (!input || !/^[A-Z]{2}$/.test(input.countryCode) ||
          !/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(input.languageCode) ||
          !Array.isArray(input.phrases)) fail('invalid-pack', 'Invalid dictionary selection');
      const catalog = platform.DestinationCatalog;
      if (catalog) {
        const guide = catalog.get(input.countryCode);
        if (!guide || !(guide.languages || []).some(item => item.code === input.languageCode)) fail('invalid-pack');
      }
      // Resolve one row at a time: the registry deduplicates URLs in bulk lookups.
      const clips = input.phrases.map(phrase => registry?.listForPhrases?.([phrase], input)?.[0]).filter(Boolean);
      const assets = new Map();
      for (const clip of clips) {
        const existing = assets.get(clip.url);
        if (!validClip(clip) || (existing && (existing.sha256 !== clip.sha256 || existing.byteLength !== clip.byteLength))) fail('invalid-recording');
        assets.set(clip.url, clip);
      }
      return {countryCode: input.countryCode, languageCode: input.languageCode,
        total: input.phrases.length, clips, files: [...assets.values()], key: packPath(input.countryCode, input.languageCode)};
    }
    function validClip(item) {
      return item && item.sourceVerified === true &&
        /^\/assets\/audio\/[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*\/[a-z0-9][a-z0-9-]*\.(?:wav|mp3|ogg)$/i.test(item.url) &&
        /^[a-f0-9]{64}$/.test(item.sha256) && Number.isInteger(item.byteLength) && item.byteLength > 0 && item.byteLength <= 5000000;
    }
    const fingerprint = files => files.map(item => `${item.url}:${item.sha256}`).sort().join('|');
    async function digest(buffer) {
      return Array.from(new Uint8Array(await platform.crypto.subtle.digest('SHA-256', buffer)))
        .map(value => value.toString(16).padStart(2, '0')).join('');
    }
    async function validAudio(response, item) {
      if (!response || !response.ok || response.redirected ||
          !/^(?:audio\/|application\/ogg(?:;|$))/i.test(response.headers.get('content-type') || '')) return false;
      const data = await response.clone().arrayBuffer();
      return data.byteLength === item.byteLength && await digest(data) === item.sha256;
    }
    function validMetadata(value) {
      return value && typeof value.version === 'string' && /^[a-z0-9._-]{1,64}$/i.test(value.version) &&
        /^[A-Z]{2}$/.test(value.countryCode) &&
        /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(value.languageCode) &&
        Number.isInteger(value.total) && value.total > 0 && value.total <= 1000 &&
        typeof value.fingerprint === 'string' && Array.isArray(value.files) && value.files.length > 0 &&
        value.files.every(url => registry.entries.some(item => item.url === url && validClip(item))) &&
        typeof value.savedAt === 'string';
    }
    async function readMetadata(key) {
      const cache = await platform.caches.open(config.packsCache);
      const response = await cache.match(absolute(key));
      if (!response) return null;
      try {
        const value = await response.json();
        return validMetadata(value) && packPath(value.countryCode, value.languageCode) === key ? value : null;
      }
      catch (_) { return null; }
    }
    async function shellComplete() {
      const cache = await platform.caches.open(config.shellCache);
      for (const file of config.shell) if (!(await cache.match(absolute(file)))?.ok) return false;
      return true;
    }
    async function status(input, {forPlayback = false} = {}) {
      const selected = options(input);
      const result = {supported: supported(), total: selected.total, available: selected.clips.length,
        downloaded: 0, ready: false, installed: false, countryCode: selected.countryCode,
        languageCode: selected.languageCode, url: config?.scope || '/offline-dictionary/'};
      if (!result.supported) return result;
      const cache = await platform.caches.open(config.audioCache);
      const cached = new Set();
      for (const item of selected.files) {
        if (await validAudio(await cache.match(absolute(item.url)), item)) cached.add(item.url);
      }
      result.downloaded = selected.clips.filter(clip => cached.has(clip.url)).length;
      const metadata = await readMetadata(selected.key);
      result.installed = Boolean(metadata);
      // The shared dictionary may have been upgraded by a different destination.
      // Online preparation still refreshes the worker and shell for older packs.
      result.ready = Boolean(metadata && (forPlayback || metadata.version === config.version) &&
        selected.files.length && metadata.fingerprint === fingerprint(selected.files) &&
        metadata.total === selected.total && result.downloaded === result.available && await shellComplete());
      return result;
    }
    async function list() {
      if (!supported()) return [];
      const cache = await platform.caches.open(config.packsCache), found = [];
      for (const request of await cache.keys()) {
        const url = new URL(request.url);
        if (url.origin !== origin || url.search || !/^\/offline-dictionary\/packs\/[A-Z]{2}-[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*\.json$/.test(url.pathname)) continue;
        const metadata = await readMetadata(url.pathname);
        if (metadata) found.push(metadata);
      }
      return found.sort((a, b) => a.countryCode.localeCompare(b.countryCode) || a.languageCode.localeCompare(b.languageCode));
    }
    async function activateWorker() {
      const registration = await platform.navigator.serviceWorker.register(config.worker, {scope: config.scope});
      const worker = registration.installing || registration.waiting;
      // An older active worker may not recognise newly added recording URLs.
      // Wait for a pending public-dictionary update before promising readiness.
      if (!worker && registration.active) return;
      if (!worker) fail('worker-unavailable');
      await new Promise((resolve, reject) => {
        const timer = platform.setTimeout(() => done(new Error('Offline worker activation timed out')), 20000);
        const changed = () => { if (worker.state === 'activated') done(); else if (worker.state === 'redundant') done(new Error('Offline worker installation failed')); };
        function done(error) { platform.clearTimeout(timer); worker.removeEventListener('statechange', changed); error ? reject(error) : resolve(); }
        worker.addEventListener('statechange', changed); changed();
      });
    }
    async function download(input, {onProgress, signal} = {}) {
      if (!supported()) fail('unsupported', 'Offline downloads are not supported in this browser');
      const selected = options(input);
      if (!selected.files.length) fail('no-recordings', 'No recordings are available for this dictionary yet');
      if (running.has(selected.key)) return running.get(selected.key);
      const task = (async () => {
        abort(signal);
        await activateWorker();
        const resources = [...config.shell.map(url => ({url})), ...selected.files];
        const responses = [];
        for (const [index, resource] of resources.entries()) {
          abort(signal);
          const response = await platform.fetch(absolute(resource.url), {
            credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer', signal
          });
          if (!response.ok || response.redirected) fail('download-failed', 'A dictionary file could not be downloaded');
          if (resource.sha256) {
            if (!(await validAudio(response, resource))) fail('invalid-audio', 'The recording did not pass its file check');
          } else {
            const type = response.headers.get('content-type') || '';
            const required = resource.url.endsWith('.html') ? /^text\/html\b/i
              : resource.url.endsWith('.css') ? /^text\/css\b/i : /^(?:text|application)\/(?:javascript|ecmascript)\b/i;
            if (!required.test(type)) fail('invalid-file', 'A dictionary file has an unexpected format');
          }
          responses.push({resource, response});
          try { onProgress?.({completed: index + 1, total: resources.length}); } catch (_) { /* Progress UI does not control the download. */ }
        }
        abort(signal);
        const shell = await platform.caches.open(config.shellCache), audio = await platform.caches.open(config.audioCache);
        for (const {resource, response} of responses) {
          abort(signal);
          await (resource.sha256 ? audio : shell).put(absolute(resource.url), response.clone());
        }
        const metadata = {version: config.version, countryCode: selected.countryCode, languageCode: selected.languageCode,
          total: selected.total, files: selected.files.map(item => item.url), fingerprint: fingerprint(selected.files), savedAt: new Date().toISOString()};
        const meta = await platform.caches.open(config.packsCache);
        await meta.put(absolute(selected.key), new platform.Response(JSON.stringify(metadata), {headers: {'Content-Type': 'application/json'}}));
        const result = await status(input);
        if (!result.ready) fail('incomplete-download', 'The dictionary download is incomplete');
        return result;
      })();
      running.set(selected.key, task);
      try { return await task; } finally { running.delete(selected.key); }
    }
    async function remove(input) {
      if (!supported()) fail('unsupported');
      const selected = options(input);
      // A silent background save may still be finalizing after its metadata
      // becomes visible. Serialize removal behind it so a user action does
      // not fail with a spurious "busy" error or leave a half-removed pack.
      if (running.has(selected.key)) {
        try { await running.get(selected.key); } catch (_) { /* Remove any partial pack too. */ }
      }
      const metadata = await readMetadata(selected.key);
      const cache = await platform.caches.open(config.packsCache);
      await cache.delete(absolute(selected.key));
      const retained = new Set((await list()).flatMap(item => item.files));
      const audio = await platform.caches.open(config.audioCache);
      for (const url of metadata?.files || []) if (!retained.has(url)) await audio.delete(absolute(url));
      if (!retained.size) await platform.caches.delete(config.shellCache);
      return status(input);
    }
    return Object.freeze({status, download, remove, list});
  }
  const instance = create();
  return Object.freeze({create, ...instance});
});
