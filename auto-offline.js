/* Automatic offline destination knowledge, using a strict published-field
 * allowlist. Explicit personal fields, documents, URLs and recognizable private
 * text are excluded. Arbitrary itinerary prose may still contain names or
 * other details: travel agents must keep personal data out of activity text.
 *
 * This is a passwordless device-local copy, not password-based encryption.
 * Old AES-GCM flight copies are left untouched for safe legacy recovery.
 */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PerfectToursAutoOffline = api;
})(typeof globalThis === 'object' ? globalThis : this, function (root) {
  'use strict';
  const DB = 'perfect-tours-auto-knowledge-v1', STORE = 'published-knowledge';
  const CACHE = 'perfect-tours-public-shell-v5', MAX_AGE = 90 * 86400000;
  const MAX_SIZE = 750000, encoder = new TextEncoder();
  const safe = v => typeof v === 'string' ? v : '';
  const supported = () => Boolean(root.indexedDB && root.crypto?.subtle && root.caches);
  const hex = value => Array.from(value, byte => byte.toString(16).padStart(2, '0')).join('');
  const validToken = token => typeof token === 'string' && token.length > 0 && token.length <= 256;
  const recordId = async token => hex(new Uint8Array(await root.crypto.subtle.digest('SHA-256',
    encoder.encode('perfect-tours:auto-knowledge:v1:' + token))));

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
    for (const field of ['business_name','contact_phone','whatsapp_phone','email','website'])
      if (typeof settings[field] === 'string') brand[field] = publicText(settings[field],150);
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
    await storage('readwrite',await recordId(token),{version:1,savedAt,data});
    const reopened = await open(token);
    if (reopened.trip.destination !== data.trip.destination) throw Error('אימות שמירת אופליין נכשל.');
    // No storage permission prompt: cache is a best-effort local convenience.
    return {savedAt};
  }
  async function metadata(token) {
    if (!supported() || !validToken(token)) return null;
    const record = await storage('readonly',await recordId(token));
    if (!record || record.version !== 1 || !Number.isFinite(record.savedAt)) return null;
    return {savedAt:record.savedAt,expired:Date.now()-record.savedAt>MAX_AGE};
  }
  async function open(token) {
    if (!supported() || !validToken(token)) throw Error('אין אפשרות לקרוא מידע שמור במכשיר הזה.');
    const record=await storage('readonly',await recordId(token));
    if (!record || record.version !== 1 || !record.data?.trip?.destination)
      throw Error('טרם נשמר מידע על היעד הזה במכשיר. פתחו את הטיול פעם אחת עם אינטרנט.');
    if (Date.now()-record.savedAt>MAX_AGE)
      throw Error('המידע השמור ישן מדי. פתחו את הטיול עם אינטרנט לעדכון.');
    return {trip:{...record.data.trip,public_id:token},settings:record.data.settings || {},savedAt:record.savedAt};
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
  function mountOnline({token,trip,settings,onLegacySend,onLegacySynced} = {}) {
    const host=root.document?.getElementById('clientOffline');
    if (!host || !validToken(token) || trip?.public_id !== token) return;
    host.replaceChildren();
    const en = trip.language === 'en';
    const card=element('section','pt-auto-offline-card');
    const heading=element('h3','',en?'Available without internet':'זמין גם בלי אינטרנט');
    const status=element('p','pt-auto-offline-status');
    status.dataset.autoStatus='saving';
    status.setAttribute('role','status');
    status.setAttribute('aria-live','polite');
    const note=element('p','pt-auto-offline-note',en
      ? 'Destination information and itinerary refresh automatically when you open this trip online. Private documents, booking numbers and reports remain online only.'
      : 'מידע על היעד והמסלול מתעדכנים אוטומטית כשפותחים את הטיול עם אינטרנט. מסמכים אישיים, מספרי הזמנה ודיווחים אינם נשמרים.');
    card.append(heading,status,note); host.append(card);
    const messages=en?{
      saving:'Preparing offline information…',ready:'✓ Destination and itinerary saved for offline use.',
      unavailable:'This device does not support offline storage.',
      failed:'Offline preparation was not completed. Try opening this trip online again.'
    }:{
      saving:'מכין את המידע לשימוש ללא אינטרנט…',ready:'✓ היעד והמסלול שמורים לשימוש ללא אינטרנט.',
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
      }});
    };
    attempt();
    root.navigator?.serviceWorker?.addEventListener?.('controllerchange',()=>{
      if(card.isConnected) attempt();
    });
    // Earlier preview versions stored pending requests encrypted with a
    // separate flight password. Do NOT wipe or downgrade those records.
    // An optional, collapsed recovery control is shown only for such records.
    const legacy=root.PerfectToursOffline;
    if (typeof onLegacySend === 'function' && legacy?.metadata && legacy?.syncRequests) {
      void legacy.metadata(token).then(record => {
        if (!record || record.expired || !card.isConnected) return;
        const details=element('details','pt-legacy-requests');
        const summary=element('summary','',en?'Older encrypted flight requests':'בקשות ישנות שנשמרו עם סיסמת טיסה');
        const description=element('p','',en
          ? 'Only for requests saved with the previous encrypted flight mode. Enter your old password to send them.'
          : 'רק לבקשות שנשמרו בגרסה הקודמת. הזינו את סיסמת הטיסה הישנה כדי לשלוח אותן.');
        const form=element('form','pt-offline-form pt-legacy-sync');
        const label=element('label','',en?'Previous flight password':'סיסמת הטיסה הישנה');
        const input=element('input'); input.type='password'; input.required=true; input.autocomplete='off';
        const button=element('button','pt-offline-button',en?'Send old requests':'שליחת בקשות ישנות');
        button.type='submit'; label.append(input); form.append(label,button);
        const result=element('p','pt-offline-status');result.setAttribute('role','status');
        details.append(summary,description,form,result); card.append(details);
        form.addEventListener('submit',async event=>{
          event.preventDefault();button.disabled=true;
          try {
            const saved=await legacy.syncRequests(token,input.value,onLegacySend);
            result.textContent=en
              ? saved.confirmed+' requests confirmed; '+saved.remaining+' still waiting.'
              : saved.confirmed+' בקשות אושרו בשרת. '+saved.remaining+' עדיין ממתינות.';
            if (saved.confirmed && typeof onLegacySynced === 'function') await onLegacySynced();
          } catch(error) {
            result.textContent=error?.message || (en?'Sync failed; old requests kept.':'השליחה נכשלה. הבקשות הישנות נשמרו.');
          } finally {input.value='';button.disabled=false;}
        });
      }).catch(()=>{/* Legacy cache availability is optional. */});
    }
  }
  return Object.freeze({project,publicText,itinerary,save,open,remove,metadata,shellReady,prepare,mountOnline});
});
