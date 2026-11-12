'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.resolve(__dirname,'..');
const context=vm.createContext({});
for(const name of ['destination-hebrew-pronunciation.js','destination-phrase-library.js']){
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
  assert.equal(phonetics.get('ja','hello','こんにちは'),'');
});

test('existing supported pronunciations continue working',()=>{
  for(const code of ['it','fr','ar','en','es','de','nl']){
    const rows=phraseLibrary.lookup(code);
    assert.equal(rows.length,13,code+' keeps prior 13 translated phrases');
    assert.equal(rows.filter(row=>row.pronunciationHe).length,13,
      code+' keeps prior Hebrew pronunciations');
  }
});
