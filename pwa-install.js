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
      description: 'החופשה שלכם, ישירות ממסך הבית.',
      install: 'התקנת האפליקציה', busy: 'ממתינים לאישור ההתקנה…',
      accepted: 'האישור התקבל. ההתקנה מסתיימת דרך הדפדפן.',
      dismissed: 'ההתקנה לא בוצעה. אפשר להתקין דרך תפריט הדפדפן.',
      failed: 'לא הצלחנו לפתוח את ההתקנה. אפשר להתקין דרך תפריט הדפדפן.',
      manual: 'אפשר להתקין את החופשה מהדפדפן:',
      android: ['פתחו את הקישור האישי ב־Chrome.', 'פתחו את תפריט שלוש הנקודות ובחרו ״התקנת אפליקציה״ או ״הוספה למסך הבית״.', 'אשרו את ההתקנה. האייקון יפתח את החופשה האישית שלכם.'],
      ios: ['פתחו את הקישור האישי ב־Safari.', 'לחצו על שיתוף ובחרו ״הוספה למסך הבית״.', 'אשרו באמצעות ״הוספה״. האייקון יפתח את החופשה האישית שלכם.'],
      desktop: ['פתחו את תפריט הדפדפן וחפשו ״התקנת אפליקציה״ או את סמל ההתקנה ליד שורת הכתובת.', 'אם האפשרות אינה מופיעה, פתחו את הקישור ב־Chrome או Edge.'],
      connection: 'לצפייה בחופשה ולעדכונים נדרש חיבור לאינטרנט.'
    },
    en: {
      title: 'Perfect Tours on your phone',
      description: 'Your holiday, straight from your home screen.',
      install: 'Install the app', busy: 'Waiting for installation approval…',
      accepted: 'Approval received. Your browser is completing the installation.',
      dismissed: 'Installation was not completed. You can install from your browser menu.',
      failed: 'We could not open the installation prompt. You can install from your browser menu.',
      manual: 'You can install your holiday from your browser:',
      android: ['Open your personal link in Chrome.', 'Open the three-dot menu and choose “Install app” or “Add to Home screen”.', 'Confirm installation. The icon will open your personal holiday.'],
      ios: ['Open your personal link in Safari.', 'Tap Share, then choose “Add to Home Screen”.', 'Tap “Add”. The icon will open your personal holiday.'],
      desktop: ['Open your browser menu and look for “Install app” or the install icon beside the address bar.', 'If the option is unavailable, open your link in Chrome or Edge.'],
      connection: 'An internet connection is required to view your holiday and receive updates.'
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
    const card = element('section', 'pt-install-card');
    card.setAttribute('aria-labelledby', 'installAppHeading');
    const header = element('div', 'pt-install-header');
    const icon = element('span', 'pt-install-icon');
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = '<svg viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="3"/><path d="M9 18h6m-3-12v8m-3-3 3 3 3-3"/></svg>';
    const intro = element('div');
    const title = element('h3'); title.id = 'installAppHeading';
    const description = element('p');
    intro.append(title, description); header.append(icon, intro);
    const button = element('button', 'pt-install-button');
    button.id = 'installAppBtn'; button.type = 'button'; button.dataset.pwaInstall = '';
    button.setAttribute('aria-controls', 'installAppInstructions');
    const status = element('p', 'pt-install-status');
    status.dataset.pwaStatus = ''; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); status.hidden = true;
    const help = element('div', 'pt-install-instructions');
    help.id = 'installAppInstructions'; help.dataset.pwaInstructions = ''; help.hidden = true;
    const manual = element('p');
    const steps = element('ol');
    const connection = element('p', 'pt-install-connection');
    help.append(manual, steps, connection);
    card.append(header, button, status, help);
    host.replaceChildren(card);
    state.elements = {title, description, button, status, help, manual, steps, connection};
    host.addEventListener('click', onClick);
  }

  function update() {
    const host = state.host;
    if (!host || !state.elements) return;
    const w = words[state.language];
    const e = state.elements;
    host.hidden = !state.enabled || standalone();
    host.lang = state.language;
    host.dir = state.language === 'he' ? 'rtl' : 'ltr';
    e.title.textContent = w.title;
    e.description.textContent = w.description;
    e.button.textContent = state.busy ? w.busy : w.install;
    e.button.disabled = state.busy;
    e.button.setAttribute('aria-expanded', String(state.helpOpen));
    e.help.hidden = !state.helpOpen;
    e.manual.textContent = w.manual;
    e.steps.replaceChildren(...w[platform()].map(text => {
      const item = element('li'); item.textContent = text; return item;
    }));
    e.connection.textContent = w.connection;
    e.status.textContent = state.status ? w[state.status] || '' : '';
    e.status.hidden = !e.status.textContent;
  }

  async function onClick(event) {
    const button = event.target.closest?.('[data-pwa-install]');
    if (!button || !state.host?.contains(button) || !state.enabled || state.busy || standalone()) return;
    if (currentToken() !== state.token || manifestToken() !== state.token) state.prompt = null;
    if (!state.prompt) {
      state.helpOpen = !state.helpOpen;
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
      state.status = 'failed'; state.helpOpen = true;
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
