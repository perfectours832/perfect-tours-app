'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ctx=vm.createContext({});
for(const file of ['destination-hebrew-pronunciation.js','destination-phrase-library.js','destination-guides-data.js','destination-country-reference.js','destination-catalog.js'])
 vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),ctx,{filename:file});
test('Somali source-aligned native phrases and approximate Hebrew aids are all present',()=>{
 const rows=ctx.DestinationPhraseLibrary.lookup('so','SO');
 assert.equal(rows.length,13);
 assert.deepEqual(Array.from(rows,r=>r.id),["hello","good_morning","good_evening","good_night","thank_you","thank_you_very_much","please","excuse_me","goodbye","yes","no","how_much","where_is_the_toilet"]);
 for(const row of rows){
   assert.ok(row.native,'Missing native Somali '+row.id);
   assert.match(row.pronunciationHe,/[א-ת]/,'Missing Hebrew aid '+row.id);
   assert.equal(ctx.DestinationHebrewPronunciation.get('so',row.id,row.native),row.pronunciationHe);
   assert.equal(ctx.DestinationHebrewPronunciation.get('so',row.id,row.native+' changed'),'');
 }
});
test('Somali traveler phrases preserve semantic distinction between hello, evening and night',()=>{
 const row=Object.fromEntries(ctx.DestinationPhraseLibrary.lookup('so','SO').map(r=>[r.id,r.native]));
 assert.equal(row.hello,'Salaam alaykum');
 assert.equal(row.good_morning,'Subax wanaagsan');
 assert.equal(row.good_evening,'Fiid wanaagsan');
 assert.equal(row.good_night,'Habeen wanaagsan');
 assert.equal(row.thank_you_very_much,'Aad u mahadsanid');
 assert.equal(row.please,'Fadlan');
 assert.equal(row.excuse_me,'Iga raali ahow');
 assert.equal(row.goodbye,'Nabadgelyo');
 assert.equal(row.yes,'Haa');
 assert.equal(row.no,'Maya');
 assert.equal(row.how_much,'Meeqo waaye?');
 assert.equal(row.where_is_the_toilet,'Musqusha aawey?');
});
test('Somalia preserves selected Somali primary and formal Arabic secondary language',()=>{
 const country=ctx.DestinationCatalog.get('SO');
 assert.deepEqual(Array.from(country.languages,l=>l.code),['so','ar']);
 assert.equal(ctx.DestinationPhraseLibrary.lookup('ar','SO').length,13);
});
