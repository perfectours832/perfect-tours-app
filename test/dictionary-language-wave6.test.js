'use strict';
/* Development-only wave-6 data audit: no network, production data, or deployment. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const rootDir=path.resolve(__dirname,'..');
const ctx=vm.createContext({URL,AbortController,setInterval,clearInterval});
for(const file of [
  'destination-guides-data.js','destination-content-engine.js','destination-country-reference.js',
  'destination-catalog.js','destination-hebrew-pronunciation.js','destination-phrase-library.js',
  'destination-guide.js'
]){
  vm.runInContext(fs.readFileSync(path.join(rootDir,file),'utf8'),ctx,{filename:file});
}
const library=ctx.DestinationPhraseLibrary;
const phonetics=ctx.DestinationHebrewPronunciation;
const newLanguages=['ca','lt','mt','kk','uz'];
const oldLanguages=['it','fr','ar','en','es','de','nl','pt','ro','pl','tr','uk','ru',
  'ja','ko','id','hi','th','zh-Hans','zh-Hant','sr','bs','hr','sq','no','nn','sv','ms',
  'sw','bg','cs','sk','sl','mk','hu','da','et','fi','is','lv','vi','be','el','hy','az','fa'];
const get=(lang,id)=>library.lookup(lang).find(row=>row.id===id);

test('wave 6: 65 new Hebrew phonetic aids match the exact 13 native strings in five languages',()=>{
  assert.equal(newLanguages.length,5);
  for(const language of newLanguages){
    const rows=library.lookup(language);
    assert.equal(rows.length,13,language+' complete phrase ids');
    assert.equal(new Set(rows.map(x=>x.id)).size,13,language+' unique phrase ids');
    for(const row of rows){
      assert.ok(row.native,language+' '+row.id+' native expression');
      assert.match(row.pronunciationHe,/[א-ת]/,language+' '+row.id+' reading aid');
      assert.equal(row.pronunciationHe,phonetics.get(language,row.id,row.native),language+' '+row.id+' exact match');
      assert.equal(phonetics.get(language,row.id,row.native+' (changed)'),'',
        language+' '+row.id+' must never infer a reading for another spelling');
    }
  }
});

test('Catalan, Lithuanian and Maltese corrections preserve practical travel meaning',()=>{
  assert.equal(get('ca','excuse_me').native,'perdoni');
  assert.equal(get('ca','how_much').native,'quant costa això?');
  assert.equal(get('ca','where_is_the_toilet').native,'on és el lavabo?');
  assert.equal(get('lt','good_morning').native,'labas rytas');
  assert.equal(get('lt','good_night').native,'labanakt');
  assert.equal(get('lt','thank_you_very_much').native,'labai ačiū');
  assert.equal(get('lt','excuse_me').native,'atsiprašau');
  assert.equal(get('lt','how_much').native,'kiek tai kainuoja?');
  assert.equal(get('mt','how_much').native,'kemm jiswa dan?');
  assert.equal(get('mt','where_is_the_toilet').native,'fejn hu t-tojlit?');
});

test('Kazakh and Uzbek use respectful travel phrases, not misleading literal translations',()=>{
  assert.equal(get('kk','hello').native,'Сәлеметсіз бе?');
  assert.equal(get('kk','thank_you').native,'Рақмет');
  assert.equal(get('kk','thank_you_very_much').native,'Көп рақмет');
  assert.equal(get('kk','please').native,'Өтінемін');
  assert.equal(get('kk','goodbye').native,'Сау болыңыз');
  assert.equal(get('kk','how_much').native,'Бұл қанша тұрады?');
  assert.equal(get('kk','where_is_the_toilet').native,'Дәретхана қайда?');
  assert.equal(get('uz','thank_you_very_much').native,'katta rahmat');
  assert.equal(get('uz','please').native,'iltimos');
  assert.equal(get('uz','excuse_me').native,'kechirasiz');
  assert.equal(get('uz','how_much').native,'bu qancha turadi?');
  assert.equal(get('uz','where_is_the_toilet').native,'hojatxona qayerda?');
  for(const code of ['kk','uz']){
    assert.equal(get(code,'how_much').romanization,'','obsolete phonetics from prior wording must not survive');
  }
});

test('every previous language retains 13 aligned native-and-Hebrew phrase pairs',()=>{
  for(const language of oldLanguages){
    const rows=library.lookup(language);
    assert.equal(rows.length,13,language);
    assert.equal(rows.filter(x=>x.native&&x.pronunciationHe).length,13,language);
  }
  assert.equal(library.lookup('nb').filter(x=>x.pronunciationHe).length,13);
  assert.notEqual(get('no','how_much').native,get('nn','how_much').native);
});

test('catalog audit has at least 227 primary-ready and 192 all-language-ready countries',()=>{
  const guides=ctx.DestinationCatalog.list();
  assert.equal(guides.length,252);
  let primary=0,all=0;
  for(const guide of guides){
    const flags=(guide.languages||[]).map((language,index)=>{
      const rows=guide.phrases?.length&&index===0?guide.phrases:library.lookup(language.code,guide.code);
      return rows.length===13&&rows.every(item=>item.native&&item.pronunciationHe);
    });
    if(flags[0])primary++;
    if(flags.length&&flags.every(Boolean))all++;
  }
  assert.ok(primary>=227,'primary coverage regressed: '+primary);
  assert.ok(all>=192,'all-language coverage regressed: '+all);
});

test('representative new guides retain Hebrew on right and native language with audio above on left',()=>{
  const css=fs.readFileSync(path.join(rootDir,'destination-guide.css'),'utf8');
  assert.match(css,/\.dg-phrase-layout \{ display: grid; grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\); direction: rtl;/);
  const doc={hidden:false,addEventListener(){},removeEventListener(){},createElement(){return {className:'',textContent:''}}};
  for(const destination of ['אנדורה','ליטא','מלטה','קזחסטן','אוזבקיסטן']){
    const host={innerHTML:'',ownerDocument:doc,dataset:{},classList:{add(){},remove(){}},
      setAttribute(){},removeAttribute(){},querySelector(){return null},querySelectorAll(){return []},
      addEventListener(){},removeEventListener(){}};
    const mounted=ctx.DestinationGuide.mount(host,{trip:{destination},language:'he',active:false});
    const html=host.innerHTML;mounted.destroy();
    const rows=html.match(/<li class="dg-phrase"[^>]*>[\s\S]*?<\/li>/g)||[];
    assert.ok(rows.length>=13,destination+' should render 13 phrase rows');
    for(const row of rows){
      const meaning=row.indexOf('class="dg-phrase-meaning"');
      const phonetic=row.indexOf('class="dg-phrase-phonetic"');
      const left=row.indexOf('class="dg-phrase-local"');
      const speaker=row.indexOf('class="dg-phrase-audio"');
      const native=row.indexOf('class="dg-phrase-native"');
      assert.ok(meaning>=0&&meaning<phonetic&&phonetic<left&&left<speaker&&speaker<native,
        destination+' Hebrew meaning/phonetic on right; speaker above native on left');
      assert.ok(!row.includes('dg-phrase-phonetic-missing'),destination+' should have phonetics for all rows');
    }
  }
});

test('publishing stays locked for Git-triggered Netlify builds until explicitly authorized',()=>{
  const netlify=fs.readFileSync(path.join(rootDir,'netlify.toml'),'utf8');
  assert.ok(netlify.includes("ignore = \"test \\\"$CONTEXT\\\" != \\\"deploy-preview\\\"\""), 'production must skip and Deploy Preview must proceed');
  assert.match(netlify,/DO NOT|do not|until the owner/i);
});
