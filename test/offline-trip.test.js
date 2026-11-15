'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const {webcrypto} = require('node:crypto');
const script = fs.readFileSync(path.join(__dirname, '..', 'offline-trip.js'), 'utf8');

function runtime() {
  const records = new Map();
  let installed = false;
  const db = {
    objectStoreNames: {contains: () => installed},
    createObjectStore() { installed = true; },
    close() {},
    transaction() {
      const tx = {};
      tx.objectStore = () => ({
        get(id) { return respond(records.get(id)); },
        put(record, id) { return respond(id, () => records.set(id, record)); },
        delete(id) { return respond(undefined, () => records.delete(id)); }
      });
      function respond(value, action = () => {}) {
        const req = {result:value};
        queueMicrotask(() => {
          action();
          tx.oncomplete?.();
        });
        return req;
      }
      return tx;
    }
  };
  const indexedDB = {
    open() {
      const req = {result:db};
      queueMicrotask(() => { if (!installed) req.onupgradeneeded?.(); req.onsuccess?.(); });
      return req;
    }
  };
  const navigator = {onLine:true, serviceWorker:{controller:{}}, storage:{persist:async()=>false},
    locks:{request:async (_name, operation) => operation()}};
  let shell = true;
  const caches = {open:async()=>({match:async()=>shell ? {ok:true} : null})};
  const sandbox = {
    crypto:webcrypto, indexedDB, caches, navigator, TextEncoder, TextDecoder,
    btoa:value=>Buffer.from(value,'binary').toString('base64'),
    atob:value=>Buffer.from(value,'base64').toString('binary'),
    Date, Array, Map, Set, Uint8Array, Promise, console,
    module:{exports:{}}
  };
  sandbox.globalThis=sandbox;
  vm.runInNewContext(script,sandbox,{filename:'offline-trip.js'});
  return {api:sandbox.module.exports, navigator, records, setShell:value=>{shell=value;}};
}

function trip() {
  return {
    public_id:'TEST-LOCAL-TOKEN', status:'active', destination:'טביליסי',
    client_name:'SECRET CUSTOMER', client_phone:'SECRET PHONE', booking_number:'SECRET BOOKING',
    start_date:'2026-11-20', end_date:'2026-11-26', language:'he',
    hotel_name:'Hotel Example', outbound_flight:'TEST 101',
    documents:[{name:'SECRET DOCUMENT',url:'https://documents.example.test/private.pdf'}],
    itinerary:[{day:'יום 1', day_id:'day-1', day_date:'2026-11-20', activity_id:'activity-1',
      title:'City walk',time:'10:00',description:'Public walk',ticket_purchased:true,
      supplier_reference:{secret:'PRIVATE SUPPLIER'}, document_url:'https://docs.example.test/secret.pdf',
      map_url:'https://maps.example.test/test',image_url:'https://images.example.test/test.jpg'}]
  };
}

test('only approved itinerary presentation fields enter the encrypted flight snapshot', () => {
  const {api}=runtime();
  const projected=api.project(trip(),{business_name:'Perfect Tours',logo_data:'SECRET LOGO'});
  const text=JSON.stringify(projected);
  for (const privateText of ['SECRET CUSTOMER','SECRET PHONE','SECRET BOOKING','SECRET DOCUMENT','PRIVATE SUPPLIER',
    'docs.example','documents.example','images.example','maps.example','SECRET LOGO'])
    assert.equal(text.includes(privateText),false,privateText);
  assert.equal(projected.trip.destination,'טביליסי');
  assert.equal(projected.trip.itinerary[0].title,'City walk');
  assert.equal(projected.trip.documents.length,0);
  assert.throws(()=>api.project({...trip(),status:'draft'},{}),/פורסם/);
});

test('encryption roundtrip opens correct flight itinerary; no plaintext, token or credentials on disk', async () => {
  const {api,records}=runtime();
  const passphrase='FlyingPerfect2026';
  const prepared=await api.save('TEST-LOCAL-TOKEN',trip(),{business_name:'Perfect Tours'},passphrase);
  assert.ok(prepared.savedAt>0);
  assert.equal(records.size,1);
  const [id,record]=[...records][0];
  assert.match(id,/^[a-f0-9]{64}$/);
  const stored=JSON.stringify(record);
  for (const privateText of ['טביליסי','TEST-LOCAL-TOKEN','SECRET CUSTOMER','FlyingPerfect2026','City walk'])
    assert.ok(!stored.includes(privateText),privateText);
  assert.equal(record.version,1);
  const opened=await api.open('TEST-LOCAL-TOKEN',passphrase);
  assert.equal(opened.trip.destination,'טביליסי');
  assert.equal(opened.trip.public_id,'TEST-LOCAL-TOKEN');
  assert.equal(opened.trip.itinerary[0].title,'City walk');
  assert.equal(opened.trip.booking_number,undefined);
  assert.equal(opened.trip.documents.length,0);
  assert.ok((await api.metadata('TEST-LOCAL-TOKEN')).savedAt>0);
  await assert.rejects(api.open('TEST-LOCAL-TOKEN','WrongPassword2026'),/סיסמת הטיסה/);
  await assert.rejects(api.open('another-token',passphrase),/לא הוכן/);
  await api.remove('TEST-LOCAL-TOKEN');
  assert.equal(await api.metadata('TEST-LOCAL-TOKEN'),null);
});

test('flight preparation refuses short passwords, online failure and incomplete shell', async () => {
  const {api,navigator,setShell,records}=runtime();
  await assert.rejects(api.save('TEST-LOCAL-TOKEN',trip(),{},'123456'),/12 תווים/);
  await assert.rejects(api.save('WRONG-TOKEN',trip(),{},'FlyingPerfect2026'),/אינו תואם/);
  setShell(false);
  await assert.rejects(api.save('TEST-LOCAL-TOKEN',trip(),{},'FlyingPerfect2026'),/לא הושלמה/);
  setShell(true);
  navigator.onLine=false;
  await assert.rejects(api.save('TEST-LOCAL-TOKEN',trip(),{},'FlyingPerfect2026'),/צריך אינטרנט/);
  assert.equal(records.size,0);
});

test('records are bound to the specific personal link and expire after 45 days', async () => {
  const {api,records}=runtime();
  await api.save('TEST-LOCAL-TOKEN',trip(),{},'FlyingPerfect2026');
  const record=[...records.values()][0];
  record.savedAt=Date.now()-46*86400000;
  assert.equal((await api.metadata('TEST-LOCAL-TOKEN')).expired,true);
  await assert.rejects(api.open('TEST-LOCAL-TOKEN','FlyingPerfect2026'),/פג תוקף/);
});


test('legacy text itinerary remains readable in airplane mode, without carrying unknown metadata', () => {
  const {api} = runtime();
  const old = trip();
  old.itinerary = [
    'יום 1 · הגעה למלון',
    {day:'יום 2', time:'10:00', title:'סיור ישן', description:'להביא מים', secret_note:'DO NOT STORE'}
  ];
  const copy=api.project(old,{});
  assert.equal(copy.trip.itinerary[0], 'יום 1 · הגעה למלון');
  assert.equal(copy.trip.itinerary[1].title, 'סיור ישן');
  assert.equal(JSON.stringify(copy).includes('DO NOT STORE'),false);
});

test('flight request is encrypted at rest, queued once and never marked server-confirmed', async () => {
  const {api,records,navigator}=runtime();
  const token='TEST-LOCAL-TOKEN', pass='FlyingPerfect2026';
  await api.save(token,trip(),{},pass);
  navigator.onLine=false;
  const input={activity_id:'activity-1',message:'Please change the walking tour',client_request_id:'12345678-1234-1234-1234-123456789abc'};
  const first=await api.queueRequest(token,pass,input);
  assert.equal(first.queued,true);
  assert.equal(first.count,1);
  const again=await api.queueRequest(token,pass,input);
  assert.equal(again.duplicate,true);
  const saved=await api.open(token,pass);
  assert.equal(saved.pending.length,1);
  assert.equal(saved.pending[0].message,input.message);
  const raw=JSON.stringify([...records]);
  assert.equal(raw.includes(input.message),false);
  assert.equal(raw.includes(input.client_request_id),false);
  assert.equal(raw.includes(token),false);
  assert.equal(raw.includes('FlyingPerfect2026'),false);
  await assert.rejects(api.queueRequest(token,pass,{...input,message:'Different request'}),/אותו מזהה/);
  await assert.rejects(api.queueRequest(token,pass,{...input,client_request_id:'bad-id'}),/אינה תקינה/);
  await assert.rejects(api.queueRequest(token,pass,{...input,activity_id:'other',client_request_id:'ffffffff-ffff-ffff-ffff-ffffffffffff'}),/אינה קיימת/);
});

test('re-preparing a trip retains encrypted offline requests, and incorrect password cannot wipe them', async () => {
  const {api}=runtime();
  const token='TEST-LOCAL-TOKEN',pass='FlyingPerfect2026';
  await api.save(token,trip(),{},pass);
  const input={activity_id:'activity-1',message:'Keep the walk for evening',client_request_id:'12345678-1234-1234-1234-123456789abc'};
  await api.queueRequest(token,pass,input);
  await assert.rejects(api.save(token,trip(),{},'DifferentPassword2026'),/סיסמת הטיסה/);
  await api.save(token,trip(),{},pass);
  assert.equal((await api.open(token,pass)).pending.length,1);
});

test('reconnection sends one idempotent UUID and removes only server-confirmed requests', async () => {
  const {api,navigator}=runtime();
  const token='TEST-LOCAL-TOKEN',pass='FlyingPerfect2026';
  await api.save(token,trip(),{},pass);
  const input={activity_id:'activity-1',message:'Please move the walk',client_request_id:'12345678-1234-1234-1234-123456789abc'};
  navigator.onLine=false;
  await api.queueRequest(token,pass,input);
  await assert.rejects(api.syncRequests(token,pass,async()=>{throw Error('Must not send offline');}),/אין חיבור/);
  assert.equal((await api.open(token,pass)).pending.length,1);
  navigator.onLine=true;
  await assert.rejects(api.syncRequests(token,pass,async()=>({version:1,requests:[]})),/לא התקבל אישור/);
  assert.equal((await api.open(token,pass)).pending.length,1);
  let called=0;
  const result=await api.syncRequests(token,pass,async entry=>{
    called++;assert.equal(entry.client_request_id,input.client_request_id);
    return {version:1, requests:[{client_request_id:entry.client_request_id,activity_id:entry.activity_id,request_text:entry.message}]};
  });
  assert.equal(called,1);
  assert.deepEqual({...result},{confirmed:1,remaining:0});
  assert.equal((await api.open(token,pass)).pending.length,0);
  assert.equal((await api.syncRequests(token,pass,async()=>{throw Error('Should not call');})).confirmed,0);
});

test('failed server send leaves request encrypted for safe later retry', async () => {
  const {api}=runtime();
  const token='TEST-LOCAL-TOKEN', pass='FlyingPerfect2026';
  await api.save(token,trip(),{},pass);
  const input={activity_id:'activity-1',message:'Please change',client_request_id:'12345678-1234-1234-1234-123456789abc'};
  await api.queueRequest(token,pass,input);
  await assert.rejects(api.syncRequests(token,pass,async()=>{throw Error('Network unreachable');}),/Network unreachable/);
  assert.equal((await api.open(token,pass)).pending.length,1);
});
