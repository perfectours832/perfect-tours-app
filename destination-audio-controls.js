/* Silent, automatic storage of PUBLIC phrasebooks and recordings only.
 * No download controls, offline status box, or customer data is mounted into
 * the destination UI. Recording attributions remain available in the dedicated
 * offline dictionary's sources/licences section.
 */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DestinationAudioControls = api;
})(typeof globalThis === 'object' ? globalThis : this, function (root) {
  'use strict';
  const noop = () => ({update() {}, destroy() {}});
  const keyFor = options => `${options.countryCode}:${options.languageCode}`;
  const validKey = key => /^[A-Z]{2}:[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(key);

  function rememberSelection(options) {
    const key = keyFor(options);
    if (!validKey(key)) return;
    try {
      root.localStorage?.setItem('perfect-tours-offline-selection', key);
      root.localStorage?.setItem('perfect-tours-offline-ui-language', options.uiLanguage === 'en' ? 'en' : 'he');
    } catch (_) { /* A storage preference is optional. */ }
  }

  function mount(host, initial) {
    const packs = root.DestinationAudioPacks;
    const doc = host?.ownerDocument;
    if (!host || !doc || !packs?.status || !packs?.download) return noop();
    let options = initial, epoch = 0, destroyed = false;
    const attempted = new Set(), complete = new Set();

    async function saveCurrent() {
      const selected = options, current = epoch;
      if (destroyed || !selected || root.navigator?.onLine === false) return;
      const key = keyFor(selected);
      if (!validKey(key)) return;
      if (complete.has(key)) {
        rememberSelection(selected);
        return;
      }
      if (attempted.has(key)) return;
      attempted.add(key);
      try {
        const state = await packs.status(selected);
        if (destroyed) return;
        if (state.ready) {
          complete.add(key);
        } else if (state.supported && state.available > 0) {
          // The downloader verifies each recording and deduplicates concurrent
          // requests. Never cancel a background download during a language toggle.
          const downloaded = await packs.download(selected);
          if (downloaded.ready) complete.add(key);
        }
        if (complete.has(key) && !destroyed && keyFor(options) === key) {
          rememberSelection(options);
        }
      } catch (_) {
        // Silent failure; the next network reconnect or fresh page visit
        // retries. Never claim that incomplete downloads are available.
      }
      // A pending request may have completed after another language was selected.
      if (!destroyed && current !== epoch && keyFor(options) !== key) {
        void saveCurrent();
      }
    }

    const onOnline = () => {
      attempted.clear();
      void saveCurrent();
    };
    const onVisible = () => {
      if (!doc.hidden) void saveCurrent();
    };
    doc.addEventListener?.('visibilitychange', onVisible);
    root.addEventListener?.('online', onOnline);
    root.addEventListener?.('focus', onVisible);

    function update(next) {
      if (destroyed) return;
      ++epoch;
      options = next;
      void saveCurrent();
    }
    update(initial);
    return {update, destroy() {
      destroyed = true;
      ++epoch;
      doc.removeEventListener?.('visibilitychange', onVisible);
      root.removeEventListener?.('online', onOnline);
      root.removeEventListener?.('focus', onVisible);
    }};
  }
  return Object.freeze({mount});
});
