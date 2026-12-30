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
test('official Israeli travel resources are linked for all overseas generic guides, never for Israel or Antarctica',()=>{
  const generic=guides.filter(g=>g.generic);
  assert.equal(generic.length,251);
  const mission='https://www.gov.il/he/departments/dynamiccollectors/israeli-consular-services';
  const warning='https://www.gov.il/he/departments/dynamiccollectors/travel-warnings-nsc';
  let overseas=0;
  for(const g of generic){
    const entries=(g.embassy||[]);
    assert.ok(!entries.some(e=>/google.com\/search/.test(e.url)),g.code+' no unofficial embassy Google search');
    if(['IL','AQ'].includes(g.code)){
      assert.equal(entries.some(e=>e.url===mission),false,g.code+' is not an overseas destination');
      assert.equal(g.tips.some(t=>t.sourceId==='israel-nsc-travel-warnings'),false,g.code+' no outbound travel warnings');
      continue;
    }
    overseas++;
    const found=entries.find(e=>e.url===mission);
    assert.ok(found,g.code+' should link the real MFA mission directory');
    assert.ok(/לא בכל יעד/.test(found.text.he),g.code+' must not promise an in-country mission');
    assert.ok(g.sources.some(s=>s.id==='israel-missions-directory'&&s.url===mission),g.code+' MFA attribution');
    assert.ok(g.sources.some(s=>s.id==='israel-nsc-travel-warnings'&&s.url===warning),g.code+' advisory attribution');
    assert.ok(g.tips.some(item=>item.sourceId==='israel-nsc-travel-warnings'),g.code+' official travel warnings linked from tips');
    assert.equal(g.contentQuality.lastVerified,null,g.code+' source links do not certify live accuracy');
  }
  assert.equal(overseas,249);
});

test('only 27 EU member states receive sourced 112; non-EU emergency numbers are never guessed',()=>{
  const eu=new Set(['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU',
    'IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE']);
  assert.equal(eu.size,27);
  const generic=guides.filter(g=>g.generic);
  let added=0;
  for(const g of generic){
    const number=(g.emergency||[]).filter(item=>item.number==='112');
    if(eu.has(g.code)){
      assert.equal(number.length,1,g.code+' verified 112');
      assert.equal(number[0].sourceId,'eu-emergency-112',g.code);
      assert.ok(g.sources.some(s=>s.id==='eu-emergency-112'&&s.url==='https://digital-strategy.ec.europa.eu/en/policies/112'),g.code);
      added++;
    }else{
      assert.equal(number.length,0,g.code+' cannot infer 112 outside the EU');
      assert.equal(g.sources.filter(s=>s.id==='eu-emergency-112').length,0,g.code);
    }
  }
  assert.equal(added,27);
  assert.equal(runtime.DestinationCatalog.get('GE').emergency[0].number,'112',
    'Georgia retains its separately sourced curated emergency number');
});

test('practical information appears in the actual guide without adding a new dictionary or changing the six tiles',()=>{
  const doc={hidden:false,addEventListener(){},removeEventListener(){},createElement(){return {}}};
  const host={innerHTML:'',ownerDocument:doc,dataset:{},classList:{add(){},remove(){}},
    setAttribute(){},removeAttribute(){},querySelector(){return null;},querySelectorAll(){return []},
    addEventListener(){},removeEventListener(){}};
  const mounted=runtime.DestinationGuide.mount(host,{trip:{destination:'איטליה'},language:'he'});
  assert.equal((host.innerHTML.match(/data-guide-card=/g)||[]).length,6);
  assert.match(host.innerHTML,/dg-travel/);
  assert.match(host.innerHTML,/tel:112/);
  assert.match(host.innerHTML,/israeli-consular-services/);
  assert.match(host.innerHTML,/travel-warnings-nsc/);
  assert.match(host.innerHTML,/מדברים מקומית/);
  mounted.destroy();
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
