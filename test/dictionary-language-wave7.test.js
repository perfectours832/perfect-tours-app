'use strict';
/* Wave 7: source-aligned travel phrases and coverage. Offline tests only. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const rootDir=path.resolve(__dirname,'..');
const runtime=vm.createContext({URL,AbortController,setInterval,clearInterval});
for(const file of [
  'destination-guides-data.js','destination-content-engine.js',
  'destination-country-reference.js','destination-catalog.js',
  'destination-hebrew-pronunciation.js','destination-phrase-library.js','destination-guide.js'
]){
  vm.runInContext(fs.readFileSync(path.join(rootDir,file),'utf8'),runtime,{filename:file});
}
const library=runtime.DestinationPhraseLibrary;
const he=runtime.DestinationHebrewPronunciation;
const languages=['bn','ne','mn','ky','tg'];
const row=(lang,id)=>library.lookup(lang).find(item=>item.id===id);

test('wave 7: 65 Hebrew pronunciations match all 13 exact native phrases in five languages',()=>{
  for(const language of languages){
    const found=library.lookup(language);
    assert.equal(found.length,13,language+' has all 13 phrase IDs');
    assert.equal(new Set(found.map(item=>item.id)).size,13,language+' has unique IDs');
    for(const item of found){
      assert.ok(item.native,language+' '+item.id+' native text exists');
      assert.match(item.pronunciationHe,/[א-ת]/,language+' '+item.id+' Hebrew aid');
      assert.equal(item.pronunciationHe,he.get(language,item.id,item.native),
        language+' '+item.id+' phonetics are tied to current native spelling');
      assert.equal(he.get(language,item.id,item.native+' NOT SAME WORD'),'',
        language+' '+item.id+' stale text never inherits phonetics');
    }
  }
});

test('Bengali travel expressions distinguish price, polite apology and asking for help',()=>{
  assert.equal(row('bn','hello').native,'হ্যালো');
  assert.equal(row('bn','thank_you_very_much').native,'অনেক ধন্যবাদ');
  assert.equal(row('bn','please').native,'দয়া করে');
  assert.equal(row('bn','excuse_me').native,'মাফ করবেন');
  assert.equal(row('bn','how_much').native,'এটার দাম কত?');
  assert.equal(row('bn','where_is_the_toilet').native,'বাথরুম কোথায়?');
  assert.equal(row('bn','how_much').romanization,'',
    'obsolete romanization cannot survive new source wording');
});

test('Nepali travel expressions are usable greetings and questions rather than isolated literal words',()=>{
  assert.equal(row('ne','good_morning').native,'शुभ बिहान');
  assert.equal(row('ne','good_evening').native,'शुभ साँझ');
  assert.equal(row('ne','good_night').native,'शुभ रात्री');
  assert.equal(row('ne','thank_you_very_much').native,'धेरै धेरै धन्यवाद');
  assert.equal(row('ne','please').native,'कृपया');
  assert.equal(row('ne','excuse_me').native,'माफ गर्नुहोस्');
  assert.equal(row('ne','goodbye').native,'फेरि भेटौँला');
  assert.equal(row('ne','yes').native,'हो');
  assert.equal(row('ne','no').native,'होइन');
  assert.equal(row('ne','how_much').native,'यसको कति हो?');
  assert.equal(row('ne','where_is_the_toilet').native,'शौचालय कहाँ छ?');
  assert.equal(row('ne','yes').romanization,'');
});

test('Mongolian respectful tourist expressions fix a grammar suffix masquerading as please',()=>{
  assert.equal(row('mn','hello').native,'Сайн байна уу?');
  assert.equal(row('mn','good_night').native,'Сайхан амраарай');
  assert.equal(row('mn','thank_you_very_much').native,'Танд их баярлалаа');
  assert.equal(row('mn','please').native,'Гуйж байна');
  assert.equal(row('mn','how_much').native,'Энэ ямар үнэтэй вэ?');
  assert.equal(row('mn','where_is_the_toilet').native,'бие засах газар хаана байдаг вэ?');
  assert.equal(row('mn','please').romanization,'');
});

test('Kyrgyz and Tajik languages keep their own polite phrases instead of copying Russian',()=>{
  assert.equal(row('ky','hello').native,'Саламатсызбы!');
  assert.equal(row('ky','good_evening').native,'Кайырлуу кеч!');
  assert.equal(row('ky','thank_you_very_much').native,'Чоң рахмат!');
  assert.equal(row('ky','please').native,'Сураныч');
  assert.equal(row('ky','excuse_me').native,'Кечириңиз');
  assert.equal(row('ky','how_much').native,'Бул канча турат?');
  assert.equal(row('tg','good_evening').native,'Шаб ба хайр');
  assert.equal(row('tg','good_night').native,'Шаби хуш');
  assert.equal(row('tg','thank_you_very_much').native,'Ташаккури зиёд!');
  assert.equal(row('tg','excuse_me').native,'Мебахшед');
  assert.equal(row('tg','no').native,'не');
  assert.equal(row('tg','how_much').native,'Ин чанд пул меистад?');
  assert.equal(row('tg','how_much').romanization,'');
});

test('Antarctica is intentionally excluded from primary-language missing calculations',()=>{
  const guides=runtime.DestinationCatalog.list();
  assert.equal(guides.length,252);
  const counted=guides.filter(guide=>guide.code!=='AQ');
  assert.equal(counted.length,251);
  let full=0,primary=0;
  const missing=[];
  for(const guide of counted){
    const ready=(guide.languages||[]).map((language,i)=>{
      const rows=guide.phrases?.length&&i===0?guide.phrases:library.lookup(language.code,guide.code);
      return rows.length===13&&rows.every(item=>item.native&&item.pronunciationHe);
    });
    if(ready.length&&ready.every(Boolean))full++;
    if(ready[0])primary++;
    else missing.push(guide.code);
  }
  assert.ok(full>=197,'all-language guide coverage '+full+' must be >=197');
  assert.ok(primary>=232,'primary-language coverage '+primary+' must be >=232');
  assert.ok(missing.length<=19,'remaining incomplete primary '+missing.length+' must be <=19');
  assert.ok(!missing.includes('AQ'),'Antarctica is not in the denominator');
  for(const code of ['BD','NP','MN','KG','TJ'])assert.ok(!missing.includes(code),code);
});

test('rendered right side holds Hebrew meaning and phonetics; left speaker stays above native phrase',()=>{
  const css=fs.readFileSync(path.join(rootDir,'destination-guide.css'),'utf8');
  assert.match(css,/\.dg-phrase-layout \{ display: grid; grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\); direction: rtl;/);
  const doc={hidden:false,addEventListener(){},removeEventListener(){},createElement(){return {className:'',textContent:''}}};
  for(const destination of ['בנגלדש','נפאל','מונגוליה','קירגיזסטן','טג׳יקיסטן']){
    const host={innerHTML:'',ownerDocument:doc,dataset:{},classList:{add(){},remove(){}},
      setAttribute(){},removeAttribute(){},querySelector(){return null},querySelectorAll(){return []},
      addEventListener(){},removeEventListener(){}};
    const mounted=runtime.DestinationGuide.mount(host,{trip:{destination},language:'he',active:false});
    const html=host.innerHTML;mounted.destroy();
    const rows=html.match(/<li class="dg-phrase"[^>]*>[\s\S]*?<\/li>/g)||[];
    assert.equal(rows.length,13,destination+' has 13 rendered rows');
    for(const fragment of rows){
      const a=fragment.indexOf('class="dg-phrase-meaning"');
      const b=fragment.indexOf('class="dg-phrase-phonetic"');
      const c=fragment.indexOf('class="dg-phrase-local"');
      const d=fragment.indexOf('class="dg-phrase-audio"');
      const e=fragment.indexOf('class="dg-phrase-native"');
      assert.ok(a>=0&&a<b&&b<c&&c<d&&d<e,destination+' must have ordered right and left column content');
      assert.ok(!fragment.includes('dg-phrase-phonetic-missing'),destination+' missing Hebrew phonetics');
    }
  }
});

test('all older complete languages preserve native and exact Hebrew reading coverage',()=>{
  for(const language of [
    'it','fr','ar','en','es','de','nl','pt','ro','pl','tr','uk','ru',
    'ja','ko','id','hi','th','zh-Hans','zh-Hant','sr','bs','hr','sq','no','nn','sv','ms','sw',
    'bg','cs','sk','sl','mk','hu','da','et','fi','is','lv','vi','be','el','hy','az','fa',
    'ca','lt','mt','kk','uz'
  ]){
    const rows=library.lookup(language);
    assert.equal(rows.length,13,language+' row count');
    assert.equal(rows.filter(item=>item.native&&item.pronunciationHe).length,13,language+' aligned reading count');
  }
  assert.equal(library.lookup('nb').filter(item=>item.pronunciationHe).length,13);
  const netlify=fs.readFileSync(path.join(rootDir,'netlify.toml'),'utf8');
  assert.ok(netlify.includes("ignore = \"test \\\"$CONTEXT\\\" != \\\"deploy-preview\\\"\""), 'production must skip and Deploy Preview must proceed');
});
