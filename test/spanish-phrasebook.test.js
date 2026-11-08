'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const ctx=vm.createContext({URL,AbortController,setInterval,clearInterval});
for(const filename of ['destination-guides-data.js','destination-country-reference.js','destination-catalog.js','destination-guide.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',filename),'utf8'),ctx);
}
function guide(dest){
  const doc={hidden:false,addEventListener(){},removeEventListener(){},createElement(){return {className:'',textContent:''}}};
  const el={innerHTML:'',dataset:{},ownerDocument:doc,classList:{add(){},remove(){}},setAttribute(){},removeAttribute(){},querySelector(){return null},querySelectorAll(){return []},addEventListener(){},removeEventListener(){}};
  const mounted=ctx.DestinationGuide.mount(el,{trip:{destination:dest},language:'he'});
  mounted.destroy();return el.innerHTML;
}
test('Spain and Spanish cities show a local dictionary with native Spanish and Hebrew phonetics',()=>{
  for(const dest of ['ספרד','מדריד','ברצלונה, ספרד']){
    const g=ctx.DestinationCatalog.resolve(dest);
    assert.equal(g.code,'ES');
    assert.equal(g.phrases.length,13);
    const html=guide(dest);
    assert.equal((html.match(/class="dg-disclosure dg-dictionary"/g)||[]).length,1);
    assert.match(html,/Hola/);
    assert.match(html,/אוֹלָה/);
    assert.match(html,/Gracias/);
    assert.match(html,/¿Cuánto cuesta\?/);
    assert.doesNotMatch(html,/data-dg-translate/,'Spanish should not show the generic fallback');
  }
});
test('Adding Spanish leaves the existing Georgia, Greece and Russia phrasebooks intact',()=>{
  for(const code of ['GE','GR','RU']) assert.ok(ctx.DestinationCatalog.get(code).phrases.length>=10);
});
