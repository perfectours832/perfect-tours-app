/* Download controls for public phrase recordings; never store a customer trip. */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DestinationAudioControls = api;
})(typeof globalThis === 'object' ? globalThis : this, function (root) {
  'use strict';

  const noop = () => ({update() {}, destroy() {}});
  function mount(host, initial) {
    const parent = host?.querySelector?.('.dg-dictionary .dg-disclosure-body');
    const doc = host?.ownerDocument;
    const packs = root.DestinationAudioPacks;
    if (!parent?.insertBefore || !doc?.createElement || !packs) return noop();
    let options = initial, epoch = 0, destroyed = false, busy = false, abort = null;
    const panel = doc.createElement('section');
    panel.className = 'dg-audio-pack';
    panel.hidden = true;
    panel.setAttribute('data-dg-audio-pack', '');
    const description = doc.createElement('p');
    const status = doc.createElement('p');
    status.className = 'dg-audio-pack-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    const actions = doc.createElement('div');
    actions.className = 'dg-audio-pack-actions';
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
    panel.append(description, status, actions, credits);
    parent.insertBefore(panel, parent.querySelector('.dg-phrases'));

    const en = () => options.uiLanguage === 'en';
    function labels() {
      download.textContent = en() ? 'Download dictionary & audio' : 'הורדת מילון ושמע לאופליין';
      open.textContent = en() ? 'Open offline dictionary' : 'פתיחת מילון האופליין';
      remove.textContent = en() ? 'Remove download' : 'מחיקת ההורדה';
      creditTitle.textContent = en() ? 'Recording credits & licences' : 'מקורות ורישיונות ההקלטות';
    }
    function sourceCredits() {
      creditList.replaceChildren();
      const entries = root.DestinationRecordings?.listForPhrases(options.phrases, options) || [];
      for (const entry of entries) {
        const row = doc.createElement('li');
        row.append(doc.createTextNode(`${entry.native} · ${entry.attribution || ''} `));
        for (const [label, url] of [[en() ? 'Source' : 'מקור', entry.sourceUrl],
          [entry.license || 'Licence', entry.licenseUrl], [en() ? 'Audio file' : 'קובץ שמע', entry.url]]) {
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
      description.textContent = en()
        ? `${value.available} of ${value.total} phrases have recordings. Other audio depends on this device's voices.`
        : `ל־${value.available} מתוך ${value.total} ביטויים יש הקלטה. השמעת היתר תלויה בקולות המכשיר.`;
      download.hidden = Boolean(value.ready) || !value.supported;
      download.disabled = busy;
      remove.hidden = !value.installed;
      remove.disabled = busy;
      open.hidden = !value.ready;
      status.textContent = message || (value.ready
        ? en() ? 'Saved. Open the offline dictionary before travelling.' : 'נשמר. אפשר לפתוח את מילון האופליין גם ללא אינטרנט.'
        : !value.supported
          ? en() ? 'Offline downloads are not supported in this browser.' : 'הורדה לאופליין אינה נתמכת בדפדפן הזה.'
          : en() ? 'Only the dictionary and available recordings are downloaded.' : 'ההורדה כוללת את המילון ואת ההקלטות הזמינות בלבד.');
    }
    async function refresh(message) {
      const run = epoch;
      try {
        const value = await packs.status(options);
        if (!destroyed && run === epoch) paint(value, message);
      } catch (_) {
        if (!destroyed && run === epoch) {
          panel.hidden = false;
          download.disabled = busy;
          status.textContent = en() ? 'The download could not be checked. Please try again.' : 'לא הצלחנו לבדוק את ההורדה. נסו שוב.';
        }
      }
    }
    async function perform(kind) {
      if (busy || destroyed) return;
      const run = epoch;
      busy = true;
      download.disabled = remove.disabled = true;
      abort = new root.AbortController();
      status.textContent = en() ? 'Preparing download…' : 'מכין הורדה…';
      let message;
      try {
        if (kind === 'remove') await packs.remove(options);
        else await packs.download(options, {signal: abort.signal, onProgress(value) {
          if (!destroyed && run === epoch) status.textContent = en() ? 'Downloading dictionary & audio…' : 'מוריד מילון ושמע…';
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
    download.addEventListener('click', onDownload);
    remove.addEventListener('click', onRemove);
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
      panel.remove();
    }};
  }
  return Object.freeze({mount});
});
