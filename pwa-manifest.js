/* Shared install metadata. Never reads customer data or browser storage. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PerfectToursManifest = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  function validTrip(value) {
    if (typeof value !== 'string' || !value.length || value.length > 256 ||
        /[\s\u0000-\u001f\u007f-\u009f]/u.test(value)) return false;
    try { encodeURIComponent(value); return true; }
    catch (_) { return false; }
  }

  function build({trip, language = 'he'} = {}) {
    const lang = language === 'en' ? 'en' : 'he';
    // A trip link is already a bearer link. It remains in install metadata so
    // launching the icon opens that same trip, without a last-visited-trip key
    // in localStorage or an additional copy of customer data on the device.
    const entry = validTrip(trip) ? `/?trip=${encodeURIComponent(trip)}` : '/';
    return {
      id: entry,
      name: 'Perfect Tours',
      short_name: 'Perfect Tours',
      description: lang === 'en' ? 'Your personal holiday with Perfect Tours.' : 'החופשה האישית שלכם עם Perfect Tours.',
      lang,
      dir: lang === 'en' ? 'ltr' : 'rtl',
      start_url: validTrip(trip) ? `${entry}#home` : '/',
      scope: '/',
      display: 'standalone',
      background_color: '#f6f3ec',
      theme_color: '#102d42',
      categories: ['travel'],
      icons: [
        {src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any'},
        {src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any'}
      ]
    };
  }

  return Object.freeze({build, validTrip});
});
