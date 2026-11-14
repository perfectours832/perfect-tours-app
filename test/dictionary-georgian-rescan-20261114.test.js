'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ctx=vm.createContext({setInterval,clearInterval,setTimeout,clearTimeout,URL,AbortController});
for(const name of [
 'destination-guides-data.js','destination-content-engine.js','destination-country-reference.js',
 'destination-catalog.js','destination-hebrew-pronunciation.js','destination-phrase-library.js','destination-speech.js'
])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',name),'utf8'),ctx,{filename:name});

const canonical=ctx.DestinationPhraseLibrary.lookup('ka','GE');
const curated=ctx.DestinationCatalog.get('GE').phrases;
const corrected={
 good_morning:'דִילַה מְשְוִידוֹבִּיסַה',
 good_evening:'סַע׳ַמוֹ מְשְוִידוֹבִּיסַה',
 good_night:'ע׳ַמֶה מְשְוִידוֹבִּיסַה',
 thank_you:'מַדְלוֹבַּה',
 thank_you_very_much:'דִידִי מַדְלוֹבַּה',
 please:'תוּ שֵידְזְלֶבַּה',
 how_much:'רַה ע׳ִירְס'
};

test('all 13 Georgian meanings, native phrases and Hebrew readings match both sources',()=>{
 assert.equal(canonical.length,13);
 assert.equal(curated.length,13);
 for(const phrase of curated){
   const id=phrase.id==='toilet'?'where_is_the_toilet':phrase.id.replace(/-/g,'_');
   const entry=canonical.find(x=>x.id===id);
   assert.ok(entry,'Missing '+id);
   assert.equal(entry.native,phrase.native,'Native script mismatch '+id);
   assert.equal(entry.pronunciationHe,phrase.pronunciationHe,'Hebrew reading mismatch '+id);
   assert.match(entry.pronunciationHe,/[א-ת]/);
   assert.equal(ctx.DestinationHebrewPronunciation.get('ka',id,entry.native+' changed'),'');
   assert.equal(phrase.audioUrl,null,'No verified recording is bundled for '+id);
 }
});

test('Georgian b/v and voiced velar fricative are not confused in Hebrew aids',()=>{
 for(const [id,expected] of Object.entries(corrected))
   assert.equal(canonical.find(x=>x.id===id).pronunciationHe,expected,id);
 const byId=Object.fromEntries(canonical.map(x=>[x.id,x]));
 assert.equal(byId.excuse_me.native,'უკაცრავად');
 assert.equal(byId.no.native,'არა');
 assert.equal(byId.how_much.native,'რა ღირს?');
 assert.match(ctx.DestinationCatalog.get('GE').pronunciationNote.he,/ע׳/);
});

test('device speech never substitutes an English voice for a Georgian phrase',()=>{
 const makeDevice=voices=>({
  speechSynthesis:{
   getVoices:()=>voices, speak(){},cancel(){},addEventListener(){},removeEventListener(){}
  },
  SpeechSynthesisUtterance:class { constructor(text){this.text=text;} },
  setTimeout,clearTimeout
 });
 const wrong=ctx.DestinationSpeech.create({languageCode:'ka',locale:'ka-GE'},makeDevice([{lang:'en-US',name:'English'}]));
 assert.equal(wrong.supports({native:'გამარჯობა',languageCode:'ka'}),false);
 assert.equal(wrong.available,false);
 wrong.destroy();
 const correct=ctx.DestinationSpeech.create({languageCode:'ka',locale:'ka-GE'},makeDevice([{lang:'ka-GE',name:'Georgian',voiceURI:'ge-test'}]));
 assert.equal(correct.supports({native:'გამარჯობა',languageCode:'ka'}),true);
 assert.equal(correct.available,true);
 correct.destroy();
});
