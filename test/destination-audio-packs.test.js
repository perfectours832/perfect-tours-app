'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {webcrypto,createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Packs=require('../destination-audio-packs');
const Recordings=require('../destination-recordings');
const origin='https://public.example.test';
const bytes=Buffer.from('synthetic audio bytes; no pronunciation is claimed');
const clip={id:'no',native:'არა',languageCode:'ka',locale:'ka-GE',url:'/assets/audio/ka-GE/no.wav',
  sourceVerified:true,byteLength:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
const selection={countryCode:'GE',languageCode:'ka',locale:'ka-GE',phrases:[{id:'no',native:'არა'},{id:'yes',native:'დიახ'}]};
const config={version:'test-1',shellCache:'perfect-tours-phrase-shell-v1',audioCache:'perfect-tours-phrase-audio-v1',packsCache:'perfect-tours-phrase-packs-v1',scope:'/offline-dictionary/',worker:'/offline-dictionary/sw.js',shell:['/offline-dictionary/index.html','/offline-dictionary/app.js','/offline-dictionary/style.css']};
function harness(recordings=[clip]){
 const stores=new Map(),requests=[],registrations=[];let broken='',wrongBytes=false,quota=false;
 const absolute=value=>new URL(typeof value==='string'?value:value.url,origin).href;
 const caches={async open(name){if(!stores.has(name))stores.set(name,new Map());const store=stores.get(name);return{
  async match(key){return store.get(absolute(key))?.clone();},
  async put(key,value){if(quota)throw new Error('Synthetic quota exceeded');store.set(absolute(key),value.clone());},
  async delete(key){return store.delete(absolute(key));},async keys(){return [...store.keys()].map(url=>new Request(url));}
 }},async delete(name){return stores.delete(name)}};
 const registry=Recordings.create(recordings);
 const platform={location:{origin},caches,crypto:webcrypto,Response,isSecureContext:true,setTimeout,clearTimeout,
  navigator:{serviceWorker:{async register(url,options){registrations.push({url,options});return{active:{}};}}},
  async fetch(url,options){requests.push({url,options});if(url.endsWith(broken)&&broken)return new Response('Missing',{status:404});
   const audio=url.endsWith('.wav');return new Response(audio?(wrongBytes?Buffer.from('wrong'):bytes):url.endsWith('.html')?'<!doctype html>PUBLIC':'/* public */',
    {headers:{'Content-Type':audio?'audio/wav':url.endsWith('.html')?'text/html':url.endsWith('.css')?'text/css':'application/javascript'}});
  }};
 return{api:Packs.create(platform,registry,config),platform,stores,requests,registrations,
  set broken(value){broken=value},set wrongBytes(value){wrongBytes=value},set quota(value){quota=value}};
}

test('only exact, verified recordings are downloaded; metadata contains no trip data or tokens',async()=>{
 const h=harness(),progress=[];
 const before=await h.api.status(selection);assert.equal(before.available,1);assert.equal(before.total,2);assert.equal(before.ready,false);
 const after=await h.api.download({...selection,trip:'DO-NOT-STORE-THIS',token:'PRIVATE-TEST-ONLY'},{onProgress:p=>progress.push(p)});
 assert.equal(after.ready,true);assert.equal(after.downloaded,1);assert.equal(after.available,1);assert.equal(after.total,2);
 assert.deepEqual(h.registrations,[{url:'/offline-dictionary/sw.js',options:{scope:'/offline-dictionary/'}}]);
 assert.equal(progress.at(-1).completed,4);
 for(const request of h.requests){assert.equal(request.options.credentials,'omit');assert.equal(request.options.referrerPolicy,'no-referrer');assert.equal(request.options.redirect,'error');assert.ok(!request.url.includes('?'));}
 const metadata=await h.api.list();assert.equal(metadata.length,1);assert.equal(metadata[0].countryCode,'GE');assert.doesNotMatch(JSON.stringify(metadata),/DO-NOT-STORE|PRIVATE|token|trip/i);
 assert.deepEqual(metadata[0].files,[clip.url]);
});

test('a failed file download never marks the pack ready and a later retry completes',async()=>{
 const h=harness();h.broken='.wav';await assert.rejects(h.api.download(selection),/could not be downloaded/);
 assert.equal((await h.api.status(selection)).ready,false);assert.deepEqual(await h.api.list(),[]);
 h.broken='';assert.equal((await h.api.download(selection)).ready,true);
});

test('updating the shared dictionary for Thailand keeps a previously saved Greek pack playable', async () => {
  const greek = {...clip, languageCode:'el', locale:'el-GR', native:'όχι', url:'/assets/audio/el/no.wav'};
  const thai = {...clip, languageCode:'th', locale:'th-TH', native:'ไม่', url:'/assets/audio/th/no.wav'};
  const input = (countryCode, recording) => ({
    countryCode, languageCode:recording.languageCode, locale:recording.locale,
    phrases:[{id:'no', native:recording.native}]
  });
  const gr = input('GR', greek), th = input('TH', thai);
  const h = harness([greek, thai]);
  await h.api.download(gr);
  const updated = Packs.create(h.platform, Recordings.create([greek, thai]), {...config, version:'test-2'});
  await updated.download(th);
  assert.deepEqual((await updated.list()).map(pack => pack.countryCode), ['GR','TH']);
  assert.equal((await updated.status(gr)).ready, false, 'online preparation must refresh the previous release');
  assert.equal((await updated.status(gr,{forPlayback:true})).ready, true);
  h.broken = '.js';
  await assert.rejects(updated.download(gr), /could not be downloaded/);
  assert.equal((await updated.status(gr,{forPlayback:true})).ready, true, 'a failed refresh keeps the saved pack');
  h.stores.get(config.audioCache).delete(origin + greek.url);
  assert.equal((await updated.status(gr,{forPlayback:true})).ready, false);
  h.broken = '';
  assert.equal((await updated.download(gr)).ready, true);
  assert.equal((await updated.list()).find(pack => pack.countryCode === 'GR').version, 'test-2');
});

test('several exact rows can share one verified download while an unbound row stays unavailable', async () => {
  const shared = {...clip, languageCode: 'th', locale: 'th-TH', native: 'สวัสดี', url: '/assets/audio/th/shared.wav'};
  const ids = ['hello', 'good_evening', 'goodbye'];
  const h = harness(ids.map(id => ({...shared, id})));
  const input = {countryCode: 'TH', languageCode: 'th', locale: 'th-TH',
    phrases: [...ids, 'unbound'].map(id => ({id, native: shared.native}))};
  const before = await h.api.status(input);
  assert.equal(before.total, 4);
  assert.equal(before.available, 3);
  assert.equal(before.downloaded, 0);
  const after = await h.api.download(input);
  assert.equal(after.ready, true);
  assert.equal(after.downloaded, 3);
  assert.equal(h.requests.filter(request => request.url === origin + shared.url).length, 1);
  assert.deepEqual((await h.api.list())[0].files, [shared.url]);
  h.stores.get(config.audioCache).delete(origin + shared.url);
  const evicted = await h.api.status(input);
  assert.equal(evicted.downloaded, 0);
  assert.equal(evicted.ready, false);

  const conflicting = harness([
    {...shared, id: 'hello'},
    {...shared, id: 'good_evening', sha256: 'f'.repeat(64)}
  ]);
  await assert.rejects(conflicting.api.download(input), /invalid-recording/);
  assert.equal(conflicting.requests.length, 0);
});

test('a pending dictionary worker update activates before a new pack can be marked ready',async()=>{
 const h=harness();let stateChanged;
 const worker={state:'installing',addEventListener(type,listener){assert.equal(type,'statechange');stateChanged=listener;},removeEventListener(){}};
 h.platform.navigator.serviceWorker.register=async()=>({active:{state:'activated'},installing:worker});
 const downloading=h.api.download(selection);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(h.requests.length,0,'An old active worker cannot stand in for the pending update');
 assert.equal((await h.api.status(selection)).ready,false);
 worker.state='activated';stateChanged();
 assert.equal((await downloading).ready,true);
});

test('recording bytes and SHA-256 are verified before storage, including subsequent corruption checks',async()=>{
 const h=harness();h.wrongBytes=true;await assert.rejects(h.api.download(selection),/file check/);
 assert.equal((await h.api.status(selection)).downloaded,0);assert.deepEqual(await h.api.list(),[]);
 h.wrongBytes=false;await h.api.download(selection);
 h.stores.get(config.audioCache).set(origin+clip.url,new Response(Buffer.from('bad'),{headers:{'Content-Type':'audio/wav'}}));
 const result=await h.api.status(selection);assert.equal(result.ready,false);assert.equal(result.downloaded,0);
});

test('HTML in place of a script, quota errors and cancellation are reported without a success marker',async()=>{
 const h=harness(),realFetch=h.platform.fetch;
 h.platform.fetch=async(url,options)=>url.endsWith('.js')?new Response('<html>wrong page</html>',{headers:{'Content-Type':'text/html'}}):realFetch(url,options);
 await assert.rejects(h.api.download(selection),/unexpected format/);assert.deepEqual(await h.api.list(),[]);
 h.platform.fetch=realFetch;h.quota=true;await assert.rejects(h.api.download(selection),/quota/i);assert.deepEqual(await h.api.list(),[]);
 h.quota=false;const c=new AbortController();c.abort();await assert.rejects(h.api.download(selection,{signal:c.signal}),/cancelled/);assert.deepEqual(await h.api.list(),[]);
});

test('removal keeps shared recordings needed by another saved public dictionary',async()=>{
 const h=harness();await h.api.download(selection);await h.api.download({...selection,countryCode:'US'});
 assert.equal((await h.api.remove(selection)).installed,false);
 assert.equal((await h.api.status({...selection,countryCode:'US'})).ready,true);
 assert.equal(h.stores.get(config.audioCache).has(origin+clip.url),true);
 await h.api.remove({...selection,countryCode:'US'});assert.deepEqual(await h.api.list(),[]);
 assert.equal(h.stores.get(config.audioCache).has(origin+clip.url),false);assert.equal(h.stores.has(config.shellCache),false);
});

test('deleting during a silent save waits for the in-flight write then removes the completed pack',async()=>{
 const h=harness(),originalFetch=h.platform.fetch;
 let unblock,started;
 const gate=new Promise(resolve=>{unblock=resolve});
 const first=new Promise(resolve=>{started=resolve});
 let once=false;
 h.platform.fetch=async(...args)=>{
  if(!once){once=true;started();await gate;}
  return originalFetch(...args);
 };
 const download=h.api.download(selection);
 await first;
 const remove=h.api.remove(selection);
 unblock();
 assert.equal((await download).ready,true);
 const removed=await remove;
 assert.equal(removed.installed,false);
 assert.deepEqual(await h.api.list(),[]);
});

test('invalid destinations, private-looking paths and dictionaries without a recording are rejected',async()=>{
 const h=harness();await assert.rejects(h.api.download({...selection,countryCode:'GE?trip=PRIVATE'}),/Invalid/);
 await assert.rejects(h.api.download({...selection,languageCode:'ka/../../secret'}),/Invalid/);
 await assert.rejects(h.api.download({...selection,phrases:[{native:'unrecorded'}]}),/No recordings/);
 assert.deepEqual(h.requests,[]);
 const unsupported=Packs.create({...h.platform,navigator:{}},{entries:[],listForPhrases:()=>[]},config);
 assert.equal((await unsupported.status(selection)).supported,false);await assert.rejects(unsupported.download(selection),/not supported/);
});

test('missing shell assets prevent ready state even if audio remains cached',async()=>{
 const h=harness();await h.api.download(selection);h.stores.get(config.shellCache).delete(origin+config.shell[0]);
 const state=await h.api.status(selection);assert.equal(state.downloaded,1);assert.equal(state.installed,true);assert.equal(state.ready,false);
});

test('the separate worker intercepts public allowlisted paths only and supports media byte ranges',async()=>{
 const listeners=new Map(),stores=new Map();
 const caches={async open(name){return{async match(url){return stores.get(name+':'+url)?.clone()}}}};
 const self={location:{origin},DestinationAudioConfig:config,DestinationRecordings:{entries:[clip]},
  addEventListener:(event,fn)=>listeners.set(event,fn),skipWaiting:async()=>{},clients:{claim:async()=>{}}};
 const context=vm.createContext({self,caches,URL,Response,Headers,Set,Number,importScripts(){},fetch:async()=>{throw Error('Synthetic offline')}});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../offline-dictionary/sw.js'),'utf8'),context);
 const request=(url,options={})=>{let response;listeners.get('fetch')({request:new Request(new URL(url,origin),options),respondWith(value){response=value}});return response};
 for(const url of ['/?trip=PRIVATE','/index.html','/app.js','/.netlify/functions/app-manifest?trip=PRIVATE','https://private.supabase.co/rest/v1/trips','/docs/ticket.pdf','/offline-dictionary/index.html?trip=PRIVATE'])assert.equal(request(url),undefined,url);
 stores.set(config.shellCache+':'+origin+'/offline-dictionary/index.html',new Response('PUBLIC DICTIONARY'));
 assert.equal(await(await request('/offline-dictionary/')).text(),'PUBLIC DICTIONARY');
 stores.set(config.audioCache+':'+origin+clip.url,new Response(bytes,{headers:{'Content-Type':'audio/wav'}}));
 const partial=await request(clip.url,{headers:{Range:'bytes=0-9'}});assert.equal(partial.status,206);assert.equal((await partial.arrayBuffer()).byteLength,10);
 assert.equal(partial.headers.get('Content-Range'),`bytes 0-9/${bytes.length}`);
 const invalid=await request(clip.url,{headers:{Range:'bytes=99999-'}});assert.equal(invalid.status,416);
 const suffix=await request(clip.url,{headers:{Range:'bytes=-5'}});assert.equal(suffix.status,206);
 assert.equal(suffix.headers.get('Content-Range'),`bytes ${bytes.length-5}-${bytes.length-1}/${bytes.length}`);
 assert.deepEqual(Buffer.from(await suffix.arrayBuffer()),bytes.subarray(bytes.length-5));
 const zero=await request(clip.url,{headers:{Range:'bytes=-0'}});assert.equal(zero.status,416);
 const malformed=await request(clip.url,{headers:{Range:'bytes=not-a-range'}});assert.equal(malformed.status,200);
 assert.deepEqual(Buffer.from(await malformed.arrayBuffer()),bytes);
});
