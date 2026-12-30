/* Automatically retain a redacted, read-only, AES-GCM-encrypted published itinerary.
 * Never save documents, booking references, private links, traveller names or
 * private RPC responses. Free-text redaction is best effort: agents must avoid
 * adding personal secrets to itinerary descriptions.
 * The private trip-link token unlocks its own local copy: no flight password.
 */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PerfectToursAutoOffline = api;
})(typeof globalThis === 'object' ? globalThis : this, function (root) {
  'use strict';
  const DB = 'perfect-tours-auto-knowledge-v1', STORE = 'published-knowledge';
  const CACHE = 'perfect-tours-public-shell-v10', MAX_AGE = 90 * 86400000;
  const MAX_SIZE = 750000, encoder = new TextEncoder(), decoder = new TextDecoder();
  const safe = v => typeof v === 'string' ? v : '';
  const supported = () => Boolean(root.indexedDB && root.crypto?.subtle && root.crypto?.getRandomValues && root.caches);
  const hex = value => Array.from(value, byte => byte.toString(16).padStart(2, '0')).join('');
  const validToken = token => typeof token === 'string' && token.length > 0 && token.length <= 256;
  const recordId = async token => hex(new Uint8Array(await root.crypto.subtle.digest('SHA-256',
    encoder.encode('perfect-tours:auto-knowledge:v1:' + token))));
  // Encrypt the redacted itinerary at rest. This protects stored JSON from
  // casual reading, but never claim protection against a leaked bearer link.
  async function cipherKey(token) {
    const raw=await root.crypto.subtle.digest('SHA-256',
      encoder.encode('perfect-tours:local-itinerary:v2:' + token));
    return root.crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['encrypt','decrypt']);
  }
  async function seal(token,data) {
    const iv=root.crypto.getRandomValues(new Uint8Array(12));
    const ciphertext=await root.crypto.subtle.encrypt(
      {name:'AES-GCM',iv},await cipherKey(token),encoder.encode(JSON.stringify(data)));
    return {iv,ciphertext};
  }
  async function unseal(token,record) {
    const data=await root.crypto.subtle.decrypt(
      {name:'AES-GCM',iv:record.iv},await cipherKey(token),record.ciphertext);
    return JSON.parse(decoder.decode(data));
  }

  // Agents may put private references inside free text. Discard lines with
  // recognizable booking, traveller or credential markers instead of copying
  // them into persistent cleartext storage. General prose is still untrusted:
  // agents should avoid adding personal details to itinerary descriptions.
  const privateLine = /\b(?:PNR|booking\s*(?:number|reference|code|ref)|reservation\s*(?:number|reference|code)|confirmation\s*(?:number|code)|passport|boarding\s*pass|check[ -]?in\s*(?:number|code)|ticket\s*(?:number|code)|voucher|credit\s*card|card\s*number)\b|(?:מספר\s*(?:הזמנה|כרטיס|דרכון)|קוד\s*(?:הזמנה|אישור)|אסמכת[אה]|דרכון|תעודת\s*זהות|כרטיס\s*עלייה|צ.ק.?אין|אשראי)/iu;
  const email = /\b[^\s@]+@[^\s@]+\.[a-z]{2,}\b/i;
  const phone = /(?:\+\d[\s()\-]*)?(?:\d[\s()\-]*){9,}/;
  const url = /(?:https?:\/\/|data:|javascript:)/i;
  function publicText(value, max = 5000) {
    if (typeof value !== 'string') return '';
    return value.split(/\r?\n/).filter(line => !privateLine.test(line) && !email.test(line) &&
      !phone.test(line) && !url.test(line)).join('\n').slice(0, max);
  }
  // The public agency contact details are intentionally allowed offline. They
  // are NOT traveller or booking fields; do not run generic free-text redaction
  // on them (which removes every legitimate phone, email and website).
  // Reject malformed values instead of allowing arbitrary URLs or markup.
  function publicAgencyContact(field, value) {
    if (typeof value !== 'string') return '';
    const input=value.trim();
    if (!input || input.length > 150 || /[\r\n]/.test(input)) return '';
    if (field === 'contact_phone' || field === 'whatsapp_phone') {
      const digits=input.replace(/\D/g,'');
      return /^[+\d\s().-]+$/.test(input) && digits.length >= 7 && digits.length <= 15 ? input : '';
    }
    if (field === 'email') {
      return /^[^\s@<>?&#%:;,"\\]+@[a-z\d](?:[a-z\d.-]*[a-z\d])?\.[a-z]{2,63}$/i.test(input)
        ? input : '';
    }
    if (field === 'website') {
      try {
        const parsed=new URL(input);
        return ['https:', 'http:'].includes(parsed.protocol) && !parsed.username && !parsed.password &&
          parsed.href.length <= 150 ? parsed.href : '';
      } catch (_) { return ''; }
    }
    return '';
  }
  function itinerary(input) {
    if (typeof input === 'string') return publicText(input, 100000);
    if (input == null) return [];
    if (!Array.isArray(input) || input.length > 1200) throw Error('פורמט המסלול אינו מתאים לשמירה מקומית.');
    const allowed = ['kind','day','day_date','day_id','activity_id','time','title',
      'description','address','entry_time','reservation_status'];
    return input.map(row => {
      if (typeof row === 'string') return publicText(row, 5000);
      if (!row || typeof row !== 'object' || Array.isArray(row)) return {};
      const saved = {};
      for (const key of allowed) if (typeof row[key] === 'string') {
        // IDs preserve accordion/report identity, but never copy unknown metadata.
        saved[key] = ['day_id','activity_id'].includes(key) ? safe(row[key]).slice(0, 160)
          : publicText(row[key], key === 'description' ? 5000 : 400);
      }
      if (row.duration_minutes != null && /^\d{1,4}$/.test(String(row.duration_minutes)))
        saved.duration_minutes = Number(row.duration_minutes);
      saved.ticket_purchased = row.ticket_purchased === true || row.ticket_purchased === 'true';
      return saved;
    });
  }
  function project(trip, settings = {}) {
    if (!trip || !['active','done'].includes(trip.status) || !safe(trip.destination))
      throw Error('טיול לא פורסם ולא ניתן לשמור אותו.');
    const saved = {
      destination:publicText(trip.destination,200), status:trip.status,
      language:trip.language === 'en' ? 'en' : 'he',
      start_date:safe(trip.start_date).slice(0,10),
      end_date:safe(trip.end_date).slice(0,10),
      destination_timezone:safe(trip.destination_timezone).slice(0,100),
      itinerary:itinerary(trip.itinerary), documents:[]
    };
    if (!saved.destination) throw Error('שם יעד לא תקין לשמירה.');
    const brand = {};
    if (typeof settings.business_name === 'string')
      brand.business_name = publicText(settings.business_name,150);
    for (const field of ['contact_phone','whatsapp_phone','email','website'])
      if (typeof settings[field] === 'string')
        brand[field] = publicAgencyContact(field,settings[field]);
    const payload = {trip:saved,settings:brand};
    if (encoder.encode(JSON.stringify(payload)).length > MAX_SIZE)
      throw Error('המסלול גדול מדי לשמירה אוטומטית במכשיר.');
    return payload;
  }

  function database() {
    return new Promise((resolve, reject) => {
      const req = root.indexedDB.open(DB,1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
      };
      req.onerror = () => reject(req.error || Error('Offline database unavailable'));
      req.onsuccess = () => resolve(req.result);
    });
  }
  async function storage(mode, id, data) {
    const db = await database();
    return new Promise((resolve,reject) => {
      const tx = db.transaction(STORE,mode), store = tx.objectStore(STORE);
      const req = mode === 'readonly' ? store.get(id)
        : data === undefined ? store.delete(id) : store.put(data,id);
      req.onerror = () => reject(req.error || Error('Offline record operation failed'));
      tx.onerror = () => { db.close(); reject(tx.error || Error('Offline transaction failed')); };
      tx.onabort = () => { db.close(); reject(tx.error || Error('Offline transaction cancelled')); };
      tx.oncomplete = () => { const result = req.result; db.close(); resolve(result); };
    });
  }
  async function shellReady() {
    if (!root.navigator?.serviceWorker?.controller) return false;
    const cache = await root.caches.open(CACHE);
    for (const path of ['/index.html','/app.js','/auto-offline.js','/client.css',
      '/client-view.js','/destination-guide.js','/destination-phrase-library.js']) {
      if (!await cache.match(path)) return false;
    }
    return true;
  }
  async function save(token,trip,settings) {
    if (!supported() || !validToken(token)) throw Error('אחסון אופליין אינו נתמך במכשיר הזה.');
    if (trip.public_id !== token) throw Error('קישור הלקוח אינו תואם לטיול.');
    if (root.navigator.onLine === false) throw Error('דרוש אינטרנט לעדכון המסלול.');
    if (!await shellReady()) throw Error('קובצי האפליקציה טרם הוכנו לאופליין.');
    const data=project(trip,settings), savedAt=Date.now();
    const sealed=await seal(token,data);
    await storage('readwrite',await recordId(token),{version:2,savedAt,...sealed});
    const reopened = await open(token);
    if (reopened.trip.destination !== data.trip.destination) throw Error('אימות שמירת אופליין נכשל.');
    // No storage permission prompt: cache is a best-effort local convenience.
    return {savedAt};
  }
  async function metadata(token) {
    if (!supported() || !validToken(token)) return null;
    const record = await storage('readonly',await recordId(token));
    if (!record || record.version !== 2 || !record.iv || !record.ciphertext ||
        !Number.isFinite(record.savedAt)) return null;
    return {savedAt:record.savedAt,expired:Date.now()-record.savedAt>MAX_AGE};
  }
  async function open(token) {
    if (!supported() || !validToken(token)) throw Error('אין אפשרות לקרוא מידע שמור במכשיר הזה.');
    const record=await storage('readonly',await recordId(token));
    if (!record || record.version !== 2 || !record.iv || !record.ciphertext)
      throw Error('טרם נשמר מסלול למצב טיסה. פתחו את הטיול פעם אחת עם אינטרנט.');
    if (Date.now()-record.savedAt>MAX_AGE)
      throw Error('המסלול השמור ישן מדי. פתחו את הטיול עם אינטרנט לעדכון.');
    let data;
    try { data=await unseal(token,record); }
    catch (_) { throw Error('לא ניתן לפענח את המסלול השמור. התחברו לאינטרנט לרענון.'); }
    if (!data?.trip?.destination || data.trip.documents?.length)
      throw Error('המסלול השמור אינו תקין. התחברו לאינטרנט לרענון.');
    return {trip:{...data.trip,public_id:token},settings:data.settings || {},savedAt:record.savedAt};
  }
  async function remove(token) {
    if (supported() && validToken(token)) await storage('readwrite',await recordId(token));
  }

  // Best-effort background preparation. Status is only "ready" after both the
  // public shell and local data were verified; blocked/evicted storage fails safe.
  function prepare({token,trip,settings,onStatus} = {}) {
    const report=(phase,message='')=>{try{onStatus?.({phase,message});}catch(_){/* UI only */}};
    if (!validToken(token) || trip?.public_id !== token) return Promise.resolve(false);
    if (!supported() || !root.navigator?.serviceWorker) {
      report('unavailable'); return Promise.resolve(false);
    }
    report('saving');
    const ready=async()=>{
      if (!root.navigator.serviceWorker.controller) {
        await new Promise((resolve,reject)=>{
          const sw=root.navigator.serviceWorker;
          const timeout=setTimeout(()=>{sw.removeEventListener('controllerchange',changed);reject(Error('Service worker not ready'));},15000);
          function changed() {if(sw.controller){clearTimeout(timeout);sw.removeEventListener('controllerchange',changed);resolve();}}
          sw.addEventListener('controllerchange',changed);
          changed();
        });
      }
      await save(token,trip,settings);
      report('ready');
      return true;
    };
    return root.navigator.serviceWorker.ready.then(ready).catch(error=>{
      report('failed',error?.message || '');
      return false;
    });
  }
  const element = (tag, className='', value) => {
    const node=root.document.createElement(tag);
    if (className) node.className=className;
    if (value !== undefined) node.textContent=value;
    return node;
  };
  function mountOnline({token,trip,settings} = {}) {
    const host=root.document?.getElementById('clientOffline');
    if (!host || !validToken(token) || trip?.public_id !== token) return;
    host.replaceChildren();
    const en = trip.language === 'en';
    const card=element('section','pt-auto-offline-card');
    const status=element('p','pt-auto-offline-status');
    status.dataset.autoStatus='saving';
    status.hidden=true;
    card.hidden=true;
    status.setAttribute('role','status');
    status.setAttribute('aria-live','polite');
    card.append(status); host.append(card);
    const messages=en?{
      saving:'Saving offline…',ready:'✓ Available offline',
      unavailable:'This device does not support offline storage.',
      failed:'Offline preparation was not completed. Try opening this trip online again.'
    }:{
      saving:'שומר מידע לאופליין…',ready:'✓ זמין גם ללא אינטרנט',
      unavailable:'לא ניתן לשמור מידע לאופליין במכשיר הזה.',
      failed:'השמירה לאופליין טרם הושלמה. פתחו שוב את הטיול עם אינטרנט.'
    };
    // Updating an already-installed PWA can leave the old worker in control
    // briefly. Retry automatically after controllerchange so no extra tap is
    // required to initialize the new version's complete public shell.
    let attemptNumber=0;
    const attempt=()=>{
      if (!card.isConnected) return;
      const current=++attemptNumber;
      void prepare({token,trip,settings,onStatus:({phase})=>{
        if (!card.isConnected || current !== attemptNumber) return;
        status.dataset.autoStatus=phase;
        status.textContent=messages[phase] || messages.failed;
        // Successful background saving is silent. Show only failures and
        // optional legacy recovery, never an extra status card on Contact.
        const warning=phase==='failed'||phase==='unavailable';
        status.hidden=!warning;
        card.classList.toggle('pt-auto-offline-error',warning);
        card.hidden=!warning && !card.querySelector('.pt-legacy-requests');
      }});
    };
    attempt();
    root.navigator?.serviceWorker?.addEventListener?.('controllerchange',()=>{
      if(card.isConnected) attempt();
    });

  }
  return Object.freeze({project,publicText,itinerary,save,open,remove,metadata,shellReady,prepare,mountOnline});
});
