'use strict';
// Round 1: verify the same language-level improvement propagates to all
// destinations without weakening curated guides or claiming unverified audio.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const ctx=vm.createContext({URL,AbortController,setInterval,clearInterval});
for(const file of ['destination-guides-data.js','destination-content-engine.js',
  'destination-country-reference.js','destination-catalog.js',
  'destination-hebrew-pronunciation.js','destination-phrase-library.js',
  'destination-guide.js']){
  vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx,{filename:file});
}
function render(country){
  const doc={hidden:false,addEventListener(){},removeEventListener(){}};
  const host={innerHTML:'',dataset:{},ownerDocument:doc,
    classList:{add(){},remove(){}},setAttribute(){},removeAttribute(){},
    querySelector(){return null},querySelectorAll(){return []},
    addEventListener(){},removeEventListener(){}};
  const mounted=ctx.DestinationGuide.mount(host,{trip:{destination:country},language:'he'});
  const result=host.innerHTML;
  mounted.destroy();
  return result;
}
const lib=ctx.DestinationPhraseLibrary;
test('English, Latin American Spanish, German and Dutch all have exactly 13 source-matched Hebrew reading aids',()=>{
  for(const code of ['en','es','de','nl']){
    const words=lib.lookup(code);
    assert.equal(words.length,13,code);
    assert.equal(new Set(words.map(x=>x.id)).size,13,code);
    assert.equal(words.filter(x=>x.native&&x.pronunciationHe).length,13,code);
    for(const word of words){
      assert.equal(ctx.DestinationHebrewPronunciation.get(code,word.id,word.native),word.pronunciationHe);
      assert.equal(ctx.DestinationHebrewPronunciation.get(code,word.id,'not the same phrase'),'');
    }
  }
});
test('Spanish travel vocabulary has an inline apology and Latin-American bathroom phrasing; curated Spain stays unchanged',()=>{
  const words=lib.lookup('es','MX');
  assert.equal(words.find(x=>x.id==='excuse_me').native,'perdón');
  assert.equal(words.find(x=>x.id==='where_is_the_toilet').native,'¿dónde está el baño?');
  assert.equal(words.find(x=>x.id==='thank_you').pronunciationHe,'גְרַסְיָאס');
  const spain=ctx.DestinationCatalog.get('ES');
  assert.equal(spain.phrases.length,13);
  assert.equal(spain.phrases.find(x=>x.id==='thank-you').pronunciationHe,'גְרַתְיָאס');
  assert.equal(spain.phrases.find(x=>x.id==='toilet').native,'¿Dónde está el baño?');
});
test('a complete Dutch price question and modern German spelling replace misleading translations',()=>{
  assert.equal(lib.lookup('nl').find(x=>x.id==='how_much').native,'hoeveel kost het?');
  assert.equal(lib.lookup('de').find(x=>x.id==='how_much').native,'wie viel kostet das?');
});
test('shared languages complete at least 165 destination primary dictionaries and 128 all-language dictionaries',()=>{
  let full=0,primary=0;
  const all=ctx.DestinationCatalog.list();
  assert.equal(all.length,252);
  for(const country of all){
    const languages=country.languages||[];
    const curated=Boolean(country.phrases?.length);
    const stats=languages.map((lang,i)=>{
      const rows=curated?(i===0?country.phrases:[]):lib.lookup(lang.code,country.code);
      return rows.filter(x=>x.native).length===13&&rows.filter(x=>x.native&&x.pronunciationHe).length===13;
    });
    if(stats[0])primary++;
    if(stats.length&&stats.every(Boolean))full++;
  }
  assert.ok(primary>=165,'primary complete: '+primary);
  assert.ok(full>=128,'all-language complete: '+full);
});
test('every shared-language guide still places Hebrew meaning/pronunciation right, audio above local translation left',()=>{
  for(const country of ['ארצות הברית','בריטניה','מקסיקו','ארגנטינה','גרמניה','אוסטריה','הולנד','בלגיה','שווייץ']){
    const html=render(country);
    const rows=html.match(/<li class="dg-phrase"[^>]*>[\s\S]*?<\/li>/g)||[];
    assert.equal(rows.length,13,country);
    for(const row of rows){
      const meaning=row.indexOf('class="dg-phrase-meaning"');
      const local=row.indexOf('class="dg-phrase-local"');
      const phonetic=row.indexOf('class="dg-phrase-phonetic"');
      const audio=row.indexOf('class="dg-phrase-audio"');
      const native=row.indexOf('class="dg-phrase-native"');
      assert.ok(row.includes('class="dg-phrase-layout" dir="rtl"'),country);
      assert.ok(meaning>=0&&meaning<phonetic&&phonetic<local&&local<audio&&audio<native,country);
      assert.ok(!row.includes('dg-phrase-phonetic-missing'),country);
      assert.ok(row.includes('data-dg-speak='),country);
    }
  }
});
