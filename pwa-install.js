/* Install the existing personal trip as a web app. Installation never stores trip content. */
(() => {
  'use strict';

  const root = window;
  const state = {
    host: null, elements: null, token: '', language: 'he', enabled: false,
    prompt: null, busy: false, installed: false, helpOpen: false, status: '', epoch: 0
  };
  const words = {
    he: {
      title: 'Perfect Tours בטלפון',
      description: 'גישה ישירה לחופשה שלכם',
      install: 'התקנה', guideTitle: 'התקנת האפליקציה', close: 'סגירה', busy: 'ממתינים לאישור ההתקנה…',
      accepted: 'האישור התקבל. ההתקנה מסתיימת דרך הדפדפן.',
      dismissed: 'ההתקנה לא בוצעה. אפשר להתקין דרך תפריט הדפדפן.',
      failed: 'לא הצלחנו לפתוח את ההתקנה. אפשר להתקין דרך תפריט הדפדפן.',
      manual: 'שני צעדים, והחופשה במסך הבית:',
      android: ['אם הקישור פתוח בתוך אפליקציה, פתחו אותו ב־Chrome דרך התפריט העליון.', 'ב־Chrome לחצו על ⋮ ובחרו ״התקנת אפליקציה״ או ״הוספה למסך הבית״.'],
      ios: ['פתחו את קישור החופשה ב־Safari.', 'לחצו על שיתוף, בחרו ״הוספה למסך הבית״ ואשרו.'],
      desktop: ['פתחו את הקישור ב־Chrome או Edge.', 'בתפריט הדפדפן בחרו ״התקנת אפליקציה״ אם היא זמינה.']
    },
    en: {
      title: 'Perfect Tours on your phone',
      description: 'Your holiday, one tap away',
      install: 'Install', guideTitle: 'Install the app', close: 'Close', busy: 'Waiting for installation approval…',
      accepted: 'Approval received. Your browser is completing the installation.',
      dismissed: 'Installation was not completed. You can install from your browser menu.',
      failed: 'We could not open the installation prompt. You can install from your browser menu.',
      manual: 'Two steps to add your trip to your phone:',
      android: ['If this link is open inside another app, use its menu to open it in Chrome.', 'In Chrome, tap ⋮ and choose “Install app” or “Add to Home screen”.'],
      ios: ['Open your trip link in Safari.', 'Tap Share → “Add to Home Screen”, then confirm.'],
      desktop: ['Open the link in Chrome or Edge.', 'Choose “Install app” from the browser menu if available.']
    }
  };

  let standaloneQuery = null;
  try { standaloneQuery = root.matchMedia?.('(display-mode: standalone)') || null; } catch (_) {}
  const standalone = () => state.installed || root.navigator.standalone === true || standaloneQuery?.matches === true;
  const validTrip = value => Boolean(root.PerfectToursManifest?.validTrip?.(value));
  const currentToken = () => {
    try {
      const token = new URL(root.location.href).searchParams.get('trip');
      return validTrip(token) ? token : '';
    } catch (_) { return ''; }
  };

  function manifestToken() {
    try {
      const href = document.getElementById('appManifest')?.getAttribute('href');
      const url = new URL(href || '', root.location.href);
      if (url.origin !== root.location.origin || url.pathname !== '/.netlify/functions/app-manifest') return '';
      const token = url.searchParams.get('trip');
      return validTrip(token) ? token : '';
    } catch (_) { return ''; }
  }

  function platform() {
    const navigator = root.navigator;
    const agent = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/i.test(agent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
    return /Android/i.test(agent) ? 'android' : 'desktop';
  }

  function element(tag, className = '') {
    const node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  }

  function mountHost(host) {
    if (state.host === host && state.elements?.button?.isConnected) return;
    state.host?.removeEventListener('click', onClick);
    state.host = host;
    if (!host) { state.elements = null; return; }

    // The invitation is always a short row. Help lives in a separate native
    // dialog so that install instructions cannot consume the Contact screen.
    const card = element('section', 'pt-install-card');
    card.setAttribute('aria-labelledby', 'installAppHeading');
    const header = element('div', 'pt-install-header');
    const icon = element('span', 'pt-install-icon');
    icon.setAttribute('aria-hidden', 'true');
    const brandIcon = element('img');
    brandIcon.src = '/icon.svg';
    brandIcon.alt = '';
    brandIcon.width = 28;
    brandIcon.height = 28;
    icon.append(brandIcon);
    const intro = element('div');
    const title = element('h3'); title.id = 'installAppHeading';
    const description = element('p');
    intro.append(title, description);
    header.append(icon, intro);

    const button = element('button', 'pt-install-button');
    button.id = 'installAppBtn';
    button.type = 'button';
    button.dataset.pwaInstall = '';
    button.setAttribute('aria-controls', 'installAppInstructions');
    button.setAttribute('aria-haspopup', 'dialog');

    const help = element('dialog', 'pt-install-instructions');
    help.id = 'installAppInstructions';
    help.dataset.pwaInstructions = '';
    help.setAttribute('aria-labelledby', 'installGuideHeading');
    const sheet = element('div', 'pt-install-sheet');
    const guideHeader = element('div', 'pt-install-guide-header');
    const guideTitle = element('h3'); guideTitle.id = 'installGuideHeading';
    const close = element('button', 'pt-install-close');
    close.type = 'button';
    close.dataset.pwaClose = '';
    close.setAttribute('aria-label', 'סגירה');
    close.textContent = '×';
    guideHeader.append(guideTitle, close);
    const status = element('p', 'pt-install-status');
    status.dataset.pwaStatus = '';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.hidden = true;
    const manual = element('p', 'pt-install-manual');
    const steps = element('ol');
    sheet.append(guideHeader, status, manual, steps);
    help.append(sheet);

    card.append(header, button);
    host.replaceChildren(card, help);
    state.elements = {title, description, button, status, help, manual, steps, guideTitle, close};
    host.addEventListener('click', onClick);
    help.addEventListener('close', () => {
      if (state.helpOpen) { state.helpOpen = false; update(); }
    });
    help.addEventListener('click', event => {
      if (event.target === help) { state.helpOpen = false; update(); }
    });
  }

  function update() {
    const host = state.host;
    if (!host || !state.elements) return;
    const w = words[state.language];
    const e = state.elements;
    const visible = state.enabled && !standalone();
    host.hidden = !visible;
    host.lang = state.language;
    host.dir = state.language === 'he' ? 'rtl' : 'ltr';
    e.title.textContent = w.title;
    e.description.textContent = w.description;
    e.button.textContent = state.busy ? w.busy : w.install;
    e.button.disabled = state.busy;
    e.button.setAttribute('aria-expanded', String(state.helpOpen));
    e.guideTitle.textContent = w.guideTitle;
    e.close.setAttribute('aria-label', w.close);
    e.manual.textContent = w.manual;
    e.steps.replaceChildren(...w[platform()].map(value => {
      const item = element('li');
      item.textContent = value;
      return item;
    }));
    e.status.textContent = state.status ? w[state.status] || '' : '';
    e.status.hidden = !e.status.textContent;

    const shouldOpen = visible && state.helpOpen;
    if (shouldOpen && !e.help.open) {
      try { e.help.showModal(); }
      catch (_) { e.help.setAttribute('open', ''); }
    } else if (!shouldOpen && e.help.open) {
      if (typeof e.help.close === 'function') e.help.close();
      else e.help.removeAttribute('open');
    }
  }

  async function onClick(event) {
    const close = event.target.closest?.('[data-pwa-close]');
    if (close && state.host?.contains(close)) {
      state.helpOpen = false;
      update();
      return;
    }
    const button = event.target.closest?.('[data-pwa-install]');
    if (!button || !state.host?.contains(button) || !state.enabled || state.busy || standalone()) return;
    if (currentToken() !== state.token || manifestToken() !== state.token) state.prompt = null;
    if (!state.prompt) {
      state.helpOpen = true;
      update();
      return;
    }
    const prompt = state.prompt;
    const epoch = state.epoch;
    state.prompt = null;
    state.busy = true;
    state.status = '';
    state.helpOpen = false;
    update();
    try {
      // A saved event is single-use. Invoke prompt only in response to this tap.
      const result = await prompt.prompt();
      const choice = prompt.userChoice ? await prompt.userChoice : result;
      if (epoch !== state.epoch) return;
      state.status = choice?.outcome === 'accepted' ? 'accepted' : 'dismissed';
      state.helpOpen = choice?.outcome !== 'accepted';
    } catch (_) {
      if (epoch !== state.epoch) return;
      state.status = 'failed';
      state.helpOpen = true;
    } finally {
      if (epoch === state.epoch) { state.busy = false; update(); }
    }
  }

  function render({trip = null, language = 'he', preview = false} = {}) {
    const token = currentToken();
    const tripMatches = Boolean(trip && typeof trip === 'object' && (!trip.public_id || trip.public_id === token));
    const enabled = Boolean(!preview && token && tripMatches);
    const selectedToken = enabled ? token : '';
    if (state.token !== selectedToken) {
      state.epoch++;
      state.prompt = null; state.busy = false; state.helpOpen = false; state.status = '';
    }
    state.token = selectedToken;
    state.language = language === 'en' ? 'en' : 'he';
    state.enabled = enabled;
    const manifest = document.getElementById('appManifest');
    if (manifest) {
      const query = new URLSearchParams({trip: token, lang: state.language});
      manifest.setAttribute('href', enabled ? `/.netlify/functions/app-manifest?${query}` : '/app.webmanifest');
    }
    mountHost(document.getElementById('clientInstall'));
    update();
  }

  root.addEventListener('beforeinstallprompt', event => {
    // The native event can arrive before client data finishes loading. Retain
    // it only for a personal URL; render still gates the visible installation UI.
    const token = currentToken();
    if (!token || standalone()) return;
    event.preventDefault();
    // A prompt created for the default root manifest must never install the
    // agent entry from a personal trip. Wait for the personal manifest instead.
    if (manifestToken() !== token || document.body.classList.contains('agent-preview')) {
      state.prompt = null;
      return;
    }
    state.prompt = event;
    update();
  });
  root.addEventListener('appinstalled', () => {
    state.installed = true;
    state.prompt = null;
    state.busy = false;
    state.status = '';
    update();
  });
  if (standaloneQuery?.addEventListener) standaloneQuery.addEventListener('change', update);
  else standaloneQuery?.addListener?.(update);

  let registrationStarted = false;
  function registerWorker() {
    if (registrationStarted) return;
    registrationStarted = true;
    const {protocol, hostname} = root.location;
    const secure = protocol === 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
    if (!secure) return;
    try {
      const workers = root.navigator.serviceWorker;
      if (!workers?.register) return;
      Promise.resolve(workers.register('/sw.js', {scope: '/', updateViaCache: 'none'}))
        .catch(() => { /* The browser menu remains available; do not claim an install succeeded. */ });
    } catch (_) { /* Some embedded browsers expose an unusable service-worker API. */ }
  }
  if (document.readyState === 'complete') registerWorker();
  else root.addEventListener('load', registerWorker, {once: true});

  root.PerfectToursInstall = Object.freeze({render});
})();
