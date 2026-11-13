'use strict';
// Quality regression: real traveler phrasing, country-specific dialects, exact
// Hebrew phonetics and honest device-audio fallback. No external network.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const rootDir=path.resolve(__dirname,'..');
const context=vm.createContext({URL,AbortController,setInterval,clearInterval,
  // Speech controllers use timers. No actual time should pass in these offline tests.
  setTimeout:()=>0,clearTimeout:()=>{}});
for(const file of [
  'destination-guides-data.js','destination-content-engine.js','destination-country-reference.js',
  'destination-catalog.js','destination-hebrew-pronunciation.js','destination-phrase-library.js',
  'destination-speech.js','destination-guide.js'
])vm.runInContext(fs.readFileSync(path.join(rootDir,file),'utf8'),context,{filename:file});
const phrasebook=context.DestinationPhraseLibrary;
const phonetic=context.DestinationHebrewPronunciation;
const row=(code,country,id)=>phrasebook.lookup(code,country).find(x=>x.id===id);

function mount(destination){
  const events={};
  const phraseContainer={innerHTML:''};
  const hint={textContent:'',hidden:false};
  const doc={hidden:false,addEventListener(){},removeEventListener(){},createElement(){return {className:'',textContent:''}}};
  const host={innerHTML:'',ownerDocument:doc,dataset:{},classList:{add(){},remove(){}},setAttribute(){},removeAttribute(){},
    querySelector(selector){return selector==='[data-dg-phrase-list]'?phraseContainer:selector==='[data-dg-arabic-note]'?hint:null;},
    querySelectorAll(){return []},addEventListener(name,fn){events[name]=fn},removeEventListener(){}};
  const mounted=context.DestinationGuide.mount(host,{trip:{destination},language:'he',active:false});
  return {html:host.innerHTML,events,phraseContainer,hint,destroy:()=>mounted.destroy()};
}

test('Georgia canonical and curated dictionaries are identical for all 13 real phrase translations',()=>{
  const guide=context.DestinationCatalog.get('GE');
  const rows=phrasebook.lookup('ka','GE');
  assert.equal(guide.phrases.length,13);
  assert.equal(rows.length,13);
  for(const curated of guide.phrases){
    const id=curated.id==='toilet'?'where_is_the_toilet':curated.id.replace(/-/g,'_');
    const match=rows.find(x=>x.id===id);
    assert.ok(match,'Cannot map Georgian phrase '+id);
    assert.equal(curated.native,match.native,id+' native must match');
    assert.equal(curated.pronunciationHe,match.pronunciationHe,id+' Hebrew aid must match');
    assert.match(curated.pronunciationHe,/[א-ת]/);
    assert.equal(phonetic.get('ka',id,curated.native),match.pronunciationHe);
    assert.equal(phonetic.get('ka',id,curated.native+' changed'),'');
  }
});

test('Georgia: no is a standalone reply, night is a real night wish, and travel requests are usable',()=>{
  const checks={
    no:'არა',good_night:'ღამე მშვიდობისა',thank_you:'მადლობა',
    excuse_me:'უკაცრავად',how_much:'რა ღირს?',where_is_the_toilet:'სად არის ტუალეტი?'
  };
  for(const [id,native] of Object.entries(checks))assert.equal(row('ka','GE',id).native,native,id);
  assert.notEqual(row('ka','GE','no').native,'არ');
  const ui=mount('גיאורגיה');
  assert.match(ui.html,/გამარჯობა/);
  assert.match(ui.html,/სად არის ტუალეტი\?/);
  assert.equal((ui.html.match(/<li class="dg-phrase"/g)||[]).length,13);
  assert.ok(!ui.html.includes('dg-phrase-phonetic-missing'));
  ui.destroy();
});

test('Standard Arabic uses actual price/toilet questions and a useful pardon',()=>{
  const country='AE';
  assert.equal(row('ar',country,'how_much').native,'بكم هذا؟');
  assert.equal(row('ar',country,'where_is_the_toilet').native,'أين الحمام؟');
  assert.equal(row('ar',country,'excuse_me').native,'عفوًا');
  assert.equal(row('ar',country,'please').pronunciationHe,'מִן פַדְלַכּ');
  const ui=mount('איחוד האמירויות הערביות');
  assert.match(ui.html,/ערבית תקנית\/ספרותית/);
  assert.match(ui.html,/פנייה לגבר/);
  ui.destroy();
});

test('Egypt, Levant and Morocco use real regional everyday phrases, not one universal Arabic list',()=>{
  const examples={
    EG:{please:'لو سمحت',yes:'أيوه',how_much:'بكام ده؟',where_is_the_toilet:'فين الحمام؟'},
    JO:{hello:'مرحبا',yes:'آه',how_much:'قديش هادا؟',where_is_the_toilet:'وين الحمام؟'},
    MA:{please:'عافاك',yes:'إيه',how_much:'بشحال هادا؟',where_is_the_toilet:'فين الحمام؟'}
  };
  for(const [country,expected] of Object.entries(examples)){
    const all=phrasebook.lookup('ar',country);
    assert.equal(all.length,13,country+' full phrasebook');
    assert.equal(all.filter(x=>x.pronunciationHe).length,13,country+' phonetics');
    for(const [id,value] of Object.entries(expected))assert.equal(row('ar',country,id).native,value,country+' '+id);
  }
  assert.equal(phrasebook.variant('ar','EG'),'ar-EG');
  for(const country of ['IL','JO','LB','PS','SY']){
    assert.equal(phrasebook.variant('ar',country),'ar-LEV');
    assert.equal(row('ar',country,'where_is_the_toilet').native,'وين الحمام؟');
  }
  assert.equal(phrasebook.variant('ar','MA'),'ar-MA');
  assert.equal(phrasebook.variant('ar','SA'),'ar');
});

test('Regional phonetics never leak into other countries or different native spelling',()=>{
  for(const country of ['EG','MA','IL','JO','LB','PS','SY','AE','SA']){
    const variant=phrasebook.variant('ar',country);
    for(const entry of phrasebook.lookup('ar',country)){
      const source=phonetic.get(variant,entry.id,entry.native)||phonetic.get('ar',entry.id,entry.native);
      assert.equal(entry.pronunciationHe,source,country+' '+entry.id+' exact native phrase match');
      assert.equal(phonetic.get(variant,entry.id,entry.native+'x'),'',
        country+' '+entry.id+' wrong input must not inherit speech guide');
    }
  }
  assert.notEqual(row('ar','EG','how_much').pronunciationHe,row('ar','MA','how_much').pronunciationHe);
  assert.equal(row('ar','MA','how_much').romanization,'');
  assert.equal(row('ka','GE','no').romanization,'');
});

test('Travelers can see which dialect they received and restrictions on gender',()=>{
  const views=[
    ['מצרים','ערבית מצרית מדוברת','بكام ده؟'],
    ['מרוקו','ערבית מרוקאית מדוברת','عافاك'],
    ['ירדן','ערבית לבנטינית מדוברת','وين الحمام؟']
  ];
  for(const [destination,dialect,word] of views){
    const ui=mount(destination);
    assert.ok(ui.html.includes(dialect),destination+' dialect warning');
    assert.ok(ui.html.includes(word),destination+' native phrase');
    assert.ok(ui.html.includes('פנייה לגבר'),destination+' masculine address noted');
    assert.equal((ui.html.match(/<li class="dg-phrase"/g)||[]).length,13);
    ui.destroy();
  }
  const israel=mount('ישראל');
  israel.events.change({target:{value:'ar',matches:selector=>selector==='[data-dg-language]'}});
  assert.ok(israel.phraseContainer.innerHTML.includes('قديش هادا؟'),'Israel Arabic should be Levantine');
  assert.ok(israel.hint.textContent.includes('ערבית לבנטינית'),'language switch must update hint');
  israel.destroy();
});

test('Nonmatching TTS voice cannot pronounce a regional Arabic phrase',()=>{
  function device(voices){
    const synthesis={getVoices:()=>voices,speak(){},cancel(){},addEventListener(){},removeEventListener(){}};
    return {speechSynthesis:synthesis,SpeechSynthesisUtterance:class{}};
  }
  const generic=[{lang:'ar-SA',name:'Generic Saudi'}];
  const egypt=[{lang:'ar-EG',name:'Egyptian'}];
  const morocco=[{lang:'ar-MA',name:'Moroccan'}];
  const phrase={native:'بكام ده؟',languageCode:'ar'};
  const egyptWrong=context.DestinationSpeech.create({
    languageCode:'ar',locale:'ar-EG',allowedVoiceLocales:['ar-EG']
  },device(generic));
  assert.equal(egyptWrong.supports(phrase),false,'do not read dialect phrases in a different regional voice');
  const egyptRight=context.DestinationSpeech.create({
    languageCode:'ar',locale:'ar-EG',allowedVoiceLocales:['ar-EG']
  },device(egypt));
  assert.equal(egyptRight.supports(phrase),true);
  const moroccoWrong=context.DestinationSpeech.create({
    languageCode:'ar',locale:'ar-MA',allowedVoiceLocales:['ar-MA']
  },device(egypt));
  assert.equal(moroccoWrong.supports({native:'بشحال هادا؟',languageCode:'ar'}),false);
  const moroccoRight=context.DestinationSpeech.create({
    languageCode:'ar',locale:'ar-MA',allowedVoiceLocales:['ar-MA']
  },device(morocco));
  assert.equal(moroccoRight.supports({native:'بشحال هادا؟',languageCode:'ar'}),true);
  for(const controller of [egyptWrong,egyptRight,moroccoWrong,moroccoRight])controller.destroy();
});

test('Hebrew meaning remains on the RIGHT, Hebrew phonetics under it and native phrase/speaker on LEFT',()=>{
  const css=fs.readFileSync(path.join(rootDir,'destination-guide.css'),'utf8');
  assert.match(css,/\.dg-phrase-layout \{ display: grid; grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\); direction: rtl;/);
  for(const name of ['גיאורגיה','מצרים','מרוקו','ירדן']){
    const ui=mount(name);
    const rows=ui.html.match(/<li class="dg-phrase"[^>]*>[\s\S]*?<\/li>/g)||[];
    assert.equal(rows.length,13,name);
    for(const html of rows){
      const meaning=html.indexOf('class="dg-phrase-meaning"'),
        phonetic=html.indexOf('class="dg-phrase-phonetic"'),
        local=html.indexOf('class="dg-phrase-local"'),
        speaker=html.indexOf('class="dg-phrase-audio"'),
        native=html.indexOf('class="dg-phrase-native"');
      assert.ok(meaning>=0&&meaning<phonetic&&phonetic<local&&local<speaker&&speaker<native,
        name+' must preserve fixed right/left layout');
    }
    ui.destroy();
  }
});

test('Netlify still blocks all production deployment while preview remains allowed',()=>{
  const settings=fs.readFileSync(path.join(rootDir,'netlify.toml'),'utf8');
  assert.ok(settings.includes('ignore = "test \\"$CONTEXT\\" != \\"deploy-preview\\""'));
});
