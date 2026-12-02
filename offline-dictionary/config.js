/* Public dictionary assets only. No customer HTML, tokens, documents or API data. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DestinationAudioConfig = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  return Object.freeze({
    version: '2026-12-02.1',
    shellCache: 'perfect-tours-phrase-shell-v1',
    audioCache: 'perfect-tours-phrase-audio-v1',
    packsCache: 'perfect-tours-phrase-packs-v1',
    scope: '/offline-dictionary/',
    worker: '/offline-dictionary/sw.js',
    shell: Object.freeze([
      '/offline-dictionary/index.html', '/offline-dictionary/config.js',
      '/offline-dictionary/app.js', '/offline-dictionary/style.css',
      '/destination-guides-data.js', '/destination-content-engine.js',
      '/destination-country-reference.js', '/destination-catalog.js',
      '/destination-hebrew-pronunciation.js', '/destination-phrase-library.js',
      '/destination-recordings-generated.js', '/destination-recordings.js', '/destination-speech.js',
      '/destination-recorded-speech.js', '/destination-audio-packs.js'
    ])
  });
});
