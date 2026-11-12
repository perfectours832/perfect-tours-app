'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.resolve(__dirname,'..');
const context=vm.createContext({});
for(const name of ['destination-guides-data.js','destination-content-engine.js',
  'destination-country-reference.js','destination-catalog.js',
  'destination-hebrew-pronunciation.js','destination-phrase-library.js']){
  vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),context,{filename:name});
}
const phraseLibrary=context.DestinationPhraseLibrary;
const phonetics=context.DestinationHebrewPronunciation;

test('wave 2: six new languages have 13 exact Hebrew pronunciations',()=>{
  for(const code of ['pt','ro','pl','tr','uk','ru']){
    const rows=phraseLibrary.lookup(code);
    assert.equal(rows.length,13,code+' should contain every required travel expression');
    assert.equal(new Set(rows.map(item=>item.id)).size,13,code+' should not duplicate phrase ids');
    for(const row of rows){
      assert.ok(row.native,code+' '+row.id+' has a native phrase');
      assert.match(row.pronunciationHe,/[א-ת]/,code+' '+row.id+' has Hebrew phonetics');
      assert.equal(row.pronunciationHe,phonetics.get(code,row.id,row.native),
        code+' '+row.id+' phonetics must match the actual native spelling');
    }
  }
});

test('incomplete price prompts are full questions with matching Hebrew reading aids',()=>{
  const pl=phraseLibrary.lookup('pl').find(row=>row.id==='how_much');
  assert.equal(pl.native,'ile to kosztuje?');
  assert.ok(pl.pronunciationHe);
  const tr=phraseLibrary.lookup('tr').find(row=>row.id==='how_much');
  assert.equal(tr.native,'bu ne kadar?');
  assert.ok(tr.pronunciationHe);
});

test('no phonetics may silently attach to a different word or language',()=>{
  assert.equal(phonetics.get('pl','how_much','ile'),'');
  assert.equal(phonetics.get('tr','how_much','ne kadar?'),'');
  assert.equal(phonetics.get('ru','hello','привет'),'');
  assert.equal(phonetics.get('ja','hello','not a Japanese greeting'),'');
});

test('existing supported pronunciations continue working',()=>{
  for(const code of ['it','fr','ar','en','es','de','nl']){
    const rows=phraseLibrary.lookup(code);
    assert.equal(rows.length,13,code+' keeps prior 13 translated phrases');
    assert.equal(rows.filter(row=>row.pronunciationHe).length,13,
      code+' keeps prior Hebrew pronunciations');
  }
});

test('wave 2 improves global coverage including curated Greece, Russia and Georgia',()=>{
  const guides=context.DestinationCatalog.list();
  assert.equal(guides.length,252);
  let primary=0,full=0;
  for(const country of guides){
    const languages=country.languages||[];
    const curated=Boolean(country.phrases?.length);
    const ready=languages.map((language,i)=>{
      const words=curated?(i===0?country.phrases:[]):phraseLibrary.lookup(language.code,country.code);
      return words.filter(x=>x.native).length===13&&
        words.filter(x=>x.native&&x.pronunciationHe).length===13;
    });
    if(ready[0])primary++;
    if(ready.length&&ready.every(Boolean))full++;
  }
  assert.ok(primary>=181,'complete primary languages: '+primary);
  assert.ok(full>=144,'complete all-language destinations: '+full);
  for(const code of ['GE','GR','RU']){
    const curated=context.DestinationCatalog.get(code);
    assert.equal(curated.phrases.length,13,code+' keeps curated phrases and gains missing ones');
    assert.equal(curated.phrases.filter(x=>x.native&&x.pronunciationHe).length,13,code);
  }
});
