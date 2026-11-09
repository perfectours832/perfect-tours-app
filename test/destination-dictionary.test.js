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
    assert.match(html,/מקור וייחוס/,destination);
  }
});
test('each generic country shows verified source entries or explicitly labeled external links',()=>{
  const library=context.DestinationPhraseLibrary;
  assert.ok(library.supportedCodes.length>=100);
  for(const country of context.DestinationCatalog.list().filter(g=>g.generic && !(g.phrases||[]).length && g.languages?.length)) {
    const html=render(country.names.he);
    const verified=library.lookup(country.languages[0].code,country.code).length;
    assert.equal((html.match(/data-dg-fallback-phrase="/g)||[]).length,13,country.code);
    assert.equal((html.match(/data-dg-translate="/g)||[]).length,13,country.code);
    assert.equal((html.match(/class="dg-phrase-native"/g)||[]).length,verified,country.code);
    if(!verified) assert.match(html,/לתרגום חיצוני/,country.code);
  }
});
test('multilingual destinations provide language selectors with all published languages',()=>{
  const html=render('בלגיה');
  assert.match(html,/data-dg-language/);
  for(const code of ['nl','fr','de']) assert.match(html,new RegExp('value="'+code+'"'));
  const hongkong=render('הונג קונג');
  assert.match(hongkong,/謝謝/);
  assert.doesNotMatch(hongkong,/谢谢/);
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
test('English client language displays sourced phrases and external translation links',()=>{
  const html=render('איטליה','en');
  assert.match(html,/Grazie|grazie/);
  assert.match(html,/Translate &amp; listen/);
  assert.match(html,/sl=en/);
  assert.match(html,/tl=it/);
});
test('unverified languages and destinations without known language are not invented',()=>{
  const bhutan=render('בהוטן');
  assert.equal((bhutan.match(/class="dg-phrase-native"/g)||[]).length,0);
  assert.match(bhutan,/לתרגום חיצוני/);
  assert.doesNotMatch(render('אנטארקטיקה'),/class="dg-disclosure dg-dictionary"/);
});

test('switching language replaces the displayed native phrases and translation targets',()=>{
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
  assert.match(phraseList.innerHTML,/tl=fr/);
  assert.equal((phraseList.innerHTML.match(/data-dg-fallback-phrase="/g)||[]).length,13);
  controller.destroy();
});
