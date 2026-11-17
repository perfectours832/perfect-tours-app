/* Download controls for public phrase recordings; never store a customer trip. */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DestinationAudioControls = api;
})(typeof globalThis === 'object' ? globalThis : this, function (root) {
  'use strict';

  const noop = () => ({update() {}, destroy() {}});
  const preferenceKey = 'perfect-tours-public-audio-paused-v1';
  const paused = new Set();
  try {
    const saved = JSON.parse(root.localStorage?.getItem(preferenceKey) || '[]');
    if (Array.isArray(saved)) for (const key of saved) if (/^[A-Z]{2}:[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(key)) paused.add(key);
  } catch (_) { /* The in-memory preference still works without local storage. */ }
  const packKey = options => `${options.countryCode}:${options.languageCode}`;
  function setPaused(key, value) {
    if (value) paused.add(key); else paused.delete(key);
    try { root.localStorage?.setItem(preferenceKey, JSON.stringify([...paused])); } catch (_) {}
  }
  function rememberSelection(options) {
    const key = packKey(options);
    if (!/^[A-Z]{2}:[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(key)) return;
    try {
      root.localStorage?.setItem('perfect-tours-offline-selection', key);
      root.localStorage?.setItem('perfect-tours-offline-ui-language', options.uiLanguage === 'en' ? 'en' : 'he');
    } catch (_) { /* Saving public preferences is optional. */ }
  }
  function voiceName(locale, language) {
    try { return new root.Intl.DisplayNames([language], {type: 'language'}).of(locale); }
    catch (_) { return ''; }
  }
  function mount(host, initial) {
    const parent = host?.querySelector?.('.dg-dictionary .dg-disclosure-body');
    const doc = host?.ownerDocument;
    const packs = root.DestinationAudioPacks;
    if (!parent?.insertBefore || !doc?.createElement || !packs) return noop();
    let options = initial, epoch = 0, destroyed = false, busy = false, abort = null;
    const attempted = new Set();
    const panel = doc.createElement('section');
    panel.className = 'dg-audio-pack';
    panel.hidden = true;
    panel.setAttribute('data-dg-audio-pack', '');
    const description = doc.createElement('p');
    const voiceVariant = doc.createElement('p');
    voiceVariant.className = 'dg-audio-pack-voice';
    const status = doc.createElement('p');
    status.className = 'dg-audio-pack-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    const manage = doc.createElement('details');
    manage.className = 'dg-audio-pack-manage';
    const manageTitle = doc.createElement('summary');
    const actions = doc.createElement('div');
    actions.className = 'dg-audio-pack-actions';
    manage.append(manageTitle, actions);
    const download = doc.createElement('button');
    download.type = 'button';
    download.setAttribute('data-dg-audio-download', '');
    const open = doc.createElement('a');
    open.href = '/offline-dictionary/';
    open.target = '_blank';
    open.rel = 'noopener noreferrer';
    open.referrerPolicy = 'no-referrer';
    open.hidden = true;
    open.setAttribute('data-dg-audio-open', '');
    const remove = doc.createElement('button');
    remove.type = 'button';
    remove.className = 'dg-audio-pack-remove';
    remove.hidden = true;
    remove.setAttribute('data-dg-audio-remove', '');
    const credits = doc.createElement('details');
    credits.className = 'dg-audio-credits';
    const creditTitle = doc.createElement('summary');
    const creditList = doc.createElement('ul');
    credits.append(creditTitle, creditList);
    actions.append(download, open, remove);
    panel.append(status, description, voiceVariant, manage, credits);
    parent.insertBefore(panel, parent.querySelector('.dg-phrases'));

    const en = () => options.uiLanguage === 'en';
    function labels() {
      manageTitle.textContent = en() ? 'Offline storage settings' : 'ניהול אחסון אופליין';
      download.textContent = en() ? 'Retry offline download' : 'הורדה חוזרת לאופליין';
      open.textContent = en() ? 'Open offline dictionary' : 'פתיחת מילון האופליין';
      remove.textContent = en() ? 'Remove download' : 'מחיקת ההורדה';
      creditTitle.textContent = en() ? 'Recording credits & licences' : 'מקורות ורישיונות ההקלטות';
    }
    function sourceCredits() {
      creditList.replaceChildren();
      const entries = root.DestinationRecordings?.listForPhrases(options.phrases, options) || [];
      const otherVoices = [...new Set(entries.filter(entry => entry.locale?.toLowerCase() !== options.locale?.toLowerCase()).map(entry => voiceName(entry.locale, en() ? 'en' : 'he')).filter(Boolean))];
      voiceVariant.hidden = !otherVoices.length;
      voiceVariant.textContent = otherVoices.length ? (en() ? 'Recording voice: ' : 'קול ההקלטות: ') + otherVoices.join(' · ') : '';
      for (const entry of entries) {
        const row = doc.createElement('li');
        row.append(doc.createTextNode(`${entry.native} · ${entry.attribution || ''} `));
        for (const [label, url] of [[en() ? 'Source' : 'מקור', entry.sourceUrl],
          [entry.generated ? (en() ? 'Model licence' : 'רישיון המודל') : entry.license || 'Licence', entry.licenseUrl], [en() ? 'Audio file' : 'קובץ שמע', entry.url]]) {
          if (typeof url !== 'string' || !/^(?:https:\/\/|\/assets\/audio\/)/.test(url)) continue;
          const link = doc.createElement('a');
          link.textContent = label;
          link.href = url;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.referrerPolicy = 'no-referrer';
          row.append(link, doc.createTextNode(' · '));
        }
        creditList.append(row);
      }
      credits.hidden = !entries.length;
    }
    function paint(value, message) {
      panel.hidden = !value.available;
      panel.dataset.offlineReady = value.ready ? 'true' : 'false';
      description.hidden = Boolean(value.ready);
      description.textContent = value.available === value.total
        ? en() ? `${value.total} of ${value.total} phrases have recordings.` : `לכל ${value.total} הביטויים יש הקלטה.`
        : en() ? `${value.available} of ${value.total} phrases have recordings. Other audio depends on this device's voices.`
          : `ל־${value.available} מתוך ${value.total} ביטויים יש הקלטה. השמעת היתר תלויה בקולות המכשיר.`;
      download.hidden = Boolean(value.ready) || !value.supported;
      download.disabled = busy;
      remove.hidden = !value.installed;
      remove.disabled = busy;
      open.hidden = !value.ready;
      if (value.ready) rememberSelection(options);
      if (busy && !message) return;
      status.textContent = message || (value.ready
        ? en() ? '✓ Available offline automatically' : '✓ זמין גם ללא אינטרנט — נשמר אוטומטית'
        : !value.supported
          ? en() ? 'Offline downloads are not supported in this browser.' : 'הורדה לאופליין אינה נתמכת בדפדפן הזה.'
          : paused.has(packKey(options))
            ? en() ? 'Automatic saving is paused for this dictionary.' : 'שמירה אוטומטית הופסקה למילון הזה.'
            : en() ? 'The dictionary and available recordings are saved automatically while online.' : 'המילון והשמע הזמין נשמרים אוטומטית כשיש אינטרנט.');
    }
    async function refresh(message) {
      const run = epoch;
      try {
        const value = await packs.status(options);
        if (!destroyed && run === epoch) {
          paint(value, message);
          const key = packKey(options);
          if (!message && !busy && value.supported && value.available && !value.ready &&
              root.navigator?.onLine !== false && !paused.has(key) && !attempted.has(key)) {
            attempted.add(key);
            void perform('download', true);
          }
        }
      } catch (_) {
        if (!destroyed && run === epoch) {
          panel.hidden = false;
          download.disabled = busy;
          status.textContent = en() ? 'The download could not be checked. Please try again.' : 'לא הצלחנו לבדוק את ההורדה. נסו שוב.';
        }
      }
    }
    async function perform(kind, automatic = false) {
      if (busy || destroyed) return;
      const run = epoch;
      const selected = options;
      const selectedKey = packKey(selected);
      busy = true;
      download.disabled = remove.disabled = true;
      // Automatic public downloads belong to the selected pack, not this DOM
      // instance. Keep them alive when a language toggle rebuilds the guide.
      abort = automatic ? null : new root.AbortController();
      const signal = abort?.signal;
      if (kind === 'download') {
        attempted.add(selectedKey);
        if (!automatic) setPaused(selectedKey, false);
      }
      status.textContent = en() ? 'Saving for offline use in the background…' : 'שומר מילון ושמע ברקע…';
      let message;
      try {
        if (kind === 'remove') {
          await packs.remove(selected);
          setPaused(selectedKey, true);
        } else await packs.download(selected, {signal, onProgress() {
          if (!destroyed && run === epoch) status.textContent = en() ? 'Saving public audio in the background…' : 'שומר הקלטות ברקע…';
        }});
      } catch (_) {
        message = kind === 'remove'
          ? en() ? 'The download could not be removed. Please try again.' : 'מחיקת ההורדה נכשלה. נסו שוב.'
          : en() ? 'Download incomplete. Check your connection and free storage, then retry.'
            : 'ההורדה לא הושלמה. בדקו חיבור ושטח פנוי ונסו שוב.';
      } finally {
        if (!destroyed && run === epoch) {
          busy = false;
          abort = null;
          await refresh(message);
        }
      }
    }
    const onDownload = () => { void perform('download'); };
    const onRemove = () => { void perform('remove'); };
    const onOpen = () => rememberSelection(options);
    download.addEventListener('click', onDownload);
    remove.addEventListener('click', onRemove);
    open.addEventListener('click', onOpen);
    const onVisible = () => { if (!destroyed && !busy && !doc.hidden) void refresh(); };
    const onOnline = () => { attempted.delete(packKey(options)); onVisible(); };
    doc.addEventListener('visibilitychange', onVisible);
    root.addEventListener?.('focus', onVisible);
    root.addEventListener?.('online', onOnline);
    function update(next) {
      if (destroyed) return;
      ++epoch;
      abort?.abort();
      abort = null;
      busy = false;
      options = next;
      panel.hidden = true;
      labels();
      sourceCredits();
      void refresh();
    }
    update(initial);
    return {update, destroy() {
      destroyed = true;
      ++epoch;
      abort?.abort();
      download.removeEventListener('click', onDownload);
      remove.removeEventListener('click', onRemove);
      open.removeEventListener('click', onOpen);
      doc.removeEventListener('visibilitychange', onVisible);
      root.removeEventListener?.('focus', onVisible);
      root.removeEventListener?.('online', onOnline);
      panel.remove();
    }};
  }
  return Object.freeze({mount});
});
