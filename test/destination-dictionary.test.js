'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root=path.resolve(__dirname,'..');
const context = vm.createContext({URL, AbortController, setInterval, clearInterval});
for (const file of ['destination-guides-data.js','destination-country-reference.js',
  'destination-catalog.js','destination-phrase-library.js','destination-guide.js']) {
  vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context);
}
function render(destination, language='he') {
  const doc={hidden:false,addEventListener(){},removeEventListener(){},
    createElement:()=>({className:'',textContent:''})};
  const host={innerHTML:'',ownerDocument:doc,dataset:{},
    classList:{add(){},remove(){}},setAttribute(){},removeAttribute(){},
    querySelector(){return null},querySelectorAll(){return []},
    addEventListener(){},removeEventListener(){}};
  const controller=context.DestinationGuide.mount(host,
    {trip:{destination},language,active:false});
  const html=host.innerHTML;
  controller.destroy();
  return html;
}
test('all countries with a recorded language have exactly one consistent phrasebook panel',()=>{
  const guides=context.DestinationCatalog.list();
  assert.equal(guides.length,252);
  for(const guide of guides) {
    const html=render(guide.names.he);
    const count=(html.match(/class="dg-disclosure dg-dictionary"/g)||[]).length;
    if(guide.languages?.length) {
      assert.equal(count,1,guide.code);
      assert.match(html,/class="dg-phrases"/,guide.code);
    } else assert.equal(count,0,guide.code);
  }
});
test('generic guides render sourced local phrases in popular destinations',()=>{
  for(const [destination, word] of [
    ['איטליה','grazie'],['צרפת','merci'],['יפן','ありがとうございます'],
    ['איחוד האמירויות','شكرا'],['תאילנד','ขอบคุณ'],
    ['סין','谢谢'],['מונטנגרו','хвала'],['סיישל','merci'],
    ['זנזיבר','asante'],['באלי','terima kasih']
  ]) {
    const html=render(destination);
    assert.match(html,new RegExp(word),destination);
    assert.equal((html.match(/data-dg-fallback-phrase="/g)||[]).length,13,destination);
    assert.match(html,/מקור הביטויים ורישיון השימוש/,destination);
  }
});
test('each generic country shows inline native phrases and no external translation actions',()=>{
  const library=context.DestinationPhraseLibrary;
  assert.ok(library.supportedCodes.length>=100);
  for(const country of context.DestinationCatalog.list().filter(g=>g.generic && !(g.phrases||[]).length && g.languages?.length)) {
    const html=render(country.names.he);
    const verified=library.lookup(country.languages[0].code,country.code).length;
    assert.equal((html.match(/data-dg-fallback-phrase="/g)||[]).length,13,country.code);
    assert.doesNotMatch(html,/data-dg-translate|dg-phrase-translate/,country.code);
    assert.equal((html.match(/class="dg-phrase-native"/g)||[]).length,verified,country.code);
    if(!verified) assert.match(html,/הביטוי בשפה הזו עדיין אינו זמין/,country.code);
    if(verified) assert.equal((html.match(/data-dg-speak="/g)||[]).length,verified,country.code);
  }
});
test('multilingual destinations provide language selectors with all published languages',()=>{
  const html=render('בלגיה');
  assert.match(html,/data-dg-language/);
  for(const code of ['nl','fr','de']) assert.match(html,new RegExp('value="'+code+'"'));
  const hongkong=render('הונג קונג');
  // HK and Macao now show *spoken Cantonese* first, retaining Mandarin as
  // an explicit additional option. Never confuse Cantonese 多謝 with Mandarin 謝謝.
  assert.match(hongkong,/多謝/);
  assert.match(hongkong,/קנטונזית מדוברת/);
  for(const code of ['yue','zh','en'])
    assert.match(hongkong,new RegExp('value="'+code+'"'));
  assert.doesNotMatch(hongkong,/謝謝|谢谢/);
  const macao=render('מקאו');
  assert.match(macao,/多謝/);
  for(const code of ['yue','zh','pt'])
    assert.match(macao,new RegExp('value="'+code+'"'));
  const mainland=render('סין');
  assert.match(mainland,/谢谢/);
});
test('curated Georgian, Greek, Russian and Spanish phrasebooks remain unchanged',()=>{
  for(const [name,original] of [
    ['גיאורגיה','გამარჯობა'],['יוון','Ευχαριστώ'],
    ['רוסיה','Спасибо'],['ספרד','Hola']
  ]) {
    const html=render(name);
    assert.match(html,new RegExp(original),name);
    assert.equal((html.match(/class="dg-disclosure dg-dictionary"/g)||[]).length,1,name);
    assert.doesNotMatch(html,/data-dg-fallback-phrase=/,name);
  }
});
test('English client language keeps all phrase content inside the app',()=>{
  const html=render('איטליה','en');
  assert.match(html,/Grazie|grazie/);
  assert.match(html,/data-dg-speak=/);
  assert.doesNotMatch(html,/data-dg-translate|dg-phrase-translate/);
});
test('newly sourced Bhutan phrases render, while Antarctica has no invented language',()=>{
  const bhutan=render('בהוטן');
  assert.equal((bhutan.match(/class="dg-phrase-native"/g)||[]).length,13);
  assert.match(bhutan,/བཀའ་དྲིན་ཆེ/);
  assert.doesNotMatch(render('אנטארקטיקה'),/class="dg-disclosure dg-dictionary"/);
});

test('switching language replaces native phrases and their audio language without outside translation',()=>{
  const phraseList={innerHTML:''};
  let change;
  const doc={hidden:false,addEventListener(){},removeEventListener(){}};
  const host={
    innerHTML:'',dataset:{},ownerDocument:doc,
    classList:{add(){},remove(){}},setAttribute(){},removeAttribute(){},
    querySelector(selector){return selector==='[data-dg-phrase-list]'?phraseList:null;},
    querySelectorAll(){return [];},
    addEventListener(type,handler){if(type==='change')change=handler;},
    removeEventListener(){}
  };
  const controller=context.DestinationGuide.mount(host,{trip:{destination:'בלגיה'},language:'he'});
  assert.match(host.innerHTML,/dank je/);
  change({target:{matches(selector){return selector==='[data-dg-language]';},value:'fr'}});
  assert.match(phraseList.innerHTML,/merci/);
  assert.doesNotMatch(phraseList.innerHTML,/dank je/);
  assert.match(phraseList.innerHTML,/lang="fr-BE"/);
  assert.doesNotMatch(phraseList.innerHTML,/data-dg-translate|dg-phrase-translate/);
  assert.equal((phraseList.innerHTML.match(/data-dg-fallback-phrase="/g)||[]).length,13);
  controller.destroy();
});

test('unavailable Bolivian Quechua phrases show explicit gaps, no bogus audio or external links',()=>{
  const phraseList={innerHTML:''};
  let onChange;
  const doc={hidden:false,addEventListener(){},removeEventListener(){},
    createElement:()=>({className:'',textContent:''})};
  const host={innerHTML:'',dataset:{},ownerDocument:doc,
    classList:{add(){},remove(){}},setAttribute(){},removeAttribute(){},
    querySelector(selector){return selector==='[data-dg-phrase-list]'?phraseList:null;},
    querySelectorAll(){return [];},
    addEventListener(type,fn){if(type==='change')onChange=fn;},removeEventListener(){}};
  const controller=context.DestinationGuide.mount(host,{trip:{destination:'בוליביה'},language:'he'});
  try {
    assert.equal(typeof onChange,'function');
    onChange({target:{matches(selector){return selector==='[data-dg-language]';},value:'qu'}});
    const html=phraseList.innerHTML;
    assert.equal((html.match(/data-dg-fallback-phrase="/g)||[]).length,13);
    assert.equal((html.match(/data-dg-speak="/g)||[]).length,0);
    assert.match(html,/הביטוי בשפה הזו עדיין אינו זמין/);
    assert.doesNotMatch(html,/data-dg-translate|dg-phrase-translate/);
  } finally {controller.destroy();}
});

test('the inline speaker plays its selected native phrase without opening external pages',async()=>{
  const spoken=[];
  const previous=context.DestinationSpeech;
  context.DestinationSpeech={create(options){
    return {
      busy:false, supports:phrase=>Boolean(phrase?.native && phrase.languageCode===options.languageCode),
      async speak(phrase){spoken.push({text:phrase.native,lang:phrase.languageCode});return {ok:true};},
      stop(){},destroy(){}
    };
  }};
  try {
    const listeners={};
    const button={dataset:{dgSpeak:'4'},hidden:true,setAttribute(){}};
    const status={textContent:'',hidden:true};
    const doc={hidden:false,addEventListener(){},removeEventListener(){}};
    const host={
      innerHTML:'',dataset:{},ownerDocument:doc,
      classList:{add(){},remove(){}},setAttribute(){},removeAttribute(){},
      querySelector(selector){return selector==='.dg-speech-status'?status:null;},
      querySelectorAll(selector){return selector==='[data-dg-speak]'?[button]:[];},
      contains(value){return value===button;},
      addEventListener(type,handler){listeners[type]=handler;},
      removeEventListener(){}
    };
    const controller=context.DestinationGuide.mount(host,{trip:{destination:'איטליה'},language:'he'});
    controller.setActive(true);
    assert.equal(button.hidden,false,'Matching local voice shows the native audio button');
    await listeners.click({target:{closest(){return button;}}});
    assert.deepEqual(spoken,[{text:'grazie',lang:'it'}]);
    assert.doesNotMatch(host.innerHTML,/data-dg-translate|dg-phrase-translate/);
    controller.destroy();
  } finally {
    context.DestinationSpeech=previous;
  }
});

test('all dictionaries use right-side Hebrew and phonetics with left-side speaker and native word',()=>{
  const css=fs.readFileSync(path.join(root,'destination-guide.css'),'utf8');
  assert.ok(css.includes('.dg-phrase-layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); direction: rtl;'));
  assert.ok(css.includes('.dg-phrase-audio { display: flex;'));
  for(const destination of ['יוון','ספרד','איטליה','צרפת','איחוד האמירויות','יפן','בלגיה','בהוטן']){
    const html=render(destination);
    const rows=html.match(/<li class="dg-phrase"[^>]*>[\s\S]*?<\/li>/g)||[];
    assert.ok(rows.length>=11,destination);
    for(const [index,row] of rows.entries()){
      const right=row.indexOf('class="dg-phrase-meaning"');
      const left=row.indexOf('class="dg-phrase-local"');
      const audio=row.indexOf('class="dg-phrase-audio"');
      const phonetic=row.indexOf('class="dg-phrase-phonetic');
      assert.ok(row.includes('class="dg-phrase-layout" dir="rtl"'),destination+' row '+index);
      assert.ok(right>=0&&right<left,destination+' meaning on right');
      assert.ok(phonetic>right&&phonetic<left,destination+' Hebrew phonetics directly under meaning');
      assert.ok(audio>left,destination+' audio in local-language column');
      const native=row.indexOf('class="dg-phrase-native"');
      const missing=row.indexOf('class="dg-phrase-unavailable"');
      assert.ok((native>audio)||(missing>audio),destination+' native below speaker');
      assert.ok(!row.includes('dg-phrase-latin'),destination+' should not substitute Latin for Hebrew');
    }
  }
});
