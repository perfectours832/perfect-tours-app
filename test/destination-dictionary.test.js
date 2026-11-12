'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const context = vm.createContext({URL, AbortController, setInterval, clearInterval});
for (const file of ['destination-guides-data.js','destination-country-reference.js',
  'destination-catalog.js','destination-guide.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context);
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
test('every available guide shows at most one consistent expandable dictionary',()=>{
  for(const dest of ['גיאורגיה','יוון','רוסיה','איטליה','בלגיה','יפן','ארצות הברית']) {
    const html=render(dest);
    assert.equal((html.match(/class="dg-disclosure dg-dictionary"/g)||[]).length,1,dest);
    assert.match(html,/class="dg-phrases"/,dest);
  }
});
test('generic countries provide 13 clearly identified external translation actions',()=>{
  for (const dest of ['איטליה','בלגיה','יפן']) {
    const html=render(dest);
    assert.equal((html.match(/data-dg-translate="/g)||[]).length,13,dest);
    assert.match(html,/Google Translate/);
    assert.match(html,/תרגום והשמעה/);
    assert.doesNotMatch(html,/dg-phrase-native/, 'Do not invent local phrase translations');
  }
});
test('multilingual destinations get separate selectable language options',()=>{
  const html=render('בלגיה');
  assert.match(html,/data-dg-language/);
  for (const code of ['nl','fr','de']) assert.match(html,new RegExp('value="'+code+'"'));
});
test('curated phrasebooks retain native text instead of external placeholder links',()=>{
  const georgia=render('גיאורגיה');
  assert.match(georgia,/გამარჯობა/);
  assert.doesNotMatch(georgia,/data-dg-translate/);
  const greece=render('יוון');
  assert.match(greece,/Ευχαριστώ/);
  assert.doesNotMatch(greece,/data-dg-translate/);
});
test('generic dictionaries also work when the client language is English',()=>{
  const html=render('איטליה','en');
  assert.match(html,/Translate &amp; listen/);
  assert.match(html,/sl=en/);
  assert.match(html,/tl=it/);
});
test('no invented translations if destination has no known language',()=>{
  assert.doesNotMatch(render('אנטארקטיקה'),/data-dg-translate/);
});
