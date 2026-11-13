'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const ctx=vm.createContext({});
for(const file of ['destination-hebrew-pronunciation.js','destination-phrase-library.js','destination-guides-data.js','destination-country-reference.js','destination-catalog.js'])
 vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),ctx,{filename:file});
test('Samoan is consistent in Samoa and American Samoa: 13 native phrases with Hebrew reading',()=>{
 const ids=["hello","good_morning","good_evening","good_night","thank_you","thank_you_very_much","please","excuse_me","goodbye","yes","no","how_much","where_is_the_toilet"];
 for(const country of ['WS','AS']){
  const rows=ctx.DestinationPhraseLibrary.lookup('sm',country);
  assert.equal(rows.length,13,country);
  assert.deepEqual(Array.from(rows,r=>r.id),ids);
  for(const row of rows){
   assert.ok(row.native);
   assert.match(row.pronunciationHe,/[א-ת]/,country+':'+row.id);
   assert.equal(ctx.DestinationHebrewPronunciation.get('sm',row.id,row.native),row.pronunciationHe);
   assert.equal(ctx.DestinationHebrewPronunciation.get('sm',row.id,row.native+' changed'),'');
  }
 }
});
test('Samoan has source-aligned everyday travel questions and politeness',()=>{
 const m=Object.fromEntries(ctx.DestinationPhraseLibrary.lookup('sm','WS').map(x=>[x.id,x.native]));
 assert.equal(m.good_evening,'Manuia le afiafi');
 assert.equal(m.thank_you_very_much,"Fa'afetai tele");
 assert.equal(m.excuse_me,'Tulou lava');
 assert.equal(m.how_much,'E fia le tau?');
 assert.equal(m.where_is_the_toilet,"O fea le fale ta'ele?");
});
test('Samoa and American Samoa preserve local and English language order',()=>{
 assert.deepEqual(Array.from(ctx.DestinationCatalog.get('WS').languages,l=>l.code),['sm','en']);
 assert.deepEqual(Array.from(ctx.DestinationCatalog.get('AS').languages,l=>l.code),['en','sm']);
});
