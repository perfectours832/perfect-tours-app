'use strict';
// Exhaustive audit of each country + EACH registered language, not sampled
// destinations. Data-level and synthetic device TTS checks do not certify
// natural translations or the user's own Android speech-engine installation.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dir=path.resolve(__dirname,'..');
const context=vm.createContext({URL,AbortController,setInterval,clearInterval,setTimeout,clearTimeout});
for(const file of [
  'destination-guides-data.js','destination-content-engine.js',
  'destination-country-reference.js','destination-catalog.js',
  'destination-hebrew-pronunciation.js','destination-phrase-library.js',
  'destination-speech.js','destination-guide.js'
])vm.runInContext(fs.readFileSync(path.join(dir,file),'utf8'),context,{filename:file});
const guides=context.DestinationCatalog.list();
const lib=context.DestinationPhraseLibrary;
const phon=context.DestinationHebrewPronunciation;
const ids=lib.ids;
const escape=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sourceId=item=>item.id==='toilet'?'where_is_the_toilet':item.id.replace(/-/g,'_');
const rowsFor=(g,index)=>index===0&&g.phrases?.length?g.phrases:lib.lookup(g.languages[index].code,g.code);
const primaryLanguageCount=guides.reduce((n,g)=>n+(g.languages||[]).length,0);
function fakeHost(){
  const events={},phraseList={innerHTML:''},dialect={textContent:'',hidden:true};
  const doc={hidden:false,addEventListener(){},removeEventListener(){},createElement(){return {className:'',textContent:''}}};
  const host={innerHTML:'',ownerDocument:doc,dataset:{},
    classList:{add(){},remove(){}},setAttribute(){},removeAttribute(){},
    querySelector(sel){return sel==='[data-dg-phrase-list]'?phraseList:sel==='[data-dg-arabic-note]'?dialect:null;},
    querySelectorAll(){return []},addEventListener(event,fn){events[event]=fn},removeEventListener(){}};
  return {host,events,phraseList,dialect};
}
function speakerRows(html,g,lang,raw){
  const htmlRows=html.match(/<li class="dg-phrase"[^>]*>[\s\S]*?<\/li>/g)||[];
  assert.equal(htmlRows.length,13,g.code+':'+lang.code+' always has 13 visible meanings');
  const byId=new Map(raw.map(item=>[sourceId(item),item]));
  let speakers=0;
  for(const [index,markup] of htmlRows.entries()){
    const id=ids[index],x=byId.get(id),native=Boolean(x?.native);
    const goodPron=Boolean(/[א-ת]/.test(x?.pronunciationHe||''))||
      (lang.code==='he'&&native&&/[א-ת]/.test(x.native));
    assert.match(markup,/class="dg-phrase-meaning"/,g.code+':'+id+' right Hebrew meaning');
    assert.match(markup,/class="dg-phrase-phonetic/,g.code+':'+id+' right Hebrew phonetic text');
    assert.match(markup,/class="dg-phrase-local"/,g.code+':'+id+' left native area');
    assert.match(markup,/class="dg-phrase-audio"/,g.code+':'+id+' left audio container');
    const parts=['class="dg-phrase-meaning"','class="dg-phrase-phonetic','class="dg-phrase-local"','class="dg-phrase-audio"'].map(part=>markup.indexOf(part));
    assert.ok(parts.every((value,i)=>i===0||value>parts[i-1]),g.code+':'+id+' RTL ordering');
    assert.equal(markup.includes('dg-phrase-phonetic-missing'),!goodPron,g.code+':'+id+' honest phonetic absence');
    assert.equal(markup.includes('data-dg-speak="'+index+'"'),native,g.code+':'+id+' only spoken native phrases get buttons');
    if(native){
      assert.ok(markup.includes(escape(x.native)),g.code+':'+id+' exact escaped native phrase rendered');
      assert.ok(markup.indexOf('class="dg-phrase-native"')>parts[3],g.code+':'+id+' native text must appear below speaker');
      speakers++;
    }else{
      assert.doesNotMatch(markup,/class="dg-phrase-native"/,g.code+':'+id+' no fabricated translation');
    }
  }
  return speakers;
}
function syntheticDevice(lang){
  const synth={getVoices(){return [{lang,name:'Synthetic matching voice'}]},speak(){},cancel(){},addEventListener(){},removeEventListener(){}};
  return {speechSynthesis:synth,SpeechSynthesisUtterance:class{},setTimeout(){return 0},clearTimeout(){}};
}
function dialectLocales(g,l){
  if(['HK','MO'].includes(g.code) && l.code==='yue')
    return ['yue','yue-HK','yue-MO','zh-HK','zh-MO'];
  if(['HK','MO'].includes(g.code) && l.code==='zh')
    return ['zh-CN','zh-TW','zh-SG'];
  if(l.code!=='ar')return undefined;
  return ({'ar-EG':['ar-EG'],'ar-LEV':['ar-IL','ar-JO','ar-LB','ar-PS','ar-SY'],
    'ar-MA':['ar-MA']})[lib.variant('ar',g.code)];
}

test('252 real destinations, 366 country-language combinations and Antarctica has no invented language',()=>{
  assert.equal(guides.length,252);
  assert.equal(new Set(guides.map(g=>g.code)).size,252);
  assert.equal(primaryLanguageCount,366);
  const antarctica=context.DestinationCatalog.get('AQ');
  assert.equal(antarctica.languages.length,0);
});

test('each country and ALL secondary languages render 13 distinct meaningful rows with correct RTL, phonetics and speakers',()=>{
  let checked=0,withLanguages=0,switched=0,totalNative=0;
  const css=fs.readFileSync(path.join(dir,'destination-guide.css'),'utf8');
  assert.match(css,/\.dg-phrase-layout \{ display: grid; grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\); direction: rtl;/);
  for(const g of guides){
    const {host,events,phraseList}=fakeHost();
    const mounted=context.DestinationGuide.mount(host,{trip:{destination:g.names.he},language:'he',active:false});
    assert.equal(host.dataset.guideCountry,g.code,g.code+' correct guide resolved');
    const langs=g.languages||[];
    if(!langs.length){
      assert.doesNotMatch(host.innerHTML,/dg-disclosure dg-dictionary/,g.code+' no invented local language');
      mounted.destroy();continue;
    }
    withLanguages++;
    const panels=host.innerHTML.match(/class="dg-disclosure dg-dictionary"/g)||[];
    assert.equal(panels.length,1,g.code+' exactly one dictionary panel');
    totalNative+=speakerRows(host.innerHTML,g,langs[0],rowsFor(g,0));
    checked++;
    if(langs.length>1){
      assert.match(host.innerHTML,/data-dg-language/,g.code+' selectable languages');
      for(const l of langs)assert.ok(host.innerHTML.includes('value="'+l.code+'"'),g.code+':'+l.code+' option');
      for(let i=1;i<langs.length;i++){
        const l=langs[i];
        assert.equal(typeof events.change,'function',g.code+' has change handler');
        events.change({target:{value:l.code,matches:s=>s==='[data-dg-language]'}});
        totalNative+=speakerRows(phraseList.innerHTML,g,l,rowsFor(g,i));
        checked++;switched++;
      }
    }
    mounted.destroy();
  }
  assert.equal(withLanguages,251);
  assert.equal(checked,366);
  assert.equal(switched,115);
  assert.equal(totalNative,4700,'speaker markup exists for every native phrase, none on missing text');
});

test('exact Hebrew transcription source alignment, honest missing entries and clean language labels for every country',()=>{
  let native=0,withHebrew=0,hebrewNative=0,missingTranslation=0,missingHebrew=0;
  for(const g of guides){
    for(const [index,l] of (g.languages||[]).entries()){
      assert.ok(l.names.he!==l.code&&l.names.en!==l.code,g.code+':'+l.code+' human-readable language label');
      assert.match(l.locale,/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i,g.code+':'+l.code+' locale format');
      const rows=rowsFor(g,index),map=new Map(rows.map(x=>[sourceId(x),x]));
      assert.equal(map.size,rows.length,g.code+':'+l.code+' duplicate IDs');
      assert.ok(rows.length<=13,g.code+':'+l.code+' no extras');
      for(const id of ids){
        const x=map.get(id);
        if(!x){missingTranslation++;missingHebrew++;continue;}
        assert.ok(x.native,g.code+':'+l.code+':'+id+' missing native');
        native++;
        if(l.code==='he'&&/[א-ת]/.test(x.native)&&!x.pronunciationHe){hebrewNative++;continue;}
        if(!x.pronunciationHe){missingHebrew++;continue;}
        assert.match(x.pronunciationHe,/[א-ת]/,g.code+':'+l.code+':'+id+' Hebrew letters');
        withHebrew++;
        if(index!==0||!g.phrases?.length){
          const regional=lib.variant(l.code,g.code);
          const source=phon.get(regional,id,x.native)||
            phon.get(l.code==='nn'?'nn':l.code==='nb'?'no':
              l.code==='zh'&&['HK','MO','TW'].includes(g.code)?'zh-Hant':
              l.code==='zh'?'zh-Hans':l.code,id,x.native);
          assert.equal(x.pronunciationHe,source,g.code+':'+l.code+':'+id+' exact source-spelling match');
        }
      }
    }
  }
  assert.equal(native,4700);
  assert.equal(withHebrew,4687);
  assert.equal(hebrewNative,13);
  assert.equal(missingTranslation,58);
  assert.equal(missingHebrew,58);
});

test('363+ installed-language voice simulations never fall back to unrelated voice; missing phrase is never pronounced',()=>{
  let positive=0,wrongBlocked=0,absent=0;
  for(const g of guides)for(const [i,l] of (g.languages||[]).entries()){
    const opts={languageCode:l.code,locale:l.locale,allowedVoiceLocales:dialectLocales(g,l)};
    const correctVoiceLocale = ['HK','MO'].includes(g.code) && l.code==='zh'
      ? 'zh-TW' : l.locale;
    const correct=context.DestinationSpeech.create(opts,syntheticDevice(correctVoiceLocale));
    const unrelated=context.DestinationSpeech.create(opts,syntheticDevice(l.code==='en'?'fr-FR':'en-US'));
    const text=rowsFor(g,i).find(x=>x.native)?.native;
    if(text){
      const phrase={native:text,languageCode:l.code};
      assert.equal(correct.supports(phrase),true,g.code+':'+l.code+' matching voice works');
      assert.equal(unrelated.supports(phrase),false,g.code+':'+l.code+' unrelated language blocked');
      assert.equal(correct.supports({native:'',languageCode:l.code}),false,g.code+' empty phrase not spoken');
      positive++;wrongBlocked++;
    }else{
      assert.equal(correct.supports({native:'',languageCode:l.code}),false);
      absent++;
    }
    correct.destroy();unrelated.destroy();
  }
  assert.equal(positive+absent,366,'every registered country-language pair was tested');
  assert.equal(wrongBlocked,positive,'every populated language rejects unrelated device voices');
  assert.ok(positive>=333,'coverage cannot regress below the previous verified baseline');
  assert.ok(absent<=33,'previously supported language slots must not disappear');
});

test('Spain exposes all four languages and returns to curated Castilian, including distinct Castilian reading aids',()=>{
  const g=context.DestinationCatalog.get('ES'),{host,events,phraseList}=fakeHost();
  const mounted=context.DestinationGuide.mount(host,{trip:{destination:g.names.he},language:'he'});
  for(const code of ['es','eu','ca','gl'])assert.ok(host.innerHTML.includes('value="'+code+'"'));
  assert.match(host.innerHTML,/data-guide-phrase="hello"/,'Spanish curated phrase IDs retained');
  assert.match(host.innerHTML,/גְרַתְיָאס/,'Castilian native reading rather than generic Latin American variant');
  for(const code of ['eu','ca','gl']){
    events.change({target:{value:code,matches:s=>s==='[data-dg-language]'}});
    const speech=lib.lookup(code,'ES').filter(x=>x.native);
    assert.equal((phraseList.innerHTML.match(/data-dg-speak="/g)||[]).length,speech.length,code);
  }
  events.change({target:{value:'es',matches:s=>s==='[data-dg-language]'}});
  assert.match(phraseList.innerHTML,/gְרַתְיָאס|גְרַתְיָאס/);
  assert.match(phraseList.innerHTML,/data-guide-phrase="hello"/);
  mounted.destroy();
});

test('Aruba/Curaçao/Dutch Caribbean cannot pretend that Punjabi is local Papiamento',()=>{
  for(const code of ['AW','CW','BQ']){
    const g=context.DestinationCatalog.get(code);
    assert.ok(g.languages.some(l=>l.code==='pap'),code+' has Papiamento/Papiamentu');
    assert.ok(!g.languages.some(l=>l.code==='pa'),code+' must not show Punjabi');
    const pap=g.languages.find(l=>l.code==='pap');
    assert.match(pap.names.he,/פפיאמנטו/);
    assert.equal(lib.lookup('pap',code).length,13,'sourced Papiamento/Papiamentu must be distinct from Punjabi and use a real local phrasebook');
  }
});

test('published 252-country report and 366-language CSV match the audited source counts',()=>{
  const report=fs.readFileSync(path.join(dir,'docs/DICTIONARY-AUDIT-ALL-252-COUNTRIES-2026-11-13.md'),'utf8');
  const csv=fs.readFileSync(path.join(dir,'docs/DICTIONARY-AUDIT-ALL-252-LANGUAGES-2026-11-13.csv'),'utf8');
  const entries=csv.trimEnd().split(/\r?\n/);
  assert.equal(entries.length,367,'CSV header + 366 language rows');
  assert.equal((report.match(/^\| [^|\n]+ \| [A-Z]{2} \|/gm)||[]).length,252,'report lists every country exactly once');
  const record=entries.slice(1).map(line=>line.replace(/^"|"$/g,'').split('","'));
  assert.equal(new Set(record.map(x=>x[0])).size,251,'Antarctica has no manufactured phrasebook');
  assert.equal(new Set(record.map(x=>x[0]+':'+x[2])).size,366,'all secondary languages represented separately');
  assert.equal(record.reduce((n,x)=>n+Number(x[6]),0),4700,'native phrases audited in report');
  assert.equal(record.reduce((n,x)=>n+Number(x[7]),0),4700,'reading aids include native Hebrew exception');
  assert.equal(record.reduce((n,x)=>n+Number(x[8]),0),4700,'conditional speaker connections audited');
  assert.match(report,/אנטארקטיקה/);
  assert.match(report,/NOT VERIFIED/,'lexical and real-device limitations must be stated');
});

test('Production deployments are still blocked; only free-deploy-credit Preview is enabled',()=>{
  const netlify=fs.readFileSync(path.join(dir,'netlify.toml'),'utf8');
  assert.ok(netlify.includes('ignore = "test \\"$CONTEXT\\" != \\"deploy-preview\\""'));
});
