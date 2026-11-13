'use strict';
/* Wave 8: offline phrase/data regression. No customer data or deployments. */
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
])vm.runInContext(fs.readFileSync(path.join(rootDir,file),'utf8'),ctx,{filename:file});
const lib=ctx.DestinationPhraseLibrary;
const pron=ctx.DestinationHebrewPronunciation;
const newLanguages=['ga','af','km','lo'];
const oldLanguages=[
  'it','fr','ar','en','es','de','nl','pt','ro','pl','tr','uk','ru',
  'ja','ko','id','hi','th','zh-Hans','zh-Hant','sr','bs','hr','sq','no','nn','sv','ms','sw',
  'bg','cs','sk','sl','mk','hu','da','et','fi','is','lv','vi','be','el','hy','az','fa',
  'ca','lt','mt','kk','uz','bn','ne','mn','ky','tg'
];
function row(code,id){return lib.lookup(code).find(x=>x.id===id);}
function render(destination){
  const doc={hidden:false,addEventListener(){},removeEventListener(){},createElement(){return {className:'',textContent:''}}};
  const host={innerHTML:'',ownerDocument:doc,dataset:{},
    classList:{add(){},remove(){}},setAttribute(){},removeAttribute(){},
    querySelector(){return null},querySelectorAll(){return []},addEventListener(){},removeEventListener(){}};
  const mounted=ctx.DestinationGuide.mount(host,{trip:{destination},language:'he',active:false});
  const html=host.innerHTML;mounted.destroy();return html;
}
test('wave 8: 52 Hebrew reading aids stay aligned with exact native spelling',()=>{
  for(const language of newLanguages){
    const rows=lib.lookup(language);
    assert.equal(rows.length,13,language+' native phrase count');
    assert.equal(new Set(rows.map(x=>x.id)).size,13,language+' unique IDs');
    for(const word of rows){
      assert.ok(word.native,language+' '+word.id+' native present');
      assert.match(word.pronunciationHe,/[א-ת]/,language+' '+word.id+' Hebrew aid');
      assert.equal(word.pronunciationHe,pron.get(language,word.id,word.native),
        language+' '+word.id+' reading aid belongs to actual native spelling');
      assert.equal(pron.get(language,word.id,word.native+' changed'),'',
        language+' '+word.id+' no invented reading on altered native text');
    }
  }
});
test('Irish yes/no are constrained copular replies; price and toilet are complete questions',()=>{
  assert.equal(row('ga','yes').native,"'Sea");
  assert.equal(row('ga','no').native,'Ní hea');
  assert.equal(row('ga','how_much').native,'Cé mhéad é seo?');
  assert.equal(row('ga','where_is_the_toilet').native,'cá bhfuil an leithreas?');
  assert.equal(row('ga','goodbye').native,'slán');
  assert.equal(row('ga','yes').romanization,'');
  assert.equal(row('ga','how_much').romanization,'');
});
test('Afrikaans has actual night greeting, apology and complete price question',()=>{
  assert.equal(row('af','good_morning').native,'goeiemôre');
  assert.equal(row('af','good_evening').native,'goeienaand');
  assert.equal(row('af','good_night').native,'goeienag');
  assert.equal(row('af','excuse_me').native,'verskoon my');
  assert.equal(row('af','how_much').native,'hoeveel kos dit?');
});
test('Khmer morning and evening are different; female-yes requires clear editorial disclaimer',()=>{
  assert.equal(row('km','good_morning').native,'អរុណសួស្តី');
  assert.equal(row('km','good_evening').native,'សាយ័ណ្ហសួស្តី');
  assert.equal(row('km','thank_you_very_much').native,'អរគុណច្រើន');
  assert.equal(row('km','how_much').native,'ថ្លៃប៉ុន្មាន?');
  assert.equal(row('km','where_is_the_toilet').native,'តើបង្គន់នៅឯណា?');
  assert.equal(row('km','yes').native,'ច៎ា','female speaker form; not universal male form');
  assert.equal(row('km','good_evening').romanization,'');
});
test('Lao travel price, toilets, politeness and everyday greetings use actual phrases',()=>{
  assert.equal(row('lo','good_morning').native,'ສະບາຍດີຕອນເຊົ້າ');
  assert.equal(row('lo','good_evening').native,'ສະບາຍດີຕອນແລງ');
  assert.equal(row('lo','good_night').native,'ຝັນດີ');
  assert.equal(row('lo','thank_you_very_much').native,'ຂອບໃຈຫຼາຍ');
  assert.equal(row('lo','goodbye').native,'ລາກ່ອນ');
  assert.equal(row('lo','how_much').native,'ລາຄາເທົ່າໃດ?');
  assert.equal(row('lo','where_is_the_toilet').native,'ຫ້ອງນ້ຳຢູ່ໃສ?');
});
test('Israel Hebrew phrases are explicitly self-readable rather than falsely missing phonetics',()=>{
  assert.equal(lib.lookup('he').length,13);
  assert.equal(lib.lookup('he').filter(x=>x.pronunciationHe).length,0,
    'never invent duplicate phonetics to pad a completion metric');
  const html=render('ישראל');
  const rows=html.match(/<li class="dg-phrase"[^>]*>[\s\S]*?<\/li>/g)||[];
  assert.equal(rows.length,13);
  for(const line of rows){
    assert.match(line,/הביטוי כבר כתוב בעברית/);
    assert.ok(!line.includes('dg-phrase-phonetic-missing'),
      'the Hebrew-native phrase must not be called a missing pronunciation');
  }
});
test('Irish and Khmer answer caveats are visible instead of silently misleading travelers',()=>{
  assert.match(render('אירלנד'),/כן \(תלוי בשאלה\)/);
  assert.match(render('אירלנד'),/לא \(תלוי בשאלה\)/);
  assert.match(render('קמבודיה'),/כן \(צורה לנשים\)/);
});

test('new guides preserve exact Hebrew-right/native-left ordering with speaker above phrase',()=>{
  const css=fs.readFileSync(path.join(rootDir,'destination-guide.css'),'utf8');
  assert.match(css,/\.dg-phrase-layout \{ display: grid; grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\); direction: rtl;/);
  for(const destination of ['אירלנד','קמבודיה','לאוס','נמיביה']){
    const lines=render(destination).match(/<li class="dg-phrase"[^>]*>[\s\S]*?<\/li>/g)||[];
    assert.equal(lines.length,13,destination+' complete rendering');
    for(const line of lines){
      const m=line.indexOf('class="dg-phrase-meaning"');
      const p=line.indexOf('class="dg-phrase-phonetic"');
      const l=line.indexOf('class="dg-phrase-local"');
      const a=line.indexOf('class="dg-phrase-audio"');
      const n=line.indexOf('class="dg-phrase-native"');
      assert.ok(m>=0&&m<p&&p<l&&l<a&&a<n,destination+' right meaning/reading, left speaker/native');
      assert.ok(!line.includes('dg-phrase-phonetic-missing'),destination+' Hebrew aid missing');
    }
  }
});
test('all older phrasebooks keep 13 native spellings and aligned Hebrew reading aids',()=>{
  for(const lang of oldLanguages){
    const rows=lib.lookup(lang);
    assert.equal(rows.length,13,lang+' 13 rows');
    assert.equal(rows.filter(x=>x.native&&x.pronunciationHe).length,13,lang+' all aligned');
  }
  assert.equal(lib.lookup('nb').filter(x=>x.pronunciationHe).length,13);
});
test('251-guide primary audit excludes Antarctica and does not count Hebrew-native duplication as a translation fix',()=>{
  const guides=ctx.DestinationCatalog.list();
  assert.equal(guides.length,252);
  let primary=0,all=0,partial=0;
  const remaining=[];
  for(const g of guides){
    if(g.code==='AQ')continue;
    const flags=(g.languages||[]).map((l,i)=>{
      const rows=g.phrases?.length&&i===0?g.phrases:lib.lookup(l.code,g.code);
      return rows.length===13&&rows.every(x=>x.native&&x.pronunciationHe);
    });
    if(flags[0])primary++;else remaining.push(g.code);
    if(flags.length&&flags.every(Boolean))all++;
    if(flags[0]&&flags.some(x=>!x))partial++;
  }
  assert.equal(primary,236);
  // Papiamentu was newly documented for Bonaire/BES: absent native content is
  // now reported honestly as incomplete. The 2026-11-13 wave-8 snapshot predates this fix.
  assert.equal(all,200);
  assert.equal(partial,36);
  assert.equal(remaining.length,15);
  assert.ok(remaining.includes('IL'),'Israel remains an explicit Hebrew-native special case');
  assert.ok(!remaining.includes('AQ'),'Antarctica excluded by request');
  for(const code of ['IE','KH','LA','NA'])assert.ok(!remaining.includes(code),code+' newly complete');
});
test('publication remains locked and tests cannot silently accept unguarded Netlify config',()=>{
  const settings=fs.readFileSync(path.join(rootDir,'netlify.toml'),'utf8');
  assert.ok(settings.includes("ignore = \"test \\\"$CONTEXT\\\" != \\\"deploy-preview\\\"\""), 'production must skip and Deploy Preview must proceed');
});
