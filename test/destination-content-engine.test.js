'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

const runtime=vm.createContext({URL,AbortController,setInterval,clearInterval});
const root=path.resolve(__dirname,'..');
for(const file of ['destination-guides-data.js','destination-content-engine.js',
  'destination-country-reference.js','destination-catalog.js',
  'destination-hebrew-pronunciation.js','destination-phrase-library.js','destination-guide.js']){
  vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),runtime);
}
const guides=runtime.DestinationCatalog.list();
const library=runtime.DestinationPhraseLibrary;
const engine=runtime.DestinationContentEngine;
test('reference-based enrichment expands all generic country tips and facts without inventing live verification',()=>{
  assert.equal(guides.length,252);
  for(const guide of guides){
    assert.ok(guide.facts?.length>=1,guide.code+' facts');
    assert.ok(guide.tips?.length>=2,guide.code+' tips');
    if(!guide.generic)continue;
    assert.equal(guide.contentQuality.kind,'structured-reference',guide.code);
    assert.equal(guide.contentQuality.lastVerified,null,guide.code);
    assert.ok(guide.contentQuality.requiresLiveVerification.includes('visa'));
    assert.ok(guide.contentQuality.requiresLiveVerification.includes('safety'));
    if(guide.capital?.names?.en){
      assert.ok(guide.facts.some(item=>item.text?.en?.includes(guide.capital.names.en)),guide.code);
    }
    if(guide.currency?.code){
      assert.ok(guide.tips.some(item=>/exchange fees/.test(item.text?.en||'')),guide.code);
    }
  }
});
test('a curated guide and a test-only reference object are not mutated',()=>{
  const curated=runtime.DestinationCatalog.get('GE');
  assert.ok(!curated.generic);
  assert.equal(engine.enrich(curated),curated);
  const record={generic:true,code:'TEST',names:{he:'מדינה',en:'Country'},
    facts:[],tips:[],capital:{names:{he:'בירה',en:'Capital'}},
    languages:[],currency:{}};
  const out=engine.enrich(record);
  assert.equal(record.facts.length,0);
  assert.equal(record.tips.length,0);
  assert.ok(out.facts.length>0);
});
test('Hebrew pronunciation is bound to the exact native phrase and never silently guessed',()=>{
  for(const [country,word,hebrew] of [
    ['IT','grazie','גְרַאצְיֶה'],['FR','merci','מֶרְסִי'],['AE','شكرا','שֻכְּרַן']
  ]){
    const language=runtime.DestinationCatalog.get(country).languages[0].code;
    const found=library.lookup(language,country).find(item=>item.native===word);
    assert.equal(found?.pronunciationHe,hebrew,country);
    assert.equal(runtime.DestinationHebrewPronunciation.get(language,found.id,word+'!'),'');
  }
  assert.equal(library.lookup('ja','JP').filter(item=>item.pronunciationHe).length,13);
  for(const language of ['it','fr','ar']){
    assert.equal(library.lookup(language).filter(item=>item.pronunciationHe).length,13);
  }
});
test('all destinations receive a machine-readable report with explicit missing regions',()=>{
  const report=engine.audit(guides,library);
  assert.equal(report.total,252);
  assert.equal(report.withFacts,252);
  assert.equal(report.withTips,252);
  assert.ok(report.withNativePhrases>=240);
  assert.ok(report.withHebrewPronunciation>=50);
  assert.ok(report.missing.some(x=>x.country==='AQ'&&x.reason==='no-language'));
  assert.ok(report.issues.some(x=>x.reason==='hebrew-pronunciation-incomplete'));
});
test('new scripts load before country reference and phrase library without disrupting Codex PWA',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const assets=['destination-content-engine.js','destination-country-reference.js',
    'destination-hebrew-pronunciation.js','destination-phrase-library.js'];
  for(let i=0;i<assets.length;i++)assert.ok(html.includes('src="'+assets[i]+'"'),assets[i]);
  assert.ok(html.indexOf('destination-content-engine.js')<html.indexOf('destination-country-reference.js'));
  assert.ok(html.indexOf('destination-hebrew-pronunciation.js')<html.indexOf('destination-phrase-library.js'));
  for(const item of ['pwa-entry.js','pwa-install.js','client-content-guard.js'])
    assert.ok(html.includes(item),item);
});
