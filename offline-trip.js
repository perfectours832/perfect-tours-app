/* Opt-in encrypted offline copy. Never caches auth credentials or private documents. */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PerfectToursOffline = api;
})(typeof globalThis === 'object' ? globalThis : this, function (root) {
  'use strict';
  const DB = 'perfect-tours-flight-v1', STORE = 'encrypted-trips';
  const CACHE = 'perfect-tours-public-shell-v7', AGE = 45 * 86400000;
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
    const prepare = async () => {
      const data = project(trip, settings);
      const id = await recordId(token);
      const existing = await storage('readonly', id);
      // Preparing again must never silently discard unsent flight requests.
      if (existing) {
        const opened = await open(token, passphrase);
        data.pending = opened.pending;
      }
      const salt = buffer(16), iv = buffer(12);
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
    };
    // Lock renewal and request queue writes under the same per-trip key.
    if (typeof root.navigator?.locks?.request === 'function')
      return root.navigator.locks.request('pt-flight-queue-' + await recordId(token), prepare);
    return prepare();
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
      const pending = Array.isArray(data.pending) ? data.pending.filter(item =>
        item && item.kind === 'request_change' &&
        typeof item.activity_id === 'string' && typeof item.message === 'string' &&
        typeof item.client_request_id === 'string') : [];
      return {trip:{...data.trip, public_id:token}, settings:data.settings, pending, savedAt:record.savedAt};
    } catch (_) { throw Error('סיסמת הטיסה שגויה או שהעותק המקומי נפגם.'); }
  }
  const validUUID = value => typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
  function requestInput(data, trip) {
    if (!data || !validUUID(data.client_request_id) || typeof data.activity_id !== 'string' ||
        !data.activity_id.trim() || typeof data.message !== 'string' ||
        !data.message.trim() || data.message.trim().length > 4000) {
      throw Error('בקשת השינוי אינה תקינה לשמירה מקומית.');
    }
    const found = Array.isArray(trip.itinerary) && trip.itinerary.some(row =>
      row && typeof row === 'object' && row.activity_id === data.activity_id && row.kind !== 'day');
    if (!found) throw Error('האטרקציה אינה קיימת במסלול השמור.');
    return {kind:'request_change', activity_id:data.activity_id, message:data.message.trim(),
      client_request_id:data.client_request_id, created_at:new Date().toISOString()};
  }
  function locking(token, callback) {
    if (typeof root.navigator?.locks?.request !== 'function')
      throw Error('הדפדפן הזה עדיין אינו תומך בשמירת בקשות בטוחה במצב טיסה.');
    return recordId(token).then(id => root.navigator.locks.request('pt-flight-queue-' + id, callback));
  }
  async function replacePending(token, passphrase, contents, originalTime) {
    const id = await recordId(token);
    const data = {trip:{...contents.trip}, settings:contents.settings, pending:contents.pending};
    delete data.trip.public_id; // Do not store personal link even inside ciphertext.
    const salt = buffer(16), iv = buffer(12);
    const derived = await key(passphrase, salt, 'encrypt');
    const cipher = await root.crypto.subtle.encrypt(
      {name:'AES-GCM', iv, additionalData:encoder.encode(id)}, derived,
      encoder.encode(JSON.stringify(data)));
    const record = {version:1, savedAt:originalTime, salt:b64(salt), iv:b64(iv),
      ciphertext:b64(new Uint8Array(cipher))};
    await storage('readwrite', id, record);
  }
  async function queueRequest(token, passphrase, candidate) {
    if (!supported()) throw Error('אין תמיכה בשמירת בקשות מוצפנת.');
    return locking(token, async () => {
      const data = await open(token, passphrase);
      const entry = requestInput(candidate, data.trip);
      const prior = data.pending.find(item => item.client_request_id === entry.client_request_id);
      if (prior) {
        if (prior.activity_id !== entry.activity_id || prior.message !== entry.message)
          throw Error('כבר קיימת בקשה אחרת עם אותו מזהה.');
        return {queued:true, count:data.pending.length, duplicate:true};
      }
      if (data.pending.length >= 30) throw Error('נשמרו 30 בקשות ממתינות. צריך לסנכרן לפני הוספת בקשות.');
      await replacePending(token, passphrase, {...data,pending:[...data.pending,entry]}, data.savedAt);
      return {queued:true, count:data.pending.length + 1, duplicate:false};
    });
  }
  async function syncRequests(token, passphrase, send) {
    if (!supported() || typeof send !== 'function') throw Error('סנכרון אינו זמין במכשיר הזה.');
    if (root.navigator.onLine === false) throw Error('אין חיבור לאינטרנט. הבקשות נשארות במכשיר.');
    return locking(token, async () => {
      let data = await open(token, passphrase);
      let confirmed = 0;
      for (const entry of [...data.pending]) {
        if (root.navigator.onLine === false) throw Error('החיבור נותק. יתר הבקשות נשארו במכשיר.');
        const snapshot = await send(entry);
        if (!snapshot || snapshot.version !== 1 || !Array.isArray(snapshot.requests) ||
            !snapshot.requests.some(request => request.client_request_id === entry.client_request_id &&
              request.activity_id === entry.activity_id && request.request_text === entry.message)) {
          throw Error('לא התקבל אישור מהשרת. הבקשה נשארה במכשיר.');
        }
        data = {...data, pending:data.pending.filter(item =>
          item.client_request_id !== entry.client_request_id)};
        // If a crash occurs between server save and local acknowledgement,
        // retrying the same UUID is idempotent on the server.
        await replacePending(token, passphrase, data, data.savedAt);
        confirmed += 1;
      }
      return {confirmed, remaining:data.pending.length};
    });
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
  function mountOnline({trip, settings, token, onSend = null, onSynced = null}) {
    const host = document.getElementById('clientOffline');
    if (!host || !token || trip.public_id !== token) return;
    const en = trip.language === 'en';
    const text = en ? {
      heading:'Flight mode', body:'Save an encrypted, read-only itinerary on this device before boarding. Documents, photos and reports are not saved.',
      pass:'Flight password (12+ characters, letters and digits)', repeat:'Repeat password', save:'Prepare offline trip',
      success:'Flight itinerary ready on this device. Keep your password.', remove:'Remove offline copy',
      sync:'Send saved flight requests', syncPass:'Flight password', syncNone:'No requests waiting to send.',
      syncDone:count=>count+' request(s) sent and confirmed by the server.'
    } : {
      heading:'מצב טיסה', body:'שמרו מראש מסלול מוצפן לצפייה במטוס. מסמכים, תמונות ודיווחים אינם נשמרים בשלב זה.',
      pass:'סיסמת טיסה (12 תווים לפחות, אותיות ומספרים)', repeat:'חזרה על הסיסמה', save:'הכן מסלול למצב טיסה',
      success:'המסלול מוכן לצפייה במצב טיסה. זכרו את סיסמת הטיסה.', remove:'מחק עותק מקומי',
      sync:'שליחת בקשות שנשמרו בטיסה', syncPass:'סיסמת הטיסה', syncNone:'אין בקשות ממתינות לשליחה.',
      syncDone:count=>count+' בקשות נשלחו ואושרו על ידי השרת.'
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
    form.append(firstLabel,secondLabel,button); card.append(title,info,form,status,erase);
    let syncForm = null;
    if (typeof onSend === 'function') {
      syncForm = el('form','pt-offline-form pt-offline-sync'); syncForm.hidden = true;
      const syncLabel = el('label','',text.syncPass), syncPass = el('input');
      syncPass.type='password'; syncPass.autocomplete='off'; syncPass.required=true;
      const syncButton = el('button','pt-offline-button',text.sync); syncButton.type='submit';
      syncLabel.append(syncPass); syncForm.append(syncLabel,syncButton); card.append(syncForm);
      syncForm.addEventListener('submit',async event => {
        event.preventDefault(); syncButton.disabled=true;
        try {
          const result=await syncRequests(token,syncPass.value,onSend);
          status.textContent = result.confirmed ? text.syncDone(result.confirmed) : text.syncNone;
          if (result.confirmed && typeof onSynced === 'function') await onSynced();
        } catch(error) {
          status.textContent = error.message || (en?'Could not sync. Requests remain on this device.':'הסנכרון נכשל. הבקשות נשארו במכשיר.');
        } finally { syncPass.value=''; syncButton.disabled=false; }
      });
    }
    host.append(card);
    void metadata(token).then(data => {
      if (data && !data.expired && card.isConnected) { erase.hidden = false; if (syncForm) syncForm.hidden = false; status.textContent = text.success; }
    }).catch(() => {});
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (first.value !== second.value) {
        status.textContent = en ? 'Passwords do not match.' : 'הסיסמאות אינן תואמות.'; return;
      }
      button.disabled = true;
      try {
        await save(token,trip,settings,first.value);
        status.textContent = text.success; erase.hidden = false; if (syncForm) syncForm.hidden = false;
      } catch (error) { status.textContent = error.message || 'Offline preparation failed.'; }
      finally { first.value = ''; second.value = ''; button.disabled = false; }
    });
    erase.addEventListener('click', async () => {
      const warning = en ? 'Remove this saved trip? Any unsent flight requests on this device will also be deleted.'
        : 'למחוק את הטיול השמור? גם בקשות מהטיסה שעדיין לא נשלחו יימחקו.';
      if (typeof root.confirm !== 'function' || !root.confirm(warning)) return;
      try { await remove(token); erase.hidden = true; if (syncForm) syncForm.hidden = true; status.textContent = en ? 'Local copy removed.' : 'העותק המקומי נמחק.'; }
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
        const passphrase = input.value;
        const data = await open(token,passphrase);
        input.value = ''; await onOpen(data,passphrase);
        host.classList.add('hidden');
      } catch (error) { status.textContent = error.message; }
      finally { button.disabled = false; }
    });
  }
  return Object.freeze({project,save,open,remove,metadata,shellReady,mountOnline,unlockScreen,queueRequest,syncRequests});
});
