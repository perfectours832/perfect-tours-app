'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const context=vm.createContext({});
for(const file of ['destination-hebrew-pronunciation.js','destination-phrase-library.js','destination-guides-data.js','destination-country-reference.js','destination-catalog.js']){
 vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});
}
test('Faroe Islands Faroese has 13 real native phrases and source-matched Hebrew reading aids',()=>{
 const rows=context.DestinationPhraseLibrary.lookup('fo','FO');
 assert.equal(rows.length,13);
 assert.deepEqual(Array.from(rows,r=>r.id),["hello","good_morning","good_evening","good_night","thank_you","thank_you_very_much","please","excuse_me","goodbye","yes","no","how_much","where_is_the_toilet"]);
 for(const row of rows){
  assert.ok(row.native,'Missing native source '+row.id);
  assert.match(row.pronunciationHe,/[א-ת]/,'Missing Hebrew reading '+row.id);
  assert.equal(context.DestinationHebrewPronunciation.get('fo',row.id,row.native),row.pronunciationHe);
  assert.equal(context.DestinationHebrewPronunciation.get('fo',row.id,row.native+' modified'),'');
 }
});
test('Faroese essential visitor phrases and native-script spelling are preserved',()=>{
 const phrase=Object.fromEntries(context.DestinationPhraseLibrary.lookup('fo','FO').map(r=>[r.id,r.native]));
 assert.equal(phrase.good_morning,'Góðan morgun');
 assert.equal(phrase.good_evening,'Gott kvøld');
 assert.equal(phrase.good_night,'Góða nátt');
 assert.equal(phrase.thank_you,'Takk fyri');
 assert.equal(phrase.excuse_me,'Orsaka');
 assert.equal(phrase.how_much,'Hvat kostar tað?');
 assert.equal(phrase.where_is_the_toilet,'Hvar er vesi?');
});
test('Faroese is the local language, no Danish fallback or invented external translation',()=>{
 const guide=context.DestinationCatalog.get('FO');
 assert.deepEqual(Array.from(guide.languages,l=>l.code),['fo']);
 // Danish may exist as a separate language in the shared library, but must not be selected in FO.
 assert.equal(context.DestinationPhraseLibrary.lookup('fo','FO').length,13);
});
