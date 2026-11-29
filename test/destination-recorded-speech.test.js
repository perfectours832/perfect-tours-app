'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {webcrypto} = require('node:crypto');
const Catalog = require('../destination-recordings');
// Keep playback lifecycle tests independent of additions to the real library.
// Full catalogue coverage and newly generated locales are tested separately.
const initialUrls = new Set(['/assets/audio/ka-GE/no.wav', '/assets/audio/ru-RU/no.ogg',
  ...['hello', 'good-morning', 'goodbye', 'please', 'yes', 'no'].map(id => `/assets/audio/en-US/${id}.ogg`)]);
const Registry = Catalog.create(Catalog.entries.filter(entry => initialUrls.has(entry.url)));
const DeviceSpeech = require('../destination-speech');
const RecordedSpeech = require('../destination-recorded-speech');
const phrase = {id:'no',native:'არა',languageCode:'ka'};
const options = {languageCode:'ka',locale:'ka-GE'};

function runtime({voices = [], playError = null, cache = null, cacheWait = null} = {}) {
  const audios = [], utterances = [], timers = new Map(), revoked = [], created = [], cacheReads = [], cacheDeletes = [];
  let sequence = 0, cancels = 0;
  const platform = {
    DestinationRecordings:Registry, DestinationSpeech:DeviceSpeech,
    crypto:webcrypto,
    Audio:class {
      constructor() {this.playCount=0;this.pauseCount=0;audios.push(this);}
      play() {this.playCount++;return playError ? Promise.reject(playError) : Promise.resolve();}
      pause() {this.pauseCount++;}
      removeAttribute(name) {if(name==='src')this.src='';}
      load() {}
    },
    speechSynthesis:{
      getVoices:()=>voices,speak:u=>utterances.push(u),cancel(){cancels++;},
      addEventListener(){},removeEventListener(){}
    },
    SpeechSynthesisUtterance:class {constructor(text){this.text=text;}},
    setTimeout(fn,delay) {const id=++sequence;timers.set(id,{fn,delay});return id;},
    clearTimeout(id) {timers.delete(id);},
    URL:{
      createObjectURL(blob) {created.push(blob);return 'blob:synthetic-recording-'+created.length;},
      revokeObjectURL(url) {revoked.push(url);}
    }
  };
  if(cache || cacheWait)platform.caches={
    async has(name) {assert.equal(name,RecordedSpeech.AUDIO_CACHE);return true;},
    async open(name) {
      assert.equal(name,RecordedSpeech.AUDIO_CACHE);
      return {
        async match(url) {cacheReads.push(url);if(cacheWait)await cacheWait;return cache?.clone();},
        async delete(url) {cacheDeletes.push(url);return true;}
      };
    }
  };
  return {platform,audios,utterances,timers,created,revoked,cacheReads,cacheDeletes,
    get cancels(){return cancels;},
    expire(delay) {const timer=[...timers].find(([,value])=>value.delay===delay);assert.ok(timer,'timer '+delay);timers.delete(timer[0]);timer[1].fn();}
  };
}

async function until(predicate) {
  const deadline = Date.now()+1000;
  while(!predicate()) {
    assert.ok(Date.now()<deadline,'asynchronous media preparation completed');
    await new Promise(setImmediate);
  }
}

function controller(t,device,extra={}) {
  const c=RecordedSpeech.create({...options,...extra},device.platform);
  t.after(()=>c.destroy());
  return c;
}

test('recording lookup requires exact text, matching language/locale, and approved dialect; URLs cannot grant support',()=>{
  assert.equal(Registry.find(phrase,options)?.id,'no');
  assert.equal(Registry.find({...phrase,native:'არა '},options),null);
  assert.equal(Registry.find({...phrase,id:'yes'},options),null);
  assert.equal(Registry.find({...phrase,languageCode:'en'},options),null);
  assert.equal(Registry.find(phrase,{languageCode:'en',locale:'en-US'}),null);
  assert.equal(Registry.find(phrase,{...options,locale:'ka-XX'}),null);
  assert.equal(Registry.find(phrase,{...options,allowedVoiceLocales:['en-US']}),null);
  assert.equal(Registry.find(phrase,{...options,allowedVoiceLocales:['ka-GE']})?.id,'no');
  assert.equal(Registry.find({native:'missing',audioUrl:'https://example.test/fake.wav',audioReviewed:true},options),null);
  assert.equal(Registry.listForPhrases([phrase,phrase,{id:'hello',native:'გამარჯობა'}],options).length,1);
  assert.ok(Object.isFrozen(Registry.entries));
  assert.ok(Registry.entries.every(Object.isFrozen));
  assert.equal(Registry.entries[0].sourceVerified,true);
  assert.equal(Registry.entries[0].nativeReview,false,'source transcript verification is not native review');
});

test('registered recording works without a Georgian device voice and confirms only actual playing plus ended',async t=>{
  const r=runtime({voices:[{lang:'en-US',name:'English default',default:true}]});
  const changes=[];
  const c=controller(t,r,{onChange:state=>changes.push(state.phase)});
  assert.equal(c.available,true);
  assert.equal(c.supports(phrase),true);
  assert.equal(c.supports({id:'hello',native:'გამარჯობა',languageCode:'ka'}),false);
  const playing=c.speak(phrase);
  await until(()=>r.audios[0]?.playCount);
  assert.equal(r.audios[0].src,Registry.entries[0].url);
  assert.equal(r.utterances.length,0,'English default never pronounces Georgian');
  assert.equal(c.busy,true);
  assert.equal(c.status.phase,'preparing','a resolved play() promise alone is not a start event');
  r.audios[0].onplaying();
  assert.equal(c.status.phase,'speaking');
  r.audios[0].onended();
  assert.deepEqual(await playing,{ok:true});
  assert.equal(c.busy,false);
  assert.equal(r.timers.size,0);
  assert.deepEqual(changes,['preparing','speaking','idle']);
});

test('English US and Russian clips bind only their explicitly recorded text and locale',()=>{
  const english=Registry.entries.filter(entry=>entry.locale==='en-US');
  assert.equal(english.length,6);
  for(const entry of english) {
    const item={id:entry.id,native:entry.native,languageCode:'en'};
    assert.equal(Registry.find(item,{languageCode:'en',locale:'en-US'}),entry);
    assert.equal(Registry.find(item,{languageCode:'en',locale:'en-GB'}),null);
    assert.equal(Registry.find({...item,native:item.native.toLowerCase()},
      {languageCode:'en',locale:'en-US'}),null,'no blanket case normalization');
  }
  const ru={languageCode:'ru',locale:'ru-RU'};
  assert.equal(Registry.find({id:'no',native:'нет'},ru)?.sourceText,'нет');
  assert.equal(Registry.find({id:'no',native:'Нет'},ru)?.sourceText,'нет');
  assert.equal(Registry.find({id:'no',native:'НЕТ'},ru),null,'only individually documented variants');
  assert.equal(Registry.listForPhrases([{id:'no',native:'Нет'},{id:'no',native:'нет'}],ru).length,1);
  assert.equal(new Set(Registry.entries.map(entry=>entry.url)).size,8);
});

test('end without start, playback rejection, network errors and timeouts never report success',async t=>{
  const ended=runtime(),ce=controller(t,ended);
  const ep=ce.speak(phrase);await until(()=>ended.audios[0]?.playCount);
  ended.audios[0].onended();
  assert.deepEqual(await ep,{ok:false,reason:'not-started'});
  const denied=runtime({playError:Object.assign(new Error('blocked'),{name:'NotAllowedError'})});
  assert.deepEqual(await controller(t,denied).speak(phrase),{ok:false,reason:'not-allowed'});
  const failed=runtime(),cf=controller(t,failed);
  const fp=cf.speak(phrase);await until(()=>failed.audios[0]?.playCount);failed.audios[0].onerror();
  assert.deepEqual(await fp,{ok:false,reason:'audio-error'});
  for(const delay of [8000,20000]) {
    const timed=runtime(),ct=controller(t,timed);
    const tp=ct.speak(phrase);await until(()=>timed.audios[0]?.playCount);
    if(delay===20000)timed.audios[0].onplaying();
    timed.expire(delay);
    assert.deepEqual(await tp,{ok:false,reason:'timeout'});
    assert.ok(timed.audios[0].pauseCount>0);
  }
});

test('stop, replay and destroy cancel owned playback and stale events cannot finish another phrase',async t=>{
  const r=runtime(),c=controller(t,r);
  const first=c.speak(phrase);await until(()=>r.audios[0]?.playCount);
  r.audios[0].onplaying();const stale=r.audios[0].onended;
  const second=c.speak(phrase);await until(()=>r.audios[1]?.playCount);
  assert.deepEqual(await first,{ok:false,reason:'cancelled'});
  stale();assert.equal(c.busy,true);
  c.stop();assert.deepEqual(await second,{ok:false,reason:'cancelled'});
  const third=c.speak(phrase);await until(()=>r.audios[2]?.playCount);
  c.destroy();assert.deepEqual(await third,{ok:false,reason:'cancelled'});
  assert.equal(c.status.phase,'destroyed');assert.equal(c.available,false);
  assert.equal(c.supports(phrase),false);
  assert.deepEqual(await c.speak(phrase),{ok:false,reason:'destroyed'});
});

test('recording and matching device TTS cancel one another without losing existing voice safeguards',async t=>{
  const r=runtime({voices:[{lang:'ka-GE',name:'Synthetic Georgian'}]});
  const c=controller(t,r);
  const clip=c.speak(phrase);await until(()=>r.audios[0]?.playCount);
  const spoken=c.speak({id:'hello',native:'გამარჯობა',languageCode:'ka'});
  assert.deepEqual(await clip,{ok:false,reason:'cancelled'});
  assert.equal(r.utterances[0].text,'გამარჯობა');
  assert.equal(r.utterances[0].lang,'ka-GE');
  r.utterances[0].onstart();
  const nextClip=c.speak(phrase);await until(()=>r.audios[1]?.playCount);
  assert.deepEqual(await spoken,{ok:false,reason:'cancelled'});
  assert.equal(r.cancels,1);
  r.audios[1].onplaying();r.audios[1].onended();
  assert.deepEqual(await nextClip,{ok:true});
});

test('another recorded controller on the same page cancels the prior clip',async t=>{
  const r=runtime(),a=controller(t,r),b=controller(t,r);
  const first=a.speak(phrase);await until(()=>r.audios[0]?.playCount);
  const second=b.speak(phrase);await until(()=>r.audios[1]?.playCount);
  assert.deepEqual(await first,{ok:false,reason:'cancelled'});
  assert.equal(a.busy,false);assert.equal(b.busy,true);
  b.stop();assert.deepEqual(await second,{ok:false,reason:'cancelled'});
});

test('a canceled device promise cannot release a newer recording owned by that controller',async t=>{
  const r=runtime({voices:[{lang:'ka-GE',name:'Synthetic Georgian'}]});
  const a=controller(t,r),b=controller(t,r);
  const spoken=a.speak({id:'hello',native:'გამარჯობა',languageCode:'ka'});
  r.utterances[0].onstart();
  const firstClip=a.speak(phrase);
  assert.deepEqual(await spoken,{ok:false,reason:'cancelled'});
  await until(()=>r.audios[0]?.playCount);
  const secondClip=b.speak(phrase);
  await until(()=>r.audios[1]?.playCount);
  assert.deepEqual(await firstClip,{ok:false,reason:'cancelled'});
  b.stop();assert.deepEqual(await secondClip,{ok:false,reason:'cancelled'});
});

test('a cached recording is hash-checked, played as a blob and revoked at completion',async t=>{
  const data=fs.readFileSync(path.join(__dirname,'..','assets/audio/ka-GE/no.wav'));
  const r=runtime({cache:new Response(data,{headers:{'Content-Type':'audio/wav'}})});
  const c=controller(t,r),playing=c.speak(phrase);
  await until(()=>r.audios[0]?.playCount);
  assert.equal(r.audios[0].src,'blob:synthetic-recording-1');
  assert.deepEqual(r.cacheReads,[Registry.entries[0].url]);
  r.audios[0].onplaying();r.audios[0].onended();
  assert.deepEqual(await playing,{ok:true});
  assert.deepEqual(r.revoked,['blob:synthetic-recording-1']);
});

test('a verified OGG served as application/ogg stays cached and plays offline as a blob',async t=>{
  const clip=Registry.entries.find(entry=>entry.locale==='en-US'&&entry.id==='hello');
  const data=fs.readFileSync(path.join(__dirname,'..',clip.url));
  const r=runtime({cache:new Response(data,{headers:{'Content-Type':'application/ogg'}})});
  const c=RecordedSpeech.create({languageCode:'en',locale:'en-US'},r.platform);
  t.after(()=>c.destroy());
  const playing=c.speak({id:clip.id,native:clip.native,languageCode:'en'});
  await until(()=>r.audios[0]?.playCount);
  assert.equal(r.audios[0].src,'blob:synthetic-recording-1',
    'the cached OGG is usable without an original URL network request');
  assert.deepEqual(r.cacheDeletes,[],'valid application/ogg is preserved in the public audio cache');
  r.audios[0].onplaying();r.audios[0].onended();
  assert.deepEqual(await playing,{ok:true});
  assert.deepEqual(r.revoked,['blob:synthetic-recording-1']);
});

test('application/ogg does not bypass media type validation for a WAV recording',async t=>{
  const data=fs.readFileSync(path.join(__dirname,'..','assets/audio/ka-GE/no.wav'));
  const r=runtime({cache:new Response(data,{headers:{'Content-Type':'application/ogg'}})});
  const c=controller(t,r),playing=c.speak(phrase);
  await until(()=>r.audios[0]?.playCount);
  assert.equal(r.created.length,0);
  assert.deepEqual(r.cacheDeletes,[Registry.entries[0].url]);
  c.stop();assert.deepEqual(await playing,{ok:false,reason:'cancelled'});
});

test('an old same-size cache entry with the wrong hash is never played as the verified clip',async t=>{
  const wrong=Buffer.alloc(Registry.entries[0].byteLength,0);
  const r=runtime({cache:new Response(wrong,{headers:{'Content-Type':'audio/wav'}})});
  const c=controller(t,r),playing=c.speak(phrase);
  await until(()=>r.audios[0]?.playCount);
  assert.equal(r.audios[0].src,Registry.entries[0].url);
  assert.equal(r.created.length,0);
  assert.deepEqual(r.cacheDeletes,[Registry.entries[0].url],
    'offline worker cannot return the rejected cached recording on URL fallback');
  c.stop();assert.deepEqual(await playing,{ok:false,reason:'cancelled'});
});

test('cancel during an asynchronous cache read cannot start late audio or leak an object URL',async t=>{
  let release;
  const waiting=new Promise(resolve=>{release=resolve;});
  const r=runtime({cacheWait:waiting});const c=controller(t,r);
  const playing=c.speak(phrase);await until(()=>r.cacheReads.length);
  c.stop();assert.deepEqual(await playing,{ok:false,reason:'cancelled'});
  release();await new Promise(setImmediate);
  assert.equal(r.audios[0].playCount,0);assert.equal(r.created.length,0);
});

test('a UI callback that closes the guide during preparation prevents media playback',async t=>{
  const r=runtime();let c;
  c=controller(t,r,{onChange:state=>{if(state.phase==='preparing')c.destroy();}});
  assert.deepEqual(await c.speak(phrase),{ok:false,reason:'cancelled'});
  await new Promise(setImmediate);
  assert.equal(r.audios[0].playCount,0);
});
