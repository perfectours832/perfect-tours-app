'use strict';
// Wave 9: explicit Cantonese/Mandarin separation for Hong Kong and Macao.
// Mandarin phonetics must NEVER be shown as Cantonese; audio is only available
// when a properly tagged device voice actually exists.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const rootDir=path.resolve(__dirname,'..');
const ctx=vm.createContext({URL,AbortController,setInterval,clearInterval,setTimeout,clearTimeout});
for(const file of [
  'destination-guides-data.js','destination-content-engine.js','destination-country-reference.js',
  'destination-catalog.js','destination-hebrew-pronunciation.js','destination-phrase-library.js',
  'destination-speech.js','destination-guide.js'
])vm.runInContext(fs.readFileSync(path.join(rootDir,file),'utf8'),ctx,{filename:file});
const lib=ctx.DestinationPhraseLibrary, phon=ctx.DestinationHebrewPronunciation;
const phrase=(lang,country,id)=>lib.lookup(lang,country).find(x=>x.id===id);
function runtime(voiceLang){
  const voices=voiceLang?[{name:'Test '+voiceLang,lang:voiceLang,localService:true}]:[];
  const sent=[];
  return {sent,platform:{
    speechSynthesis:{getVoices(){return voices},speak(utterance){sent.push(utterance)},cancel(){},
      addEventListener(){},removeEventListener(){}},
    SpeechSynthesisUtterance:class{constructor(text){this.text=text}},
    setTimeout(){return 0},clearTimeout(){}
  }};
}
function mount(countryCode){
  const g=ctx.DestinationCatalog.get(countryCode);
  const events={},phraseList={innerHTML:''},hint={textContent:'',hidden:true};
  const doc={hidden:false,addEventListener(){},removeEventListener(){},createElement(){return {className:'',textContent:''}}};
  const host={innerHTML:'',ownerDocument:doc,dataset:{},
    classList:{add(){},remove(){}},setAttribute(){},removeAttribute(){},
    querySelector(sel){return sel==='[data-dg-phrase-list]'?phraseList:
      sel==='[data-dg-arabic-note]'?hint:null},
    querySelectorAll(){return []},addEventListener(name,fn){events[name]=fn},removeEventListener(){}};
  const mounted=ctx.DestinationGuide.mount(host,{trip:{destination:g.names.he},language:'he',active:false});
  return {host,events,phraseList,hint,destroy(){mounted.destroy()}};
}
test('Hong Kong and Macao have Cantonese FIRST and retain Mandarin and English/Portuguese',()=>{
  for(const [code,expected] of [['HK',['yue','zh','en']],['MO',['yue','zh','pt']]]){
    const g=ctx.DestinationCatalog.get(code);
    assert.deepEqual(Array.from(g.languages,x=>x.code),expected,code+' registered language order');
    assert.equal(g.languages[0].names.he,'קנטונזית');
    assert.equal(g.languages[1].names.he,'סינית מנדרינית');
    assert.equal(g.languages[0].locale,'yue-'+code);
    assert.equal(g.languages[1].locale,'zh-'+code);
  }
  assert.deepEqual(Array.from(ctx.DestinationCatalog.get('TW').languages,x=>x.code),['zh']);
});
test('All 13 Cantonese native text and Jyutping/Hebrew pairs are complete and EXACT match',()=>{
  const expected=[
    ['你好','nei5 hou2'],['早晨','zou2 san4'],['你好','nei5 hou2'],
    ['早唞','zou2 tau2'],['多謝','do1 ze6'],['多謝晒','do1 ze6 saai3'],
    ['唔該','m4 goi1'],['唔好意思','m4 hou2 ji3 si1'],['拜拜','baai1 baai3'],
    ['係','hai6'],['唔係','m4 hai6'],['呢個幾多錢？','ni1 go3 gei2 do1 cin2'],
    ['廁所喺邊度？','ci3 so2 hai2 bin1 dou6']
  ];
  const ids=lib.ids;
  for(const country of ['HK','MO']){
    const rows=lib.lookup('yue',country);
    assert.equal(rows.length,13);
    for(const [i,x] of rows.entries()){
      assert.equal(x.id,ids[i],country+' id');
      assert.equal(x.native,expected[i][0],country+' '+x.id+' native');
      assert.equal(x.romanization,expected[i][1],country+' '+x.id+' jyutping');
      assert.match(x.pronunciationHe,/[א-ת]/,country+' '+x.id+' Hebrew');
      assert.equal(phon.get('yue',x.id,x.native),x.pronunciationHe,country+' '+x.id+' aligned phonetic');
      assert.equal(phon.get('yue',x.id,x.native+' typo'),'',
        'changing Cantonese source must not inherit pronunciation');
    }
  }
});
test('Cantonese and Mandarin must never share Mandarin phonetics by accident',()=>{
  for(const country of ['HK','MO']){
    const cantonese=lib.lookup('yue',country),mandarin=lib.lookup('zh',country);
    assert.equal(mandarin.length,13);
    assert.equal(mandarin.filter(x=>x.pronunciationHe).length,13);
    for(const id of ['good_morning','good_night','thank_you','please','no','how_much','where_is_the_toilet']){
      assert.notEqual(phrase('yue',country,id).native,phrase('zh',country,id).native,country+' '+id);
      assert.notEqual(phrase('yue',country,id).pronunciationHe,phrase('zh',country,id).pronunciationHe);
    }
  }
  assert.equal(phrase('zh','TW','thank_you').native,'謝謝',
    'Taiwan traditional Mandarin must retain original correct traditional writing');
  assert.equal(phrase('zh','CN','thank_you').native,'谢谢',
    'Mainland Mandarin unchanged');
});
test('Cantonese evening greeting and verb-based yes/no restrictions are visible to travelers',()=>{
  for(const code of ['HK','MO']){
    const u=mount(code),html=u.host.innerHTML;
    assert.match(html,/קנטונזית מדוברת/);
    assert.match(html,/אינו משקף את הטונים/);
    assert.match(html,/ערב טוב \(בקנטונזית נהוג לומר שלום\)/);
    assert.match(html,/כן \(תלוי בשאלה\)/);
    assert.match(html,/לא \(תלוי בשאלה\)/);
    assert.match(html,/על שירות אומרים 唔該/);
    u.destroy();
  }
});
test('All three language options render and switching does not retain obsolete dialect note',()=>{
  for(const code of ['HK','MO']){
    const u=mount(code),g=ctx.DestinationCatalog.get(code);
    const options=g.languages.map(l=>l.code);
    for(const opt of options)assert.ok(u.host.innerHTML.includes('value="'+opt+'"'),code+' '+opt);
    assert.equal((u.host.innerHTML.match(/<li class="dg-phrase"/g)||[]).length,13);
    for(const opt of options.slice(1)){
      u.events.change({target:{value:opt,matches:s=>s==='[data-dg-language]'}});
      const rows=u.phraseList.innerHTML.match(/<li class="dg-phrase"/g)||[];
      assert.equal(rows.length,13,code+' '+opt);
      assert.equal((u.phraseList.innerHTML.match(/data-dg-speak="/g)||[]).length,13);
      if(opt==='zh'){
        assert.match(u.hint.textContent,/מנדרינית/);
        assert.match(u.phraseList.innerHTML,/謝謝/);
        assert.ok(!u.phraseList.innerHTML.includes('多謝晒'));
      }else{
        assert.equal(u.hint.hidden,true,'other language must hide Chinese note');
      }
    }
    u.events.change({target:{value:'yue',matches:s=>s==='[data-dg-language]'}});
    assert.match(u.hint.textContent,/קנטונזית מדוברת/);
    assert.match(u.phraseList.innerHTML,/多謝晒/);
    u.destroy();
  }
});
test('Cantonese device audio accepts only yue tags or Hong Kong/Macao Chinese voice tags',()=>{
  const accepted=['yue-HK','yue-MO','yue','zh-HK','zh-MO'];
  const denied=['zh-CN','zh-TW','zh-SG','en-US','zh','cmn-CN'];
  for(const lang of accepted.concat(denied)){
    const p=runtime(lang),c=ctx.DestinationSpeech.create({
      languageCode:'yue',locale:'yue-HK',
      allowedVoiceLocales:['yue','yue-HK','yue-MO','zh-HK','zh-MO']
    },p.platform);
    assert.equal(c.supports({native:'早晨',languageCode:'yue'}),accepted.includes(lang),lang+' Cantonese voice safety');
    assert.equal(c.supports({native:'你好',languageCode:'zh'}),false,
      lang+' no Cantonese controller should play Mandarin phrase');
    c.destroy();
  }
});
test('Mandarin backup accepts Mandarin voices but NEVER labels Cantonese voices as Mandarin',()=>{
  const allowed=['zh-CN','zh-TW','zh-SG'];
  for(const lang of [...allowed,'zh-HK','zh-MO','yue-HK','en-US']){
    const p=runtime(lang),c=ctx.DestinationSpeech.create({
      languageCode:'zh',locale:'zh-HK',allowedVoiceLocales:allowed
    },p.platform);
    assert.equal(c.supports({native:'謝謝',languageCode:'zh'}),allowed.includes(lang),lang+' Mandarin voice');
    assert.equal(c.supports({native:'多謝',languageCode:'yue'}),false);
    c.destroy();
  }
});
test('RTL keeps Hebrew and Hebrew transcription RIGHT, local Cantonese text LEFT below speaker',()=>{
  const css=fs.readFileSync(path.join(rootDir,'destination-guide.css'),'utf8');
  assert.match(css,/\.dg-phrase-layout \{ display: grid; grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\); direction: rtl;/);
  for(const country of ['HK','MO']){
    const u=mount(country),rows=u.host.innerHTML.match(/<li class="dg-phrase"[^>]*>[\s\S]*?<\/li>/g)||[];
    assert.equal(rows.length,13);
    for(const row of rows){
      const parts=['class="dg-phrase-meaning"','class="dg-phrase-phonetic','class="dg-phrase-local"','class="dg-phrase-audio"','class="dg-phrase-native"'].map(x=>row.indexOf(x));
      assert.ok(parts.every((x,i)=>x>=0&&(i===0||x>parts[i-1])));
      assert.ok(!row.includes('dg-phrase-phonetic-missing'));
    }
    u.destroy();
  }
});
test('Georgia and the corrected Arabic phrasebooks retain no/price and native tone warnings',()=>{
  const ge=ctx.DestinationCatalog.get('GE'),canon=lib.lookup('ka','GE');
  assert.equal(ge.phrases.length,13);
  assert.equal(canon.find(x=>x.id==='no').native,'არა');
  assert.equal(ge.phrases.find(x=>x.id==='no').native,'არა');
  for(const [country,native] of [['EG','بكام ده؟'],['JO','قديش هادا؟'],['MA','بشحال هادا؟']])
    assert.equal(phrase('ar',country,'how_much').native,native);
});
test('Production remains blocked: only no-deploy-credit Preview is allowed',()=>{
  const conf=fs.readFileSync(path.join(rootDir,'netlify.toml'),'utf8');
  assert.ok(conf.includes('ignore = "test \\"$CONTEXT\\" != \\"deploy-preview\\""'));
});
