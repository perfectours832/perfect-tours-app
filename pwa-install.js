/* Opt-in trip installation. A public trip ID is a bearer link; it is never cached by the service worker. */
(function () {
  'use strict';
  var storageKey = 'pt.savedTrip.v1';
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    }, {once: true});
  }
  var id = new URLSearchParams(location.search).get('trip');
  if (!/^[a-z0-9_-]{16,128}$/i.test(id || '')) return;
  var contact = document.querySelector('#client-contact .client-panel-content');
  if (!contact) return;
  var promptEvent = null;
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    promptEvent = event;
  });
  var section = document.createElement('section');
  section.className = 'pt-install-section';
  section.innerHTML = '<h3 id="ptInstallTitle"></h3><p id="ptInstallHelp"></p>' +
    '<button type="button" class="pt-install-button" id="ptInstallButton"></button>' +
    '<button type="button" class="pt-forget-button" id="ptForgetButton" hidden></button>' +
    '<p id="ptInstallStatus" role="status" aria-live="polite" hidden></p>';
  contact.appendChild(section);
  var title = section.querySelector('#ptInstallTitle');
  var help = section.querySelector('#ptInstallHelp');
  var installButton = section.querySelector('#ptInstallButton');
  var forgetButton = section.querySelector('#ptForgetButton');
  var status = section.querySelector('#ptInstallStatus');
  function savedId() {
    try { return localStorage.getItem(storageKey); } catch (_) { return null; }
  }
  function setSaved(value) {
    try { localStorage.setItem(storageKey, value); return true; } catch (_) { return false; }
  }
  function clearSaved() {
    try { localStorage.removeItem(storageKey); return true; } catch (_) { return false; }
  }
  function english() { return document.documentElement.lang === 'en'; }
  function message(he, en) {
    status.textContent = english() ? en : he;
    status.hidden = false;
  }
  function isInstalled() {
    return Boolean(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  }
  function update() {
    var en = english();
    var saved = savedId() === id;
    title.textContent = en ? 'Your trip app' : 'האפליקציה של החופשה שלכם';
    help.textContent = en ? 'Keep this trip on your phone for quick access.' : 'שמרו את החופשה במכשיר ופתחו אותה ישירות מהאייקון.';
    installButton.textContent = saved
      ? (en ? 'App installation' : 'התקנת האפליקציה')
      : (en ? 'Save trip & install' : 'שמירת החופשה והתקנה');
    forgetButton.textContent = en ? 'Remove saved trip from this device' : 'הסר חופשה שמורה מהמכשיר';
    forgetButton.hidden = !saved;
  }
  section.querySelector('#ptInstallButton').addEventListener('click', async function () {
    if (!setSaved(id)) {
      message('לא ניתן לשמור את החופשה במכשיר. ניתן להמשיך דרך הקישור האישי.',
        'Cannot save this trip on this device. You can continue using your personal link.');
      return;
    }
    update();
    if (isInstalled()) {
      message('החופשה נשמרה. היא תיפתח מהאייקון בפעם הבאה.',
        'Trip saved. It will open from the app icon next time.');
      return;
    }
    if (promptEvent) {
      try {
        await promptEvent.prompt();
        var choice = await promptEvent.userChoice;
        promptEvent = null;
        if (choice && choice.outcome === 'accepted') {
          message('ההתקנה אושרה.', 'Installation accepted.');
          return;
        }
      } catch (_) { promptEvent = null; }
    }
    var ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
    if (ios) {
      message('באייפון: פתחו את תפריט השיתוף ובחרו ״הוסף למסך הבית״. בפתיחה הראשונה ייתכן שתצטרכו להדביק שוב את הקישור האישי.',
        'On iPhone: use Share → Add to Home Screen. You may need to paste the trip link when opening the installed app for the first time.');
    } else {
      message('בדפדפן: פתחו את התפריט ובחרו ״התקנת אפליקציה״ או ״הוסף למסך הבית״.',
        'Open your browser menu and choose Install app or Add to Home Screen.');
    }
  });
  forgetButton.addEventListener('click', function () {
    if (!clearSaved()) {
      message('לא ניתן למחוק את החופשה השמורה במכשיר.', 'Could not remove the saved trip.');
      return;
    }
    update();
    message('החופשה הוסרה מהמכשיר. הקישור האישי עדיין תקין.',
      'Trip removed from this device. Your personal trip link still works.');
  });
  document.getElementById('langBtn')?.addEventListener('click', function () {
    setTimeout(update, 0);
  });
  update();
})();
