'use strict';
/* Pure-data regression suite: no production data, network or deployment calls. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const rootDir=path.resolve(__dirname,'..');
const model=vm.createContext({URL,AbortController,setInterval,clearInterval});
for(const file of [
  'destination-guides-data.js','destination-content-engine.js',
  'destination-country-reference.js','destination-catalog.js',
  'destination-hebrew-pronunciation.js','destination-phrase-library.js',
  'destination-guide.js'
]){
  vm.runInContext(fs.readFileSync(path.join(rootDir,file),'utf8'),model,{filename:file});
}
const phrases=model.DestinationPhraseLibrary;
const phonetics=model.DestinationHebrewPronunciation;
const langs=['sr','bs','hr','sq','no','nn','sv','ms','sw'];
const oldLanguages=['it','fr','ar','en','es','de','nl','pt','ro','pl','tr','uk','ru','ja','ko','id','hi','th','zh-Hans','zh-Hant'];

test('117 exact-match Hebrew pronunciations cover nine written language variants',()=>{
  for(const lang of langs){
    const rows=phrases.lookup(lang);
    assert.equal(rows.length,13,lang);
    assert.equal(new Set(rows.map(x=>x.id)).size,13,lang);
    for(const row of rows){
      assert.ok(row.native,lang+':'+row.id+' native');
      assert.match(row.pronunciationHe,/[א-ת]/,lang+':'+row.id+' Hebrew pronunciation');
      assert.equal(row.pronunciationHe,phonetics.get(lang,row.id,row.native),lang+':'+row.id+' must match actual spelling');
      assert.equal(phonetics.get(lang,row.id,row.native+' NOT THE SAME WORD'),'',
        lang+':'+row.id+' must not attach phonetics to an edited phrase');
    }
  }
});
test('Croatian, Serbian Cyrillic, Bosnian and Albanian travel phrases are never mixed',()=>{
  const byId=(lang,id)=>phrases.lookup(lang).find(item=>item.id===id);
  assert.equal(byId('hr','good_evening').native,'dobra večer');
  assert.equal(byId('hr','excuse_me').native,'oprostite');
  assert.equal(byId('hr','where_is_the_toilet').native,'gdje je toalet?');
  assert.equal(byId('bs','where_is_the_toilet').native,'gdje je toalet?');
  assert.equal(byId('sr','where_is_the_toilet').native,'где је тоалет?');
  assert.equal(byId('sr','thank_you_very_much').native,'хвала пуно');
  assert.equal(byId('sq','please').native,'ju lutem');
  assert.equal(byId('sq','how_much').native,'sa kushton kjo?');
  assert.equal(byId('sq','goodbye').native,'mirupafshim');
  assert.equal(byId('hr','excuse_me').romanization,'','old transcription must not leak into corrections');
});
test('Bokmål and Nynorsk remain separately written without losing nb and no aliases',()=>{
  const byId=(lang,id)=>phrases.lookup(lang).find(x=>x.id===id);
  assert.equal(byId('no','how_much').native,'hvor mye koster det?');
  assert.equal(byId('nb','how_much').native,'hvor mye koster det?');
  assert.equal(byId('nn','how_much').native,'kor mykje kostar det?');
  assert.equal(byId('nn','good_morning').native,'god morgon');
  assert.equal(byId('nb','good_morning').native,'god morgen');
  assert.equal(byId('nn','please').native,'ver så snill');
  assert.equal(byId('no','please').native,'vær så snill');
  assert.equal(byId('nn','where_is_the_toilet').native,'kvar er toalettet?');
  assert.equal(byId('no','where_is_the_toilet').native,'hvor er toalettet?');
  assert.equal(phrases.lookup('nb').filter(x=>x.pronunciationHe).length,13);
  assert.equal(phrases.lookup('nn').filter(x=>x.pronunciationHe).length,13);
  assert.equal(phonetics.get('nn','good_morning','god morgen'),'');
  assert.equal(phonetics.get('no','good_morning','god morgon'),'');
});
test('Swedish, Malay, and Swahili have travel-context price questions and courteous phrases',()=>{
  const byId=(lang,id)=>phrases.lookup(lang).find(x=>x.id===id);
  assert.equal(byId('sv','how_much').native,'hur mycket kostar det?');
  assert.equal(byId('sv','please').native,'snälla');
  assert.equal(byId('ms','excuse_me').native,'tumpang tanya');
  assert.equal(byId('ms','how_much').native,'berapa harga ini?');
  assert.equal(byId('sw','excuse_me').native,'samahani');
  assert.equal(byId('sw','how_much').native,'hii ni bei gani?');
});
test('all 252 destinations meet wave 4 minimum coverage without regressions to older languages',()=>{
  let primary=0,full=0;
  const guides=model.DestinationCatalog.list();
  assert.equal(guides.length,252);
  for(const guide of guides){
    const ready=(guide.languages||[]).map((language,i)=>{
      const entries=guide.phrases?.length&&i===0?guide.phrases:phrases.lookup(language.code,guide.code);
      return entries.length===13&&entries.every(x=>x.native&&x.pronunciationHe);
    });
    if(ready[0])primary++;
    if(ready.length&&ready.every(Boolean))full++;
  }
  assert.ok(primary>=205,'primary language coverage should be >= 205; got '+primary);
  assert.ok(full>=170,'all-language coverage should be >= 170; got '+full);
  for(const lang of oldLanguages)assert.equal(phrases.lookup(lang).filter(x=>x.native&&x.pronunciationHe).length,13,
    'preserve older coverage in '+lang);
});
test('Balkan and Nordic destinations show 13 aligned native/Hebrew rows in the fixed two-column layout',()=>{
  const css=fs.readFileSync(path.join(rootDir,'destination-guide.css'),'utf8');
  assert.match(css,/\.dg-phrase-layout \{ display: grid; grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\); direction: rtl;/);
  const doc={hidden:false,addEventListener(){},removeEventListener(){},createElement(){return {className:'',textContent:''}}};
  for(const destination of ['אלבניה','בוסניה והרצגובינה','מונטנגרו','נורווגיה','שוודיה','מלזיה','טנזניה']){
    const host={innerHTML:'',ownerDocument:doc,dataset:{},classList:{add(){},remove(){}},
      setAttribute(){},removeAttribute(){},querySelector(){return null},querySelectorAll(){return []},
      addEventListener(){},removeEventListener(){}};
    const mounted=model.DestinationGuide.mount(host,{trip:{destination},language:'he',active:false});
    const html=host.innerHTML;mounted.destroy();
    const rows=html.match(/<li class="dg-phrase"[^>]*>[\s\S]*?<\/li>/g)||[];
    assert.ok(rows.length>=13,destination+' phrases present');
    for(const row of rows){
      const meaning=row.indexOf('class="dg-phrase-meaning"');
      const phonetic=row.indexOf('class="dg-phrase-phonetic"');
      const local=row.indexOf('class="dg-phrase-local"');
      const speaker=row.indexOf('class="dg-phrase-audio"');
      const native=row.indexOf('class="dg-phrase-native"');
      assert.ok(meaning>=0&&meaning<phonetic&&phonetic<local&&local<speaker&&speaker<native,
        destination+' required right meaning/phonetics, left speaker/native');
    }
  }
});
