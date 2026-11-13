'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const context=vm.createContext({});
for(const file of ['destination-hebrew-pronunciation.js','destination-phrase-library.js'])
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});
const ids=["hello","good_morning","good_evening","good_night","thank_you","thank_you_very_much","please","excuse_me","goodbye","yes","no","how_much","where_is_the_toilet"];
for(const [language,country] of [['am','ET'],['si','LK']]) {
  test(language+' 13 native phrases and exact-source Hebrew reading',()=>{
    const rows=context.DestinationPhraseLibrary.lookup(language,country);
    assert.equal(rows.length,13);
    assert.deepEqual(Array.from(rows,r=>r.id),ids);
    for(const row of rows){
      assert.ok(row.native);
      assert.match(row.pronunciationHe,/[א-ת]/,row.id);
      assert.equal(context.DestinationHebrewPronunciation.get(language,row.id,row.native),row.pronunciationHe);
      assert.equal(context.DestinationHebrewPronunciation.get(language,row.id,row.native+'changed'),'');
    }
  });
}
test('corrected Amharic essentials',()=>{
 const rows=Object.fromEntries(context.DestinationPhraseLibrary.lookup('am','ET').map(r=>[r.id,r.native]));
 assert.equal(rows.no,'አይ');
 assert.equal(rows.thank_you,'አመሰግናለሁ');
 assert.equal(rows.how_much,'ዋጋው ስንት ነው?');
});
test('corrected Sinhala essentials',()=>{
 const rows=Object.fromEntries(context.DestinationPhraseLibrary.lookup('si','LK').map(r=>[r.id,r.native]));
 assert.equal(rows.thank_you,'ස්තූතියි');
 assert.equal(rows.yes,'ඔව්');
 assert.equal(rows.no,'නෑ');
 assert.equal(rows.how_much,'මේක කීයද?');
 assert.equal(rows.where_is_the_toilet,'වැසිකිළිය කොහෙද?');
});
