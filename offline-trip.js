/* Opt-in encrypted offline copy. Never caches auth credentials or private documents. */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PerfectToursOffline = api;
})(typeof globalThis === 'object' ? globalThis : this, function (root) {
  'use strict';
  const DB = 'perfect-tours-flight-v1', STORE = 'encrypted-trips';
  const CACHE = 'perfect-tours-public-shell-v1', AGE = 45 * 86400000;
  const encoder = new TextEncoder(), decoder = new TextDecoder();
  const safe = value => typeof value === 'string' ? value : '';
  const hex = bytes => Array.from(bytes, v => v.toString(16).padStart(2, '0')).join('');
  const supported = () => Boolean(root.indexedDB && root.caches && root.crypto?.subtle && root.crypto?.getRandomValues);
  const b64 = bytes => btoa(Array.from(bytes, v => String.fromCharCode(v)).join(''));
  const un64 = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
  const buffer = length => root.crypto.getRandomValues(new Uint8Array(length));

  function project(trip, settings = {}) {
    if (!trip || !['active', 'done'].includes(trip.status) || !safe(trip.destination))
      throw new Error('ניתן לשמור רק טיול שפורסם ללקוח.');
    const keys = ['destination','start_date','end_date','language','destination_timezone',
      'hotel_name','outbound_flight','return_flight','welcome_message'];
    const projected = {status: trip.status, itinerary: [], documents: []};
    for (const key of keys) if (typeof trip[key] === 'string') projected[key] = trip[key].slice(0, 3000);
    // Allowlist fields actually displayed by ClientView. No supplier metadata,
    // signed document URL, booking number, traveller name or phone is stored.
    const itinerary = trip.itinerary;
    if (typeof itinerary === 'string') projected.itinerary = itinerary.slice(0, 100000);
    else if (Array.isArray(itinerary) && itinerary.length <= 1200) {
      const text = ['kind','day','day_id','day_date','activity_id','time','title','description',
        'address','entry_time','reservation_status'];
      projected.itinerary = itinerary.map(row => {
        if (typeof row === 'string') return row.slice(0, 10000); // Existing legacy itineraries remain readable.
        if (!row || typeof row !== 'object' || Array.isArray(row)) return {};
        const item = {};
        for (const field of text) if (typeof row[field] === 'string') item[field] = row[field].slice(0, 10000);
        if (row.duration_minutes != null && /^\d{1,4}$/.test(String(row.duration_minutes)))
          item.duration_minutes = Number(row.duration_minutes);
        item.ticket_purchased = row.ticket_purchased === true || row.ticket_purchased === 'true';
        return item;
      });
    } else if (itinerary != null) throw new Error('מסלול לא תקין או גדול מדי לשמירה.');
    const brand = {};
    for (const field of ['business_name','contact_phone','whatsapp_phone','email','default_welcome'])
      if (typeof settings[field] === 'string') brand[field] = settings[field].slice(0, 1000);
    return {trip: projected, settings: brand};
  }
  function connect() {
    return new Promise((resolve, reject) => {
      const request = root.indexedDB.open(DB, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || Error('Offline storage unavailable'));
    });
  }
  async function storage(mode, id, record) {
    const db = await connect();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const store = tx.objectStore(STORE);
      const request = mode === 'readonly' ? store.get(id)
        : record === undefined ? store.delete(id) : store.put(record, id);
      request.onerror = () => reject(request.error || Error('Storage failed'));
      tx.onerror = () => { db.close(); reject(tx.error || Error('Storage failed')); };
      tx.onabort = () => { db.close(); reject(tx.error || Error('Storage aborted')); };
      tx.oncomplete = () => { const result = request.result; db.close(); resolve(result); };
    });
  }
  const recordId = async token => hex(new Uint8Array(await root.crypto.subtle.digest('SHA-256',
    encoder.encode('perfect-tours:offline:v1:' + token))));
  async function key(passphrase, salt, usage) {
    const raw = await root.crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    return root.crypto.subtle.deriveKey({name:'PBKDF2', salt, iterations:310000, hash:'SHA-256'},
      raw, {name:'AES-GCM', length:256}, false, [usage]);
  }
  async function shellReady() {
    if (!root.navigator?.serviceWorker?.controller) return false;
    const cache = await root.caches.open(CACHE);
    for (const file of ['/index.html','/offline-trip.js','/client-view.js','/client.css','/app.js']) {
      if (!await cache.match(file)) return false;
    }
    return true;
  }
  async function save(token, trip, settings, passphrase) {
    if (!supported()) throw Error('המכשיר אינו תומך בשמירה מוצפנת.');
    if (typeof passphrase !== 'string' || passphrase.length < 12 ||
        !/[\p{L}]/u.test(passphrase) || !/\d/.test(passphrase))
      throw Error('בחרו סיסמת טיסה של 12 תווים לפחות, עם אותיות ומספרים.');
    if (!safe(token) || token.length > 256 || trip.public_id !== token)
      throw Error('קישור הטיול אינו תואם.');
    if (root.navigator.onLine === false) throw Error('צריך אינטרנט כדי להכין את הטיול.');
    if (!await shellReady()) throw Error('התקנת מצב טיסה לא הושלמה. רעננו את האפליקציה ונסו שוב.');
    const data = project(trip, settings);
    const id = await recordId(token), salt = buffer(16), iv = buffer(12);
    const derived = await key(passphrase, salt, 'encrypt');
    const cipher = await root.crypto.subtle.encrypt(
      {name:'AES-GCM', iv, additionalData:encoder.encode(id)}, derived,
      encoder.encode(JSON.stringify(data)));
    const record = {version:1, savedAt:Date.now(), salt:b64(salt), iv:b64(iv),
      ciphertext:b64(new Uint8Array(cipher))};
    await storage('readwrite', id, record);
    await open(token, passphrase); // Verify offline decryption before claiming success.
    try { await root.navigator.storage?.persist?.(); } catch (_) {}
    return {savedAt: record.savedAt};
  }
  async function metadata(token) {
    if (!supported() || !safe(token) || token.length > 256) return null;
    const record = await storage('readonly', await recordId(token));
    if (!record || record.version !== 1 || !Number.isFinite(record.savedAt)) return null;
    return {savedAt: record.savedAt, expired: Date.now() - record.savedAt > AGE};
  }
  async function open(token, passphrase) {
    if (!supported() || !safe(token) || token.length > 256) throw Error('המכשיר אינו תומך במצב טיסה.');
    const id = await recordId(token), record = await storage('readonly', id);
    if (!record || record.version !== 1) throw Error('טיול זה לא הוכן למצב טיסה במכשיר הזה.');
    if (Date.now() - record.savedAt > AGE) throw Error('העותק המקומי פג תוקף. התחברו לאינטרנט ושמרו אותו מחדש.');
    try {
      const derived = await key(passphrase, un64(record.salt), 'decrypt');
      const buffer = await root.crypto.subtle.decrypt(
        {name:'AES-GCM', iv:un64(record.iv), additionalData:encoder.encode(id)}, derived,
        un64(record.ciphertext));
      const data = JSON.parse(decoder.decode(buffer));
      if (!data.trip?.destination || !['active','done'].includes(data.trip.status) ||
          !data.settings || typeof data.settings !== 'object') throw Error('Invalid local data');
      return {trip:{...data.trip, public_id:token}, settings:data.settings, savedAt:record.savedAt};
    } catch (_) { throw Error('סיסמת הטיסה שגויה או שהעותק המקומי נפגם.'); }
  }
  async function remove(token) {
    if (supported() && safe(token) && token.length <= 256) await storage('readwrite', await recordId(token));
  }
  const el = (tag, cls = '', value) => {
    const item = document.createElement(tag);
    if (cls) item.className = cls;
    if (value !== undefined) item.textContent = value;
    return item;
  };
  function mountOnline({trip, settings, token}) {
    const host = document.getElementById('clientOffline');
    if (!host || !token || trip.public_id !== token) return;
    const en = trip.language === 'en';
    const text = en ? {
      heading:'Flight mode', body:'Save an encrypted, read-only itinerary on this device before boarding. Documents, photos and reports are not saved.',
      pass:'Flight password (12+ characters, letters and digits)', repeat:'Repeat password', save:'Prepare offline trip',
      success:'Flight itinerary ready on this device. Keep your password.', remove:'Remove offline copy'
    } : {
      heading:'מצב טיסה', body:'שמרו מראש מסלול מוצפן לצפייה במטוס. מסמכים, תמונות ודיווחים אינם נשמרים בשלב זה.',
      pass:'סיסמת טיסה (12 תווים לפחות, אותיות ומספרים)', repeat:'חזרה על הסיסמה', save:'הכן מסלול למצב טיסה',
      success:'המסלול מוכן לצפייה במצב טיסה. זכרו את סיסמת הטיסה.', remove:'מחק עותק מקומי'
    };
    host.replaceChildren();
    const card = el('section','pt-offline-card');
    const title = el('h3','',text.heading), info = el('p','',text.body);
    const form = el('form','pt-offline-form');
    const firstLabel = el('label','',text.pass), first = el('input');
    first.type = 'password'; first.autocomplete = 'new-password'; first.required = true; first.minLength = 12;
    firstLabel.append(first);
    const secondLabel = el('label','',text.repeat), second = el('input');
    second.type = 'password'; second.autocomplete = 'new-password'; second.required = true; second.minLength = 12;
    secondLabel.append(second);
    const button = el('button','pt-offline-button',text.save); button.type = 'submit';
    const status = el('p','pt-offline-status'); status.setAttribute('role','status'); status.setAttribute('aria-live','polite');
    const erase = el('button','pt-offline-erase',text.remove); erase.type = 'button'; erase.hidden = true;
    form.append(firstLabel,secondLabel,button); card.append(title,info,form,status,erase); host.append(card);
    void metadata(token).then(data => {
      if (data && !data.expired && card.isConnected) { erase.hidden = false; status.textContent = text.success; }
    }).catch(() => {});
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (first.value !== second.value) {
        status.textContent = en ? 'Passwords do not match.' : 'הסיסמאות אינן תואמות.'; return;
      }
      button.disabled = true;
      try {
        await save(token,trip,settings,first.value);
        status.textContent = text.success; erase.hidden = false;
      } catch (error) { status.textContent = error.message || 'Offline preparation failed.'; }
      finally { first.value = ''; second.value = ''; button.disabled = false; }
    });
    erase.addEventListener('click', async () => {
      try { await remove(token); erase.hidden = true; status.textContent = en ? 'Local copy removed.' : 'העותק המקומי נמחק.'; }
      catch (_) { status.textContent = en ? 'Could not remove.' : 'לא ניתן למחוק כעת.'; }
    });
  }
  async function unlockScreen(token, onOpen) {
    const host = document.getElementById('loading');
    if (!host) return;
    const panel = el('div','pt-offline-unlock');
    panel.append(el('h2','','Perfect Tours · מצב טיסה'),
      el('p','','זהו המסלול האחרון שנשמר במכשיר. ייתכן שהסוכן עדכן את המסלול מאז.'));
    const status = el('p','pt-offline-status'); status.setAttribute('role','status');
    host.replaceChildren(panel); host.classList.remove('hidden');
    let meta;
    try { meta = await metadata(token); } catch (_) {}
    if (!meta || meta.expired) {
      status.textContent = meta?.expired ? 'העותק המקומי פג תוקף. צריך להתחבר לאינטרנט ולשמור מחדש.'
        : 'המסלול עדיין לא הוכן לטיסה במכשיר הזה. לפני הטיסה פתחו את האפליקציה עם אינטרנט ולחצו ״הכן מסלול למצב טיסה״.';
      panel.append(status); return;
    }
    const form = el('form','pt-offline-form'), label = el('label','','סיסמת הטיסה');
    const input = el('input'); input.type = 'password'; input.autocomplete = 'off'; input.required = true;
    const button = el('button','pt-offline-button','פתח מסלול'); button.type = 'submit';
    label.append(input); form.append(label,button); panel.append(form,status);
    form.addEventListener('submit',async event => {
      event.preventDefault(); button.disabled = true;
      try {
        const data = await open(token,input.value);
        input.value = ''; await onOpen(data);
        host.classList.add('hidden');
      } catch (error) { status.textContent = error.message; }
      finally { button.disabled = false; }
    });
  }
  return Object.freeze({project,save,open,remove,metadata,shellReady,mountOnline,unlockScreen});
});
