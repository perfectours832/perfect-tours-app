'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const DestinationSpeech = require('../destination-speech');

const english = {name: 'Synthetic English', lang: 'en-US', default: true, localService: true, voiceURI: 'test-en'};
const georgian = {name: 'Synthetic Georgian', lang: 'ka-GE', localService: true, voiceURI: 'test-ka'};
const phrase = {native: 'გამარჯობა', audioUrl: null};

// Device API fakes only. Nothing is pronounced, downloaded or sent to a service.
function device(initialVoices = [], {legacyEvents = false, speakError = null} = {}) {
  let voices = initialVoices;
  let nextTimer = 0;
  const timers = new Map();
  const listeners = new Set();
  const sent = [];
  let cancelCount = 0;
  const synthesis = {
    getVoices: () => voices,
    speak(utterance) {
      if (speakError) throw speakError;
      sent.push(utterance);
    },
    cancel() { cancelCount += 1; }
  };
  if (!legacyEvents) {
    synthesis.addEventListener = (type, listener) => { assert.equal(type, 'voiceschanged'); listeners.add(listener); };
    synthesis.removeEventListener = (type, listener) => { assert.equal(type, 'voiceschanged'); listeners.delete(listener); };
  }
  const platform = {
    speechSynthesis: synthesis,
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    setTimeout(callback, delay) { const id = ++nextTimer; timers.set(id, {callback, delay}); return id; },
    clearTimeout(id) { timers.delete(id); }
  };
  return {
    platform, sent, listeners, timers,
    get cancelCount() { return cancelCount; },
    setVoices(value) {
      voices = value;
      for (const listener of [...listeners]) listener({type: 'voiceschanged'});
      synthesis.onvoiceschanged?.({type: 'voiceschanged'});
    },
    expire(delay) {
      const timer = [...timers.entries()].find(([, value]) => value.delay === delay);
      assert.ok(timer, `Synthetic timer exists for ${delay} ms`);
      timers.delete(timer[0]);
      timer[1].callback();
    }
  };
}

function controller(t, runtime, options = {}) {
  const speech = DestinationSpeech.create({languageCode: 'ka', locale: 'ka-GE', ...options}, runtime.platform);
  t.after(() => speech.destroy());
  return speech;
}

test('missing device speech and an unimplemented recording URL cannot pretend to support pronunciation', async () => {
  const speech = DestinationSpeech.create({languageCode: 'ka', locale: 'ka-GE'}, {});
  assert.equal(speech.available, false);
  assert.equal(speech.supports({...phrase, audioUrl: 'https://audio.example.test/hello.mp3'}), false);
  assert.deepEqual(await speech.speak(phrase), {ok: false, reason: 'unavailable'});
  speech.destroy();
  assert.deepEqual(await speech.speak(phrase), {ok: false, reason: 'destroyed'});
});

test('an English default is never used when the requested Georgian voice is absent', async t => {
  const runtime = device([english]);
  const speech = controller(t, runtime);
  assert.equal(speech.available, false);
  assert.equal(speech.supports(phrase), false);
  assert.deepEqual(await speech.speak(phrase), {ok: false, reason: 'unavailable'});
  assert.equal(runtime.sent.length, 0);
  assert.equal(runtime.cancelCount, 0);
});

test('a matching device voice is assigned explicitly and playback confirms only after start and end', async t => {
  const runtime = device([english, {...georgian, lang: 'ka', voiceURI: 'test-ka-general'}, georgian]);
  const changes = [];
  const speech = controller(t, runtime, {onChange: state => changes.push(state)});
  assert.equal(speech.available, true);
  assert.equal(speech.supports({...phrase, languageCode: 'en'}), false);
  const playing = speech.speak(phrase);
  let completed = false;
  playing.then(() => { completed = true; });
  await Promise.resolve();
  assert.equal(completed, false);
  assert.equal(speech.busy, true);
  assert.equal(speech.status.phase, 'preparing');
  const utterance = runtime.sent[0];
  assert.equal(utterance.voice, georgian);
  assert.equal(utterance.lang, 'ka-GE');
  assert.equal(utterance.text, phrase.native);
  utterance.onstart();
  await Promise.resolve();
  assert.equal(completed, false, 'Starting audio is not confirmation that playback completed');
  assert.equal(speech.status.phase, 'speaking');
  utterance.onend();
  assert.deepEqual(await playing, {ok: true});
  assert.equal(speech.busy, false);
  assert.equal(runtime.timers.size, 0);
  assert.deepEqual(changes.map(state => state.phase), ['preparing', 'speaking', 'idle']);
});

test('late voiceschanged makes the supported speaker available without starting speech', t => {
  const runtime = device([english]);
  const changes = [];
  const speech = controller(t, runtime, {onChange: state => changes.push(state)});
  assert.equal(speech.supports(phrase), false);
  runtime.setVoices([english, georgian]);
  assert.equal(speech.available, true);
  assert.equal(speech.supports(phrase), true);
  assert.equal(changes.at(-1).available, true);
  assert.equal(runtime.sent.length, 0, 'Discovering a voice never auto-plays');
});

test('a new request cancels the old phrase and stale callbacks cannot finish the new one', async t => {
  const runtime = device([georgian]);
  const speech = controller(t, runtime);
  const first = speech.speak(phrase);
  const staleEnd = runtime.sent[0].onend;
  runtime.sent[0].onstart();
  const second = speech.speak({native: 'მადლობა'});
  assert.deepEqual(await first, {ok: false, reason: 'cancelled'});
  assert.equal(runtime.cancelCount, 1);
  assert.equal(runtime.sent.length, 2);
  staleEnd();
  assert.equal(speech.busy, true);
  runtime.sent[1].onstart();
  runtime.sent[1].onend();
  assert.deepEqual(await second, {ok: true});
  const third = speech.speak(phrase);
  speech.stop();
  assert.deepEqual(await third, {ok: false, reason: 'cancelled'});
  assert.equal(speech.busy, false);
  assert.equal(runtime.timers.size, 0);
});

test('a device language-unavailable error removes that voice and never falls back to English', async t => {
  const runtime = device([english, georgian]);
  const speech = controller(t, runtime);
  const playing = speech.speak(phrase);
  runtime.sent[0].onerror({error: 'language-unavailable'});
  assert.deepEqual(await playing, {ok: false, reason: 'unavailable'});
  assert.equal(speech.available, false);
  assert.equal(speech.supports(phrase), false);
  assert.deepEqual(await speech.speak(phrase), {ok: false, reason: 'unavailable'});
  assert.equal(runtime.sent.length, 1);
  assert.equal(speech.status.phase, 'unavailable');
});

test('destroy cancels pending speech, removes voice listeners and ignores retained late callbacks', async () => {
  const runtime = device([georgian]);
  const changes = [];
  const speech = DestinationSpeech.create({languageCode: 'ka', locale: 'ka-GE', onChange: state => changes.push(state)}, runtime.platform);
  const playing = speech.speak(phrase);
  const lateStart = runtime.sent[0].onstart;
  const lateEnd = runtime.sent[0].onend;
  const lateVoices = [...runtime.listeners][0];
  const before = changes.length;
  speech.destroy();
  assert.deepEqual(await playing, {ok: false, reason: 'cancelled'});
  assert.equal(runtime.cancelCount, 1);
  assert.equal(runtime.listeners.size, 0);
  assert.equal(runtime.timers.size, 0);
  lateStart(); lateEnd(); lateVoices();
  assert.equal(changes.length, before);
  assert.equal(speech.available, false);
  assert.equal(speech.busy, false);
  speech.destroy();
  assert.equal(runtime.cancelCount, 1);
});

test('an end event without a start event and a start timeout never report successful pronunciation', async t => {
  const runtime = device([georgian]);
  const speech = controller(t, runtime);
  const notStarted = speech.speak(phrase);
  runtime.sent[0].onend();
  assert.deepEqual(await notStarted, {ok: false, reason: 'not-started'});
  const stuck = speech.speak(phrase);
  runtime.expire(8000);
  assert.deepEqual(await stuck, {ok: false, reason: 'timeout'});
  assert.equal(speech.status.phase, 'error');
  assert.equal(speech.busy, false);
});

test('a renderer exception cannot break speech and a platform exception resolves a friendly failure', async t => {
  const runtime = device([georgian]);
  const speech = controller(t, runtime, {onChange: () => { throw new Error('Synthetic display failure'); }});
  const playing = speech.speak(phrase);
  runtime.sent[0].onstart(); runtime.sent[0].onend();
  assert.deepEqual(await playing, {ok: true});
  const failure = device([georgian], {speakError: Object.assign(new Error('Synthetic user-gesture denial'), {name: 'NotAllowedError'})});
  const denied = controller(t, failure);
  assert.deepEqual(await denied.speak(phrase), {ok: false, reason: 'not-allowed'});
  assert.equal(denied.busy, false);
  assert.equal(failure.timers.size, 0);
});

test('legacy voice event properties preserve other listeners and cannot mutate a destroyed controller', () => {
  const runtime = device([], {legacyEvents: true});
  let previousCalls = 0;
  const previous = () => { previousCalls += 1; };
  runtime.platform.speechSynthesis.onvoiceschanged = previous;
  const speech = DestinationSpeech.create({languageCode: 'ka', locale: 'ka-GE'}, runtime.platform);
  runtime.setVoices([georgian]);
  assert.equal(previousCalls, 1);
  assert.equal(speech.available, true);
  speech.destroy();
  assert.equal(runtime.platform.speechSynthesis.onvoiceschanged, previous);
  runtime.setVoices([georgian]);
  assert.equal(previousCalls, 2);
  assert.equal(speech.available, false);
});

test('generic Norwegian uses an installed Bokmål voice instead of pretending audio is unavailable', async t => {
  const bokmal = {name: 'Synthetic Norwegian Bokmål', lang: 'nb-NO', localService: true, voiceURI: 'test-nb'};
  const runtime = device([english, bokmal]);
  const speech = controller(t, runtime, {languageCode: 'no', locale: 'no-NO'});
  const phrase = {native: 'Hvor mye koster det?', languageCode: 'no'};
  assert.equal(speech.available, true);
  assert.equal(speech.supports(phrase), true);
  const playing = speech.speak(phrase);
  assert.equal(runtime.sent.length, 1);
  assert.equal(runtime.sent[0].voice, bokmal);
  assert.equal(runtime.sent[0].lang, 'nb-NO');
  runtime.sent[0].onstart();
  runtime.sent[0].onend();
  assert.deepEqual(await playing, {ok: true});
});

test('Nynorsk never substitutes Bokmål or English speech and only offers its own voice', async t => {
  const bokmal = {name: 'Synthetic Norwegian Bokmål', lang: 'nb-NO', localService: true, voiceURI: 'test-nb'};
  const nynorsk = {name: 'Synthetic Norwegian Nynorsk', lang: 'nn-NO', localService: true, voiceURI: 'test-nn'};
  const runtime = device([english, bokmal]);
  const speech = controller(t, runtime, {languageCode: 'nn', locale: 'nn-NO'});
  const phrase = {native: 'Kor mykje kostar det?', languageCode: 'nn'};
  assert.equal(speech.available, false);
  assert.equal(speech.supports(phrase), false);
  assert.deepEqual(await speech.speak(phrase), {ok: false, reason: 'unavailable'});
  assert.equal(runtime.sent.length, 0);
  runtime.setVoices([english, bokmal, nynorsk]);
  assert.equal(speech.available, true);
  const speaking = speech.speak(phrase);
  assert.equal(runtime.sent[0].voice, nynorsk);
  assert.equal(runtime.sent[0].lang, 'nn-NO');
  runtime.sent[0].onstart();
  runtime.sent[0].onend();
  assert.deepEqual(await speaking, {ok: true});
});

function withRecordedAudio(runtime) {
  const clips = [];
  runtime.platform.Audio = class {
    constructor(url) { this.url = url; this.paused = false; clips.push(this); }
    play() { return Promise.resolve(); }
    pause() { this.paused = true; }
  };
  return clips;
}

function reviewedGeorgian(overrides = {}) {
  return {
    native: 'გამარჯობა', languageCode: 'ka', audioUrl: 'assets/audio/ka-GE/hello.mp3',
    audioLocale: 'ka-GE', audioText: 'გამარჯობა', audioReviewed: true, ...overrides
  };
}

test('reviewed same-origin phrase clip plays without a matching device voice and settles only on end', async t => {
  const runtime = device([english]);
  const clips = withRecordedAudio(runtime);
  const statuses = [];
  const speech = controller(t, runtime, {onChange: state => statuses.push(state)});
  assert.equal(speech.available, false, 'There is still no installed Georgian voice');
  assert.equal(speech.supports(reviewedGeorgian()), true);
  const task = speech.speak(reviewedGeorgian());
  assert.equal(clips.length, 1);
  assert.equal(clips[0].url, 'assets/audio/ka-GE/hello.mp3');
  assert.equal(speech.busy, true);
  assert.equal(speech.status.phase, 'preparing');
  assert.equal(runtime.sent.length, 0, 'An English default is never triggered');
  clips[0].onplaying();
  assert.equal(speech.status.phase, 'speaking');
  clips[0].onended();
  assert.deepEqual(await task, {ok: true});
  assert.equal(speech.busy, false);
  assert.equal(runtime.timers.size, 0);
  assert.deepEqual(statuses.map(s => s.phase), ['preparing', 'speaking', 'idle']);
});

test('unreviewed, mismatched, unsafe and remote recording URLs never enable the speaker', async t => {
  const runtime = device([english]);
  const clips = withRecordedAudio(runtime);
  const speech = controller(t, runtime);
  for (const mutation of [
    {audioReviewed: false}, {audioText: 'მადლობა'}, {audioLocale: 'en-US'},
    {audioUrl: 'https://wevolabs.com/hello.mp3'}, {audioUrl: '//example.test/hello.mp3'},
    {audioUrl: 'assets/audio/ka-GE/../bad.mp3'},
    {audioUrl: 'assets/audio/ka-GE/hello.mp3?file=bad'},
    {audioUrl: 'assets/audio/en-US/hello.mp3'}
  ]) {
    const phrase = reviewedGeorgian(mutation);
    assert.equal(speech.supports(phrase), false, JSON.stringify(mutation));
    assert.deepEqual(await speech.speak(phrase), {ok: false, reason: 'unavailable'});
  }
  assert.equal(clips.length, 0);
});

test('stop, replacement and destroy cancel a recorded clip without interrupting unrelated device speech', async t => {
  const runtime = device([english]);
  const clips = withRecordedAudio(runtime);
  const speech = controller(t, runtime);
  const first = speech.speak(reviewedGeorgian());
  const stale = clips[0].onended;
  const second = speech.speak(reviewedGeorgian({native: 'მადლობა', audioText: 'მადლობა', audioUrl: 'assets/audio/ka-GE/thank-you.mp3'}));
  assert.deepEqual(await first, {ok: false, reason: 'cancelled'});
  assert.equal(clips[0].paused, true);
  stale();
  assert.equal(speech.busy, true);
  speech.stop();
  assert.deepEqual(await second, {ok: false, reason: 'cancelled'});
  assert.equal(clips[1].paused, true);
  const last = speech.speak(reviewedGeorgian());
  speech.destroy();
  assert.deepEqual(await last, {ok: false, reason: 'cancelled'});
  assert.equal(clips[2].paused, true);
  assert.equal(runtime.cancelCount, 0);
  assert.equal(runtime.timers.size, 0);
});

test('recording failures and absent playback API are not misreported as success', async t => {
  const missing = device([english]);
  const unsupported = controller(t, missing);
  assert.equal(unsupported.supports(reviewedGeorgian()), false);
  const runtime = device([english]);
  const clips = withRecordedAudio(runtime);
  const speech = controller(t, runtime);
  const loadFailure = speech.speak(reviewedGeorgian());
  clips[0].onerror();
  assert.deepEqual(await loadFailure, {ok: false, reason: 'audio-error'});
  const stalled = speech.speak(reviewedGeorgian());
  runtime.expire(8000);
  assert.deepEqual(await stalled, {ok: false, reason: 'timeout'});
  assert.equal(speech.busy, false);
  const deniedRuntime = device([english]);
  withRecordedAudio(deniedRuntime);
  deniedRuntime.platform.Audio.prototype.play = () => Promise.reject(Object.assign(new Error('denied'), {name: 'NotAllowedError'}));
  const denied = controller(t, deniedRuntime);
  assert.deepEqual(await denied.speak(reviewedGeorgian()), {ok: false, reason: 'not-allowed'});
  assert.equal(deniedRuntime.timers.size, 0);
});
