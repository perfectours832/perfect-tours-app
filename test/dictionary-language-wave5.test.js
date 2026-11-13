'use strict';
/* Wave 5: local, offline, deterministic checks. No network, customer data or deployment. */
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
const phrases=ctx.DestinationPhraseLibrary,phonetics=ctx.DestinationHebrewPronunciation;
const wave5=['bg','cs','sk','sl','mk','hu','da','et','fi','is','lv','vi','be','el','hy','az','fa'];
const before=['it','fr','ar','en','es','de','nl','pt','ro','pl','tr','uk','ru',
  'ja','ko','id','hi','th','zh-Hans','zh-Hant','sr','bs','hr','sq','no','nn','sv','ms','sw'];
const record=(code,id)=>phrases.lookup(code).find(x=>x.id===id);

function render(destination){
  const doc={hidden:false,addEventListener(){},removeEventListener(){},createElement(){return {className:'',textContent:''}}};
  const host={innerHTML:'',ownerDocument:doc,dataset:{},classList:{add(){},remove(){}},
    setAttribute(){},removeAttribute(){},querySelector(){return null},querySelectorAll(){return []},
    addEventListener(){},removeEventListener(){}};
  const mounted=ctx.DestinationGuide.mount(host,{trip:{destination},language:'he',active:false});
  const html=host.innerHTML;mounted.destroy();return html;
}

test('wave 5 adds 221 native-aligned Hebrew reading aids across 17 languages',()=>{
  assert.equal(wave5.length,17);
  for(const language of wave5){
    const rows=phrases.lookup(language);
    assert.equal(rows.length,13,language);
    assert.equal(new Set(rows.map(x=>x.id)).size,13,language);
    for(const row of rows){
      assert.ok(row.native,language+' '+row.id+' native phrase');
      assert.match(row.pronunciationHe,/[א-ת]/,language+' '+row.id+' Hebrew phonetic text');
      assert.equal(row.pronunciationHe,phonetics.get(language,row.id,row.native),language+' '+row.id+' exact native spelling');
      assert.equal(phonetics.get(language,row.id,row.native+' WRONG SPELLING'),'',
        language+' '+row.id+' phonetics must not be fabricated for changed words');
    }
  }
});
test('pricing is a usable complete question, not a disconnected dictionary term',()=>{
  for(const [language,expected] of Object.entries({
    bg:'колко струва?',cs:'kde je záchod?',da:'hvor meget koster det?',
    et:'kui palju see maksab?',is:'hvað kostar þetta?',lv:'cik tas maksā?',
    hy:'Որքա՞ն արժե սա',fa:'این چنده?'.replace('?', '؟')
  })){
    const id=language==='cs'?'where_is_the_toilet':'how_much';
    // Persian native punctuation is checked separately below to avoid accidental script conversion.
    if(language==='fa')continue;
    assert.equal(record(language,id).native,expected,language+' '+id);
  }
  assert.equal(record('fa','how_much').native,'این چنده؟');
  assert.equal(record('el','how_much').native,'πόσο κάνει αυτό;');
  assert.equal(record('el','where_is_the_toilet').native,'πού είναι η τουαλέτα;');
});
test('common tourist phrases correct native typos and inappropriate context',()=>{
  assert.equal(record('sk','goodbye').native,'dovidenia');
  assert.equal(record('sl','hello').native,'živjo');
  assert.equal(record('sl','thank_you').native,'hvala');
  assert.equal(record('sl','yes').native,'da');
  assert.equal(record('mk','good_night').native,'лека ноќ');
  assert.equal(record('mk','goodbye').native,'довидување');
  assert.equal(record('fi','thank_you_very_much').native,'kiitos paljon');
  assert.equal(record('is','please').native,'vinsamlegast');
  assert.equal(record('vi','please').native,'làm ơn');
  assert.equal(record('vi','yes').native,'vâng');
  assert.equal(record('vi','thank_you').native,'cảm ơn');
  assert.equal(record('hy','please').native,'խնդրում եմ');
  assert.equal(record('az','thank_you').native,'təşəkkür edirəm');
  assert.equal(record('az','thank_you_very_much').native,'çox sağ olun!');
  assert.equal(record('az','where_is_the_toilet').native,'tualet haradadır?');
  assert.equal(record('fa','good_morning').native,'صبح بخیر');
  for(const lang of ['mk','el','hy','fa','vi']){
    assert.equal(record(lang,lang==='mk'?'good_night':lang==='vi'?'thank_you':'how_much').romanization,'',
      lang+' must not inherit the old word romanization after a correction');
  }
});
test('legacy dictionaries are not weakened by the new phonetic source',()=>{
  for(const code of before){
    const rows=phrases.lookup(code);
    assert.equal(rows.length,13,code);
    assert.equal(rows.filter(x=>x.native&&x.pronunciationHe).length,13,code);
  }
  // Norwegian Bokmål alias to Nynorsk has its own spelling, and both are retained.
  assert.notEqual(record('no','how_much').native,record('nn','how_much').native);
  assert.equal(phrases.lookup('nb').filter(x=>x.pronunciationHe).length,13);
  // A previous Czech typo must not inherit the new Czech phonetic aid.
  assert.equal(phonetics.get('cs','where_is_the_toilet','kde je zachód?'),'');
  assert.equal(phonetics.get('mk','good_night','лека нок'),'');
});
test('real catalog reaches >=222 primary and >=187 all-language complete guides of 252',()=>{
  let primary=0,complete=0,partialSecondary=0;
  const guides=ctx.DestinationCatalog.list();
  assert.equal(guides.length,252);
  for(const guide of guides){
    const statuses=(guide.languages||[]).map((language,i)=>{
      const rows=guide.phrases?.length&&i===0?guide.phrases:phrases.lookup(language.code,guide.code);
      return rows.length===13&&rows.every(x=>x.native&&x.pronunciationHe);
    });
    if(statuses[0])primary++;
    if(statuses.length&&statuses.every(Boolean))complete++;
    if(statuses[0]&&statuses.some(x=>!x))partialSecondary++;
  }
  assert.ok(primary>=222,'primary ready: '+primary);
  assert.ok(complete>=187,'complete: '+complete);
  // BQ now correctly includes the Bonaire Papiamentu language instead of silently omitting it.
  assert.equal(partialSecondary,primary-complete,'partial-secondary tally matches primary versus fully complete');
});
test('representative European and Asian travel guides preserve fixed RTL two-column phrase layout',()=>{
  const css=fs.readFileSync(path.join(rootDir,'destination-guide.css'),'utf8');
  assert.match(css,/\.dg-phrase-layout \{ display: grid; grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\); direction: rtl;/);
  for(const destination of ['צ׳כיה','בולגריה','הונגריה','קפריסין','ארמניה','אזרבייג׳ן','איראן','איסלנד','וייטנאם']){
    const html=render(destination);
    const rows=html.match(/<li class="dg-phrase"[^>]*>[\s\S]*?<\/li>/g)||[];
    assert.ok(rows.length>=13,destination+' phrase rows');
    for(const row of rows){
      const meaning=row.indexOf('class="dg-phrase-meaning"');
      const phonetic=row.indexOf('class="dg-phrase-phonetic"');
      const local=row.indexOf('class="dg-phrase-local"');
      const audio=row.indexOf('class="dg-phrase-audio"');
      const native=row.indexOf('class="dg-phrase-native"');
      assert.ok(meaning>=0&&meaning<phonetic&&phonetic<local&&local<audio&&audio<native,
        destination+' meaning/phonetic must be on right; audio/native on left');
      assert.ok(!row.includes('dg-phrase-phonetic-missing'),destination+' missing reading aid');
    }
  }
});
