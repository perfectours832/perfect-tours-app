'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const DestinationSpeech=require('../destination-speech');

const ctx=vm.createContext({});
for(const file of ['destination-hebrew-pronunciation.js','destination-phrase-library.js','destination-guides-data.js','destination-country-reference.js','destination-catalog.js'])
 vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),ctx,{filename:file});

const grounded=[
 ['ch','GU',"Dångkulo na Si Yu'os Ma'åse'"],
 ['ch','MP',"Dångkulo na Si Yu'os Ma'åse'"],
 ['sn','ZW','Ndatenda zvikuru'],
 ['nd','ZW','Ngiyabonga kakhulu']
];

test('source-attested courtesy phrases are complete but use only exact-text Hebrew reading aids',()=>{
 for(const [language,country,native] of grounded){
   const rows=ctx.DestinationPhraseLibrary.lookup(language,country);
   assert.equal(rows.length,13,country+' / '+language);
   const phrase=rows.find(row=>row.id==='thank_you_very_much');
   assert.ok(phrase);
   assert.equal(phrase.native,native);
   assert.match(phrase.pronunciationHe,/[א-ת]/,country+' has approximate Hebrew transcription');
   assert.equal(ctx.DestinationHebrewPronunciation.get(language,phrase.id,native),phrase.pronunciationHe);
   assert.equal(ctx.DestinationHebrewPronunciation.get(language,phrase.id,native+' changed'),'',
     'phonetics must never attach to a different native string');
 }
});

test('country audit retains 58 honest missing slots across 13 combinations',()=>{
 const csv=fs.readFileSync(path.join(__dirname,'..','docs','DICTIONARY-AUDIT-ALL-252-LANGUAGES-2026-11-13.csv'),'utf8');
 const rows=csv.trimEnd().split(/\r?\n/).slice(1).map(r=>r.replace(/^"|"$/g,'').split('","'));
 assert.equal(rows.length,366);
 assert.equal(rows.reduce((n,r)=>n+Number(r[6]),0),4700);
 assert.equal(rows.reduce((n,r)=>n+Number(r[7]),0),4700);
 assert.equal(rows.filter(r=>Number(r[6])<13 || Number(r[7])<13).length,13);
 assert.equal(ctx.DestinationPhraseLibrary.lookup('qu','BO').length,0,'unknown Quechua dialect cannot be fabricated');
 assert.equal(ctx.DestinationPhraseLibrary.lookup('ku','IQ').length,0,'unknown Kurdish dialect cannot be fabricated');
});

test('39-language device playback gate never substitutes English for unavailable local voice',async()=>{
 let sends=0;
 const platform={
   speechSynthesis:{getVoices(){return [{name:'Synthetic English only',lang:'en-US',voiceURI:'en-test'}]},
     speak(){sends++},cancel(){sends++},addEventListener(){},removeEventListener(){}},
   SpeechSynthesisUtterance:class{constructor(value){this.text=value;}},
   setTimeout,clearTimeout
 };
 const languages=['ch','sn','nd','gn','ff','ay','qu','kg','sg','gv','ku','na','la','nr','rw','rn','ps','tk','kl','dz','ti','dv','my','ta','ur','gl','mi','eu','lb','ny','pap','ln','st','tl','ht','mg','tn','fj','to'];
 for(const language of languages){
   const audio=DestinationSpeech.create({languageCode:language,locale:language},platform);
   assert.equal(audio.available,false,'No '+language+' device voice');
   assert.equal(audio.supports({native:'test',languageCode:language}),false,language);
   assert.deepEqual(await audio.speak({native:'test',languageCode:language}),
     {ok:false,reason:'unavailable'},language);
   audio.destroy();
 }
 assert.equal(sends,0,'No synthesized or cancelled audio in wrong language');
});
