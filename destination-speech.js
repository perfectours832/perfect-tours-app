/* Device speech for destination phrases. Never substitutes a different language. */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DestinationSpeech = api;
})(typeof globalThis === 'object' ? globalThis : this, function (root) {
  'use strict';

  // SpeechSynthesis has a device-wide queue. A controller may cancel only a
  // phrase owned by this module, rather than unrelated speech on the page.
  const owners = new WeakMap();

  function locale(value) {
    if (typeof value !== 'string') return '';
    const normalized = value.trim().replace(/_/g, '-');
    return /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(normalized) ? normalized : '';
  }

  const primary = value => locale(value).split('-')[0].toLowerCase();

  function create(options = {}, platform = root) {
    const requestedLocale = locale(options.locale || options.languageCode);
    const language = primary(options.languageCode || requestedLocale);
    const synthesis = platform?.speechSynthesis;
    const Utterance = platform?.SpeechSynthesisUtterance;
    const hasAPI = Boolean(language && synthesis && typeof synthesis.getVoices === 'function' &&
      typeof synthesis.speak === 'function' && typeof synthesis.cancel === 'function' && typeof Utterance === 'function');
    const schedule = typeof platform?.setTimeout === 'function' ? platform.setTimeout.bind(platform) : setTimeout;
    const unschedule = typeof platform?.clearTimeout === 'function' ? platform.clearTimeout.bind(platform) : clearTimeout;
    // Dialectal phrasebooks need an appropriately tagged device voice.
    // A generic Arabic voice must not read Egyptian, Levantine or Darija text
    // while presenting itself as authentic native-dialect audio.
    const permittedLocales = Array.isArray(options.allowedVoiceLocales)
      ? new Set(options.allowedVoiceLocales.map(value => locale(value).toLowerCase()).filter(Boolean))
      : null;
    const blockedVoices = new Set();
    let destroyed = false;
    let current = null;
    let recording = null;
    let phase = 'idle';
    let reason = null;
    let listener = typeof options.onChange === 'function' ? options.onChange : null;
    let removeVoicesListener = () => {};

    const voiceKey = voice => [locale(voice?.lang).toLowerCase(), voice?.voiceURI || '', voice?.name || ''].join('\u0000');

    function matchingVoice() {
      if (!hasAPI || destroyed) return null;
      let voices;
      try { voices = synthesis.getVoices(); } catch (_) { return null; }
      if (!Array.isArray(voices)) return null;
      // Generic Norwegian (no) and Bokmål (nb) are interoperable for the
      // Bokmål dictionary. Nynorsk (nn) must retain its own matching voice.
      const voiceMatches = value => {
        const spoken = primary(value);
        // Many engines label Cantonese in Hong Kong/Macao as zh-HK/zh-MO
        // rather than yue. Accept ONLY these regional Chinese labels for a
        // Cantonese phrase, never a generic Mandarin zh-CN/zh-TW voice.
        const regionalCantonese = language === 'yue' && spoken === 'zh' &&
          ['zh-hk','zh-mo'].includes(locale(value).toLowerCase());
        const matchesLanguage = spoken === language || regionalCantonese ||
          (language === 'no' && spoken === 'nb') ||
          (language === 'nb' && spoken === 'no');
        return matchesLanguage && (!permittedLocales || permittedLocales.has(locale(value).toLowerCase()));
      };
      const candidates = voices.filter(voice => voice && voiceMatches(voice.lang) && !blockedVoices.has(voiceKey(voice)));
      const score = voice => (locale(voice.lang).toLowerCase() === requestedLocale.toLowerCase() ? 4 : 0) +
        (voice.localService === true ? 2 : 0) + (voice.default === true ? 1 : 0);
      return candidates.reduce((chosen, voice) => !chosen || score(voice) > score(chosen) ? voice : chosen, null);
    }

    function state() {
      return {available: Boolean(matchingVoice()), busy: Boolean(current || recording), phase: destroyed ? 'destroyed' : phase, reason};
    }

    function notify() {
      if (destroyed || !listener) return;
      try { listener(state()); } catch (_) { /* Rendering cannot change playback confirmation. */ }
    }

    function phraseText(phrase) {
      if (typeof phrase === 'string') return phrase.trim();
      if (!phrase || typeof phrase !== 'object') return '';
      const phraseLanguage = phrase.languageCode || phrase.locale;
      if (phraseLanguage && primary(phraseLanguage) !== language) return '';
      return typeof phrase.native === 'string' ? phrase.native.trim() : '';
    }

    function validText(phrase) {
      const text = phraseText(phrase);
      return text && text.length <= 6000 ? text : '';
    }

    // A manually-reviewed, same-origin clip may replace absent native TTS.
    // A bare audioUrl is NOT evidence that the recording matches the text.
    function recordingUrl(phrase) {
      if (typeof platform?.Audio !== 'function' || !validText(phrase) ||
          phrase?.audioReviewed !== true || phrase.audioText !== phrase.native ||
          locale(phrase.audioLocale).toLowerCase() !== requestedLocale.toLowerCase()) return '';
      const prefix = 'assets/audio/' + requestedLocale + '/';
      if (typeof phrase.audioUrl !== 'string' || !phrase.audioUrl.startsWith(prefix)) return '';
      const filename = phrase.audioUrl.slice(prefix.length);
      return /^[a-z0-9][a-z0-9-]*\.(?:mp3|ogg)$/i.test(filename) ? phrase.audioUrl : '';
    }

    function finishRecording(run, result, nextPhase, nextReason, publish = true) {
      if (!run || run.settled) return;
      run.settled = true;
      if (run.timer !== null) unschedule(run.timer);
      run.audio.onplaying = null;
      run.audio.onended = null;
      run.audio.onerror = null;
      if (recording === run) {
        recording = null; phase = nextPhase; reason = nextReason;
      }
      run.resolve(result);
      if (publish) notify();
    }

    function cancelRecording(run, why = 'cancelled', publish = true) {
      if (!run || run.settled) return;
      finishRecording(run, {ok: false, reason: why}, why === 'timeout' ? 'error' : 'idle', why, false);
      try { run.audio.pause(); } catch (_) { /* Canceled locally. */ }
      if (publish) notify();
    }

    function playRecording(url) {
      if (current) cancelRun(current, 'cancelled', false);
      if (recording) cancelRecording(recording, 'cancelled', false);
      let audio;
      try { audio = new platform.Audio(url); }
      catch (_) {
        phase = 'error'; reason = 'audio-error'; notify();
        return Promise.resolve({ok: false, reason: 'audio-error'});
      }
      let resolve;
      const promise = new Promise(done => { resolve = done; });
      const run = {audio, resolve, timer: null, started: false, settled: false};
      recording = run;
      phase = 'preparing'; reason = null;
      const started = () => {
        if (destroyed || recording !== run || run.settled || run.started) return;
        run.started = true;
        if (run.timer !== null) unschedule(run.timer);
        run.timer = schedule(() => cancelRecording(run, 'timeout'), 20000);
        phase = 'speaking'; reason = null; notify();
      };
      audio.onplaying = started;
      audio.onended = () => {
        if (destroyed || recording !== run || run.settled) return;
        finishRecording(run, run.started ? {ok: true} : {ok: false, reason: 'not-started'},
          run.started ? 'idle' : 'error', run.started ? null : 'not-started');
      };
      audio.onerror = () => {
        if (destroyed || recording !== run || run.settled) return;
        finishRecording(run, {ok: false, reason: 'audio-error'}, 'error', 'audio-error');
      };
      run.timer = schedule(() => cancelRecording(run, 'timeout'), 8000);
      notify();
      if (destroyed || recording !== run || run.settled) return promise;
      try {
        const playing = audio.play();
        if (playing && typeof playing.then === 'function') {
          playing.then(started, error => {
            if (destroyed || recording !== run || run.settled) return;
            const why = error?.name === 'NotAllowedError' ? 'not-allowed' : 'audio-error';
            finishRecording(run, {ok: false, reason: why}, 'error', why);
          });
        }
      } catch (error) {
        const why = error?.name === 'NotAllowedError' ? 'not-allowed' : 'audio-error';
        finishRecording(run, {ok: false, reason: why}, 'error', why);
      }
      return promise;
    }

    function finish(run, result, nextPhase, nextReason, publish = true) {
      if (!run || run.settled) return;
      run.settled = true;
      if (run.timer !== null) unschedule(run.timer);
      run.utterance.onstart = null;
      run.utterance.onend = null;
      run.utterance.onerror = null;
      if (owners.get(synthesis) === run) owners.delete(synthesis);
      if (current === run) {
        current = null;
        phase = nextPhase;
        reason = nextReason;
      }
      run.resolve(result);
      if (publish) notify();
    }

    function cancelRun(run, why = 'cancelled', publish = true) {
      if (!run || run.settled) return;
      const ownsQueue = run.queued && owners.get(synthesis) === run;
      const nextPhase = why === 'timeout' ? 'error' : matchingVoice() ? 'idle' : 'unavailable';
      // Clear handlers before cancel(): some engines fire interrupted errors
      // synchronously. Notify only afterward so re-entrant UI cannot be canceled.
      finish(run, {ok: false, reason: why}, nextPhase, why, false);
      if (ownsQueue) {
        try { synthesis.cancel(); } catch (_) { /* The request is still canceled locally. */ }
      }
      if (publish) notify();
    }

    function voicesChanged() {
      if (destroyed) return;
      if (!current) { phase = matchingVoice() ? 'idle' : 'unavailable'; reason = matchingVoice() ? null : 'unavailable'; }
      notify();
    }

    if (hasAPI) {
      if (typeof synthesis.addEventListener === 'function' && typeof synthesis.removeEventListener === 'function') {
        synthesis.addEventListener('voiceschanged', voicesChanged);
        removeVoicesListener = () => synthesis.removeEventListener('voiceschanged', voicesChanged);
      } else {
        const previous = synthesis.onvoiceschanged;
        const combined = function (event) {
          if (typeof previous === 'function') { try { previous.call(this, event); } catch (_) {} }
          voicesChanged();
        };
        synthesis.onvoiceschanged = combined;
        removeVoicesListener = () => { if (synthesis.onvoiceschanged === combined) synthesis.onvoiceschanged = previous; };
      }
    }
    phase = matchingVoice() ? 'idle' : 'unavailable';
    reason = phase === 'unavailable' ? 'unavailable' : null;

    const controller = {
      get available() { return Boolean(matchingVoice()); },
      get busy() { return Boolean(current || recording); },
      get status() { return state(); },

      supports(phrase) {
        return Boolean(!destroyed && validText(phrase) && (recordingUrl(phrase) || matchingVoice()));
      },

      speak(phrase) {
        if (destroyed) return Promise.resolve({ok: false, reason: 'destroyed'});
        const text = validText(phrase);
        if (!text) return Promise.resolve({ok: false, reason: 'invalid-phrase'});
        const clip = recordingUrl(phrase);
        if (clip) return playRecording(clip);
        if (recording) cancelRecording(recording, 'cancelled', false);
        const voice = matchingVoice();
        if (!voice) {
          if (current) cancelRun(current, 'unavailable', false);
          phase = 'unavailable'; reason = 'unavailable'; notify();
          return Promise.resolve({ok: false, reason: 'unavailable'});
        }

        if (current) cancelRun(current, 'cancelled', false);
        owners.get(synthesis)?.cancel();
        let utterance;
        try { utterance = new Utterance(text); }
        catch (_) {
          phase = 'error'; reason = 'speech-error'; notify();
          return Promise.resolve({ok: false, reason});
        }
        // Both assignments are intentional. Setting lang without an actual
        // matching voice can otherwise make browsers use their English default.
        utterance.voice = voice;
        utterance.lang = locale(voice.lang);
        utterance.rate = 0.9;
        let resolve;
        const promise = new Promise(done => { resolve = done; });
        const run = {utterance, voice, resolve, timer: null, queued: false, started: false, settled: false};
        run.cancel = () => cancelRun(run, 'cancelled');
        current = run;
        owners.set(synthesis, run);
        phase = 'preparing'; reason = null;

        utterance.onstart = () => {
          if (destroyed || current !== run || run.settled) return;
          run.started = true;
          if (run.timer !== null) unschedule(run.timer);
          run.timer = schedule(() => cancelRun(run, 'timeout'), 20000);
          phase = 'speaking'; reason = null; notify();
        };
        utterance.onend = () => {
          if (destroyed || current !== run || run.settled) return;
          const result = run.started ? {ok: true} : {ok: false, reason: 'not-started'};
          finish(run, result, run.started ? (matchingVoice() ? 'idle' : 'unavailable') : 'error', run.started ? null : 'not-started');
        };
        utterance.onerror = event => {
          if (destroyed || current !== run || run.settled) return;
          const error = typeof event?.error === 'string' ? event.error : 'speech-error';
          if (['language-unavailable', 'voice-unavailable', 'synthesis-unavailable'].includes(error)) {
            blockedVoices.add(voiceKey(voice));
            finish(run, {ok: false, reason: 'unavailable'}, matchingVoice() ? 'error' : 'unavailable', 'unavailable');
          } else {
            const failure = ['canceled', 'interrupted'].includes(error) ? 'cancelled' : error;
            finish(run, {ok: false, reason: failure}, failure === 'cancelled' ? 'idle' : 'error', failure);
          }
        };
        run.timer = schedule(() => cancelRun(run, 'timeout'), 8000);
        notify();
        // A UI listener may close the panel during preparing; never start a
        // request that was canceled or destroyed by that lifecycle change.
        if (destroyed || current !== run || run.settled) return promise;
        try { run.queued = true; synthesis.speak(utterance); }
        catch (error) {
          const failure = error?.name === 'NotAllowedError' ? 'not-allowed' : 'speech-error';
          finish(run, {ok: false, reason: failure}, 'error', failure);
        }
        return promise;
      },

      stop() {
        if (destroyed) return;
        if (current) cancelRun(current);
        if (recording) cancelRecording(recording);
      },

      destroy() {
        if (destroyed) return;
        destroyed = true;
        removeVoicesListener();
        listener = null;
        if (current) cancelRun(current, 'cancelled', false);
        if (recording) cancelRecording(recording, 'cancelled', false);
        phase = 'destroyed'; reason = 'destroyed';
      }
    };
    return Object.freeze(controller);
  }

  return Object.freeze({create});
});
