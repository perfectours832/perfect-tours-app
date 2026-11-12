'use strict';
/* Dev-only dictionary quality checks: no network, Supabase, Netlify or client writes. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const rootDir=path.resolve(__dirname,'..');
const ctx=vm.createContext({URL,AbortController,setInterval,clearInterval});
for(const file of [
  'destination-guides-data.js','destination-content-engine.js',
  'destination-country-reference.js','destination-catalog.js',
  'destination-hebrew-pronunciation.js','destination-phrase-library.js',
  'destination-guide.js'
]){
  vm.runInContext(fs.readFileSync(path.join(rootDir,file),'utf8'),ctx,{filename:file});
}
const lib=ctx.DestinationPhraseLibrary;
const pronun=ctx.DestinationHebrewPronunciation;
const languages=['ja','ko','id','hi','th','zh-Hans','zh-Hant'];

function render(name){
  const doc={hidden:false,addEventListener(){},removeEventListener(){},createElement(){return {className:'',textContent:''}}};
  const host={innerHTML:'',ownerDocument:doc,dataset:{},
    classList:{add(){},remove(){}},setAttribute(){},removeAttribute(){},
    querySelector(){return null},querySelectorAll(){return []},
    addEventListener(){},removeEventListener(){}};
  const mounted=ctx.DestinationGuide.mount(host,{trip:{destination:name},language:'he',active:false});
  const output=host.innerHTML;
  mounted.destroy();
  return output;
}
test('wave 3: 91 Hebrew reading aids match exact native spellings across seven language variants',()=>{
  for(const language of languages){
    const countryCode=language==='zh-Hant'?'TW':'CN';
    const rows=lib.lookup(language,countryCode);
    assert.equal(rows.length,13,language);
    assert.equal(new Set(rows.map(x=>x.id)).size,13,language);
    for(const row of rows){
      assert.match(row.pronunciationHe,/[א-ת]/,language+' '+row.id);
      assert.equal(row.pronunciationHe,pronun.get(language,row.id,row.native),language+' '+row.id);
      assert.equal(pronun.get(language,row.id,row.native+' NOT THE SAME PHRASE'),'',
        language+' '+row.id+' mismatched spellings never receive phonetics');
    }
  }
});
test('travel-wording corrections replace misleading literal translations',()=>{
  const byId=(language,id)=>lib.lookup(language).find(item=>item.id===id);
  assert.equal(byId('id','please').native,'tolong');
  assert.equal(byId('id','excuse_me').native,'permisi');
  assert.equal(byId('id','how_much').native,'berapa harganya?');
  assert.equal(byId('ko','please').native,'부탁합니다');
  assert.equal(byId('ko','excuse_me').native,'실례합니다');
  assert.equal(byId('ja','excuse_me').native,'すみません');
  assert.equal(byId('ja','how_much').native,'これはいくらですか？');
  assert.equal(byId('th','please').native,'กรุณา');
  assert.equal(byId('th','where_is_the_toilet').native,'ห้องน้ำอยู่ที่ไหน');
  assert.equal(byId('ja','excuse_me').romanization,'',
    'do not retain romanization from a different word');
});
test('mainland and traditional Chinese remain distinct in writing while sharing Mandarin phonetics',()=>{
  for(const [country,native] of [['CN','谢谢'],['TW','謝謝'],['HK','謝謝']]){
    const code=country==='CN'?'zh-Hans':'zh-Hant';
    const word=lib.lookup('zh',country).find(x=>x.id==='thank_you');
    assert.equal(word.native,native,country);
    assert.equal(word.pronunciationHe,pronun.get(code,'thank_you',native),country);
  }
});
test('all 252 destinations meet wave 3 coverage minimums after further language additions',()=>{
  let primary=0,full=0;
  const guides=ctx.DestinationCatalog.list();
  assert.equal(guides.length,252);
  for(const guide of guides){
    const langs=guide.languages||[];
    const curated=Boolean(guide.phrases?.length);
    const ready=langs.map((l,i)=>{
      const rows=curated?(i===0?guide.phrases:[]):lib.lookup(l.code,guide.code);
      return rows.length===13&&rows.every(x=>x.native&&x.pronunciationHe);
    });
    if(ready[0])primary++;
    if(ready.length&&ready.every(Boolean))full++;
  }
  assert.ok(primary>=191,'complete primary languages: '+primary);
  assert.ok(full>=154,'complete all-language destinations: '+full);
});
test('all new language countries show fixed right Hebrew and left local phrase/audio containers',()=>{
  const css=fs.readFileSync(path.join(rootDir,'destination-guide.css'),'utf8');
  assert.match(css,/\.dg-phrase-layout \{ display: grid; grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\); direction: rtl;/);
  for(const name of ['יפן','קוריאה הדרומית','אינדונזיה','הודו','תאילנד','סין','טייוואן','הונג קונג']){
    const html=render(name);
    const rows=html.match(/<li class="dg-phrase"[^>]*>[\s\S]*?<\/li>/g)||[];
    assert.equal(rows.length,13,name);
    for(const row of rows){
      const h=row.indexOf('class="dg-phrase-meaning"');
      const phonetic=row.indexOf('class="dg-phrase-phonetic"');
      const nativecol=row.indexOf('class="dg-phrase-local"');
      const speaker=row.indexOf('class="dg-phrase-audio"');
      const native=row.indexOf('class="dg-phrase-native"');
      assert.ok(h>=0&&h<phonetic&&phonetic<nativecol&&nativecol<speaker&&speaker<native,name);
      assert.ok(!row.includes('dg-phrase-phonetic-missing'),name);
      assert.match(row,/data-dg-speak/);
    }
  }
});
