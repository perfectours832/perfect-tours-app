'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {webcrypto}=require('node:crypto');
const script=fs.readFileSync(path.join(__dirname,'..','auto-offline.js'),'utf8');
function fixture(){
  const rows=new Map(); let schema=false;
  const db={
    objectStoreNames:{contains:()=>schema},
    createObjectStore(){schema=true;},
    close(){},
    transaction(){
      const tx={};
      const respond=(value,fn=()=>{})=>{
        const req={result:value};
        queueMicrotask(()=>{fn();tx.oncomplete?.();});
        return req;
      };
      tx.objectStore=()=>({
        get:key=>respond(rows.get(key)),
        put:(value,key)=>respond(key,()=>rows.set(key,value)),
        delete:key=>respond(undefined,()=>rows.delete(key))
      });
      return tx;
    }
  };
  const indexedDB={open(){
    const req={result:db};
    queueMicrotask(()=>{if(!schema)req.onupgradeneeded?.();req.onsuccess?.();});
    return req;
  }};
  let shell=true;
  const caches={open:async()=>({match:async()=>shell?{ok:true}:null})};
  const sw={controller:{},ready:Promise.resolve({active:true}),
    addEventListener(){},removeEventListener(){}};
  const navigator={onLine:true,serviceWorker:sw};
  const global={crypto:webcrypto,indexedDB,caches,navigator,TextEncoder,
    module:{exports:{}},Uint8Array,Date,Array,Map,Set,Promise,console,TextDecoder,URL};
  global.globalThis=global;
  vm.runInNewContext(script,global,{filename:'auto-offline.js'});
  return {api:global.module.exports,root:global,rows,navigator,setShell:value=>{shell=value;}};
}
const trip=()=>({
  public_id:'SYNTHETIC-CLIENT-TOKEN',status:'active',destination:'טביליסי',
  language:'he',start_date:'2026-11-21',end_date:'2026-11-26',
  client_name:'PRIVATE CUSTOMER',booking_number:'SECRET-PNR',partner_name:'SECRET SPOUSE',
  hotel_name:'PRIVATE HOTEL',hotel_map:'https://private-hotel.test',
  outbound_flight:'SECRET FLIGHT 123',return_flight:'SECRET RETURN',
  welcome_message:'Welcome PRIVATE CUSTOMER',
  documents:[{name:'PRIVATE BOARDING PASS',url:'https://documents.test/private.pdf'}],
  itinerary:[
    {day:'יום 1',day_id:'day-1',day_date:'2026-11-21',activity_id:'activity-1',
      time:'11:00',title:'העיר העתיקה',description:'מרכז העיר\nמספר הזמנה 123ABC\ninfo@example.test\n+972-50-123-4567\nללכת ברגל',
      image_url:'https://images.test/private-photo.jpg',document_url:'https://documents.test/ticket.pdf',
      supplier_reference:{private:'secret'},address:'כתובת ציבורית'}
  ]
});
test('automatic projection contains destination knowledge but never private booking/document fields',()=>{
  const {api}=fixture();const data=api.project(trip(),{business_name:'Perfect Tours',logo_data:'SECRET_LOGO'});
  assert.equal(data.trip.destination,'טביליסי');
  assert.equal(data.trip.itinerary[0].title,'העיר העתיקה');
  assert.equal(data.trip.itinerary[0].address,'כתובת ציבורית');
  assert.equal(data.trip.documents.length,0);
  for(const key of ['client_name','partner_name','booking_number','hotel_name','outbound_flight','return_flight','welcome_message','hotel_map'])
    assert.equal(Object.hasOwn(data.trip,key),false,key);
  assert.equal(data.trip.itinerary[0].description.includes('ללכת ברגל'),true);
  const raw=JSON.stringify(data);
  for(const forbidden of ['PRIVATE CUSTOMER','SECRET-PNR','PRIVATE HOTEL','SECRET FLIGHT','PRIVATE BOARDING PASS',
    'documents.test','images.test','123ABC','info@example.test','SECRET_LOGO','+972-50-123-4567','supplier_reference'])
    assert.equal(raw.includes(forbidden),false,forbidden);
});
test('public agent contact survives offline redaction while customer details stay excluded', async()=>{
  const {api,rows,navigator}=fixture();
  const agency={
    business_name:'Perfect Tours',contact_phone:'03-555-1212',
    whatsapp_phone:'+972 58 328 3262',email:'office@example.com',
    website:'https://perfecttours.co.il/contact',
    logo_data:'data:image/png;base64,DO-NOT-PERSIST',
    private_note:'SECRET CUSTOMER DATA'
  };
  const projected=api.project(trip(),agency);
  assert.deepEqual(Object.keys(projected.settings).sort(),
    ['business_name','contact_phone','email','website','whatsapp_phone']);
  assert.equal(projected.settings.contact_phone,agency.contact_phone);
  assert.equal(projected.settings.whatsapp_phone,agency.whatsapp_phone);
  assert.equal(projected.settings.email,agency.email);
  assert.equal(projected.settings.website,agency.website);
  await api.save(trip().public_id,trip(),agency);
  navigator.onLine=false;
  const result=await api.open(trip().public_id);
  assert.equal(result.settings.contact_phone,agency.contact_phone);
  assert.equal(result.settings.email,agency.email);
  assert.equal(result.settings.website,agency.website);
  assert.equal(result.trip.booking_number,undefined);
  const raw=JSON.stringify([...rows]);
  assert.ok(!raw.includes('office@example.com'),'Contact is encrypted at rest');
  assert.ok(!raw.includes('SECRET CUSTOMER DATA'),'Private agency notes are never retained');
});
test('unsafe agency contacts cannot be embedded in offline itinerary',()=>{
  const {api}=fixture();
  const payload=api.project(trip(),{
    contact_phone:'0501234567\nמספר הזמנה 1234',
    whatsapp_phone:'javascript:alert(1234567)',
    email:'name@example.com\nextra',
    website:'https://user:secret@company.test/private',
    business_name:'Perfect Tours\nמספר הזמנה 99',
    private_note:'NEVER STORE'
  });
  assert.equal(payload.settings.contact_phone,'');
  assert.equal(payload.settings.whatsapp_phone,'');
  assert.equal(payload.settings.email,'');
  assert.equal(payload.settings.website,'');
  assert.equal(payload.settings.business_name,'Perfect Tours');
  const other=api.project(trip(),{
    website:'javascript:alert(1)',contact_phone:'12345',email:'not-an-email'
  });
  assert.equal(other.settings.website,'');
  assert.equal(other.settings.contact_phone,'');
  assert.equal(other.settings.email,'');
});
test('saving requires no PIN and returns a readable trip without an Internet connection',async()=>{
  const {api,rows,navigator}=fixture();
  const token=trip().public_id;
  await api.save(token,trip(),{business_name:'Perfect Tours'});
  assert.equal(rows.size,1);
  const [id,record]=[...rows][0];
  assert.match(id,/^[a-f0-9]{64}$/);
  assert.equal(record.version,2);
  assert.ok(record.ciphertext instanceof ArrayBuffer, 'The saved itinerary is AES-GCM ciphertext');
  assert.equal(record.data,undefined,'No cleartext route field is stored');
  assert.ok(!JSON.stringify([...rows]).includes('העיר העתיקה'),'Route descriptions are not stored as cleartext');
  assert.ok(!JSON.stringify([...rows]).includes(token),'Personal token is not stored as plaintext');
  navigator.onLine=false;
  const saved=await api.open(token);
  assert.equal(saved.trip.public_id,token);
  assert.equal(saved.trip.destination,'טביליסי');
  assert.equal(saved.trip.itinerary[0].title,'העיר העתיקה');
  assert.equal(saved.trip.booking_number,undefined);
  assert.ok((await api.metadata(token)).savedAt>0);
});
test('revisiting online refreshes knowledge atomically; a missing cache is not pretended ready',async()=>{
  const {api,rows,navigator,setShell}=fixture();
  const token=trip().public_id;
  setShell(false);
  await assert.rejects(api.save(token,trip(),{}),/טרם הוכנו/);
  assert.equal(rows.size,0);
  setShell(true);
  await api.save(token,trip(),{});
  const changed={...trip(),destination:'בטומי',itinerary:[{title:'חוף הים',day:'יום 1',day_date:'2026-11-21'}]};
  await api.save(token,changed,{});
  assert.equal(rows.size,1);
  assert.equal((await api.open(token)).trip.destination,'בטומי');
  navigator.onLine=false;
  await assert.rejects(api.save(token,trip(),{}),/דרוש אינטרנט/);
  assert.equal((await api.open(token)).trip.destination,'בטומי');
});
test('draft and mismatched personal links are never stored, and clearing only removes this auto copy',async()=>{
  const {api,rows}=fixture();
  await assert.rejects(api.save('OTHER',trip(),{}),/אינו תואם/);
  await assert.rejects(api.save(trip().public_id,{...trip(),status:'draft'},{}),/טיול לא פורסם/);
  assert.equal(rows.size,0);
  await assert.rejects(api.open('MISSING'),/טרם נשמר/);
  await api.save(trip().public_id,trip(),{});
  await api.remove(trip().public_id);
  assert.equal((await api.metadata(trip().public_id)),null);
  await assert.rejects(api.open(trip().public_id),/טרם נשמר/);
});
test('automatic preparation reports ready only after verified local storage and shell',async()=>{
  const {api,navigator,setShell}=fixture();const token=trip().public_id;
  const states=[];
  const result=await api.prepare({token,trip:trip(),settings:{},onStatus:state=>states.push(state.phase)});
  assert.equal(result,true);
  assert.deepEqual(states,['saving','ready']);
  navigator.onLine=false;
  assert.equal((await api.open(token)).trip.destination,'טביליסי');
  navigator.onLine=true;setShell(false);
  const failures=[];
  const failed=await api.prepare({token,trip:trip(),settings:{},onStatus:state=>failures.push(state.phase)});
  assert.equal(failed,false);
  assert.deepEqual(failures,['saving','failed']);
});

test('installed PWA upgrading its worker automatically retries and shows readiness without a click',async()=>{
  const {api,root,navigator,setShell}=fixture();
  let onControllerChange=null;
  navigator.serviceWorker.addEventListener=(name,callback)=>{
    if(name==='controllerchange')onControllerChange=callback;
  };
  const host={children:[],replaceChildren(...items){this.children=items;},
    append(...items){this.children.push(...items);for(const item of items)item.isConnected=true;}};
  root.document={
    getElementById:id=>id==='clientOffline'?host:null,
    createElement:tag=>({
      tagName:tag,children:[],dataset:{},textContent:'',isConnected:false,
      append(...items){this.children.push(...items);for(const item of items)item.isConnected=true;},
      setAttribute(){}
    })
  };
  setShell(false);
  api.mountOnline({token:trip().public_id,trip:trip(),settings:{}});
  await new Promise(setImmediate);
  const card=host.children[0];
  assert.ok(card);
  const status=card.children[0];
  assert.equal(status.dataset.autoStatus,'failed');
  assert.equal(typeof onControllerChange,'function');
  setShell(true);
  onControllerChange();
  // Crypto digest and IndexedDB verification are asynchronous. Never assert
  // completion after a single event-loop tick.
  for (let attempt=0; attempt<80 && status.dataset.autoStatus==='saving'; attempt++)
    await new Promise(resolve=>setTimeout(resolve,5));
  assert.equal(status.dataset.autoStatus,'ready');
  assert.ok((await api.metadata(trip().public_id)).savedAt>0);
});

test('encrypted local itinerary rejects modified ciphertext and the wrong link', async()=>{
  const {api,rows}=fixture(), token=trip().public_id;
  await api.save(token,trip(),{});
  await assert.rejects(api.open('OTHER-CLIENT'),/טרם נשמר/);
  const record=[...rows.values()][0], original=new Uint8Array(record.ciphertext);
  const tampered=original.slice();tampered[0]^=1;
  record.ciphertext=tampered.buffer;
  await assert.rejects(api.open(token),/לא ניתן לפענח/);
  record.ciphertext=original.buffer;
  assert.equal((await api.open(token)).trip.itinerary[0].title,'העיר העתיקה');
});
