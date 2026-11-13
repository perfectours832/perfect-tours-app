'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const ctx=vm.createContext({});
for(const file of ['destination-hebrew-pronunciation.js','destination-phrase-library.js','destination-guides-data.js','destination-country-reference.js','destination-catalog.js'])
 vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),ctx,{filename:file});
test('Bislama local dictionary contains 13 sourced phrases and Hebrew reading aids',()=>{
 const rows=ctx.DestinationPhraseLibrary.lookup('bi','VU');
 const ids=["hello","good_morning","good_evening","good_night","thank_you","thank_you_very_much","please","excuse_me","goodbye","yes","no","how_much","where_is_the_toilet"];
 assert.equal(rows.length,13);
 assert.deepEqual(Array.from(rows,r=>r.id),ids);
 for(const r of rows){
  assert.ok(r.native);
  assert.match(r.pronunciationHe,/[א-ת]/,r.id);
  assert.equal(ctx.DestinationHebrewPronunciation.get('bi',r.id,r.native),r.pronunciationHe);
  assert.equal(ctx.DestinationHebrewPronunciation.get('bi',r.id,r.native+' changed'),'');
 }
});
test('Bislama everyday greetings and questions are source-aligned',()=>{
 const rows=Object.fromEntries(ctx.DestinationPhraseLibrary.lookup('bi','VU').map(r=>[r.id,r.native]));
 assert.equal(rows.good_evening,'Gudnaet');
 assert.equal(rows.good_night,'Gudnaet');
 assert.equal(rows.thank_you,'Tankio');
 assert.equal(rows.how_much,'Hemia hamas?');
 assert.equal(rows.where_is_the_toilet,'Wea toilet i stap?');
});
test('Vanuatu retains English and French as additional language options',()=>{
 const guide=ctx.DestinationCatalog.get('VU');
 assert.deepEqual(Array.from(guide.languages,l=>l.code),['bi','en','fr']);
 for(const code of ['en','fr'])assert.equal(ctx.DestinationPhraseLibrary.lookup(code,'VU').length,13);
});
