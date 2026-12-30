/* Recorded phrases first; the existing correctly-matched device voice is fallback. */
(function (root, factory) {
  'use strict';
  const api = factory(root,
    typeof module === 'object' && module.exports ? require('./destination-recordings') : null,
    typeof module === 'object' && module.exports ? require('./destination-speech') : null);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DestinationRecordedSpeech = api;
})(typeof globalThis === 'object' ? globalThis : this, function (root, defaultRegistry, defaultSpeech) {
  'use strict';

  const AUDIO_CACHE = 'perfect-tours-phrase-audio-v1';
  const owners = new WeakMap();

  function create(options = {}, platform = root) {
    const registry = platform?.DestinationRecordings || root.DestinationRecordings || defaultRegistry;
    const engine = platform?.DestinationSpeech || root.DestinationSpeech || defaultSpeech;
    const schedule = typeof platform?.setTimeout === 'function' ? platform.setTimeout.bind(platform) : setTimeout;
    const unschedule = typeof platform?.clearTimeout === 'function' ? platform.clearTimeout.bind(platform) : clearTimeout;
    const ownerKey = platform && typeof platform === 'object' ? platform : root;
    let initialized = false, destroyed = false, recording = null, device = null;
    let lastKind = null, phase = 'idle', reason = null;
    let listener = typeof options.onChange === 'function' ? options.onChange : null;

    const hasAudio = typeof platform?.Audio === 'function';
    const clipFor = phrase => hasAudio ? registry?.find?.(phrase, options) : null;
    const recordedAvailable = () => hasAudio && Boolean(registry?.forLocale?.(options)?.length);

    function state() {
      const deviceState = device?.status || {};
      return {
        available: !destroyed && (recordedAvailable() || Boolean(device?.available)),
        busy: !destroyed && Boolean(recording || device?.busy),
        phase: destroyed ? 'destroyed' : lastKind === 'recording' ? phase : deviceState.phase || 'unavailable',
        reason: destroyed ? 'destroyed' : lastKind === 'recording' ? reason : deviceState.reason || null,
        source: lastKind
      };
    }

    function notify() {
      if (!initialized || destroyed || !listener) return;
      try { listener(state()); } catch (_) { /* A rendering error cannot confirm playback. */ }
    }

    device = engine?.create?.({...options, onChange: notify}, platform) || null;

    function clearMedia(run) {
      run.audio.onplaying = null;
      run.audio.onended = null;
      run.audio.onerror = null;
      try { run.audio.pause(); } catch (_) {}
      // Release the fetched resource as well as the object URL, including when
      // playback was still waiting on the network at cancellation time.
      try { run.audio.removeAttribute?.('src'); run.audio.load?.(); } catch (_) {}
      if (run.objectUrl) {
        try { platform.URL.revokeObjectURL(run.objectUrl); } catch (_) {}
        run.objectUrl = null;
      }
    }

    function finish(run, result, nextPhase, nextReason, publish = true) {
      if (!run || run.settled) return;
      run.settled = true;
      if (run.timer !== null) unschedule(run.timer);
      clearMedia(run);
      if (recording === run) { recording = null; phase = nextPhase; reason = nextReason; }
      if (owners.get(ownerKey) === controller) owners.delete(ownerKey);
      run.resolve(result);
      if (publish) notify();
    }

    function cancel(run, why = 'cancelled', publish = true) {
      finish(run, {ok: false, reason: why}, why === 'timeout' ? 'error' : 'idle', why, publish);
    }

    async function cachedBlob(clip) {
      // Only the dedicated public recording cache is consulted. No trip,
      // authentication or document cache is ever read or created here.
      const caches = platform?.caches;
      if (!caches || typeof caches.open !== 'function' ||
          typeof platform?.URL?.createObjectURL !== 'function') return null;
      try {
        if (typeof caches.has === 'function' && !await caches.has(AUDIO_CACHE)) return null;
        if (typeof caches.has !== 'function' && typeof caches.keys === 'function' &&
            !(await caches.keys()).includes(AUDIO_CACHE)) return null;
        const cache = await caches.open(AUDIO_CACHE);
        const response = await cache.match(clip.url);
        if (!response) return null;
        const invalid = async () => {
          // The scoped offline worker uses this same cache. Remove an invalid
          // entry so fallback to the original URL cannot serve it again.
          try { await cache.delete?.(clip.url); } catch (_) {}
          return null;
        };
        const mime = (response.headers?.get('content-type') || '').split(';', 1)[0].trim().toLowerCase();
        const audioType = /^audio\//.test(mime) || (mime === 'application/ogg' && /\.ogg$/i.test(clip.url));
        if (!response.ok || !audioType) return invalid();
        const blob = await response.blob();
        if (blob.size !== clip.byteLength) return invalid();
        if (!platform?.crypto?.subtle) return null;
        const digest = await platform.crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
        const checksum = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
        return checksum === clip.sha256 ? blob : invalid();
      } catch (_) { return null; }
    }

    function playRecording(clip) {
      device?.stop?.();
      if (recording) cancel(recording, 'cancelled', false);
      owners.get(ownerKey)?.stop?.();
      if (destroyed) return Promise.resolve({ok: false, reason: 'destroyed'});
      let audio;
      try { audio = new platform.Audio(); }
      catch (_) {
        lastKind = 'recording'; phase = 'error'; reason = 'audio-error'; notify();
        return Promise.resolve({ok: false, reason});
      }
      let resolve;
      const promise = new Promise(done => {resolve = done;});
      const run = {audio, resolve, timer: null, started: false, settled: false, objectUrl: null};
      recording = run;
      owners.set(ownerKey, controller);
      lastKind = 'recording'; phase = 'preparing'; reason = null;
      audio.onplaying = () => {
        if (destroyed || recording !== run || run.settled || run.started) return;
        run.started = true;
        if (run.timer !== null) unschedule(run.timer);
        run.timer = schedule(() => cancel(run, 'timeout'), 20000);
        phase = 'speaking'; reason = null; notify();
      };
      audio.onended = () => {
        if (destroyed || recording !== run || run.settled) return;
        finish(run, run.started ? {ok: true} : {ok: false, reason: 'not-started'},
          run.started ? 'idle' : 'error', run.started ? null : 'not-started');
      };
      audio.onerror = () => {
        if (destroyed || recording !== run || run.settled) return;
        finish(run, {ok: false, reason: 'audio-error'}, 'error', 'audio-error');
      };
      run.timer = schedule(() => cancel(run, 'timeout'), 8000);
      notify();
      // Cache reads are asynchronous. Cancellation while waiting must never
      // produce late audio, leaked object URLs or a false success result.
      Promise.resolve().then(async () => {
        const blob = await cachedBlob(clip);
        if (destroyed || recording !== run || run.settled) return;
        try {
          if (blob) run.objectUrl = platform.URL.createObjectURL(blob);
          audio.src = run.objectUrl || clip.url;
          const playing = audio.play();
          if (playing && typeof playing.catch === 'function') playing.catch(failed);
        } catch (error) { failed(error); }
      }).catch(failed);
      function failed(error) {
        if (destroyed || recording !== run || run.settled) return;
        const why = error?.name === 'NotAllowedError' ? 'not-allowed' : 'audio-error';
        finish(run, {ok: false, reason: why}, 'error', why);
      }
      return promise;
    }

    const controller = {
      get available() {return state().available;},
      get busy() {return state().busy;},
      get status() {return state();},
      supports(phrase) {return !destroyed && Boolean(clipFor(phrase) || device?.supports?.(phrase));},
      speak(phrase) {
        if (destroyed) return Promise.resolve({ok: false, reason: 'destroyed'});
        const clip = clipFor(phrase);
        if (clip) return playRecording(clip);
        if (recording) cancel(recording, 'cancelled', false);
        owners.get(ownerKey)?.stop?.();
        if (destroyed) return Promise.resolve({ok: false, reason: 'destroyed'});
        lastKind = 'device';
        owners.set(ownerKey, controller);
        if (!device?.speak) {
          owners.delete(ownerKey);
          return Promise.resolve({ok: false, reason: 'unavailable'});
        }
        const playing = device.speak(phrase);
        return Promise.resolve(playing).finally(() => {
          // The canceled device promise may settle after a recording has
          // already claimed this controller. Keep that recording's ownership.
          if (!recording && !device.busy && owners.get(ownerKey) === controller) owners.delete(ownerKey);
        });
      },
      stop() {
        if (destroyed) return;
        if (recording) cancel(recording, 'cancelled', false);
        device?.stop?.();
        if (owners.get(ownerKey) === controller) owners.delete(ownerKey);
        lastKind = null;
        notify();
      },
      destroy() {
        if (destroyed) return;
        destroyed = true;
        listener = null;
        if (recording) cancel(recording, 'cancelled', false);
        device?.destroy?.();
        if (owners.get(ownerKey) === controller) owners.delete(ownerKey);
      }
    };
    initialized = true;
    return Object.freeze(controller);
  }

  return Object.freeze({create, AUDIO_CACHE});
});
