'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const rootDir=path.resolve(__dirname,'..');
const ctx=vm.createContext({});
for(const file of ['destination-hebrew-pronunciation.js','destination-phrase-library.js','destination-guides-data.js','destination-country-reference.js','destination-catalog.js'])
 vm.runInContext(fs.readFileSync(path.join(rootDir,file),'utf8'),ctx,{filename:file});
const lib=ctx.DestinationPhraseLibrary,phon=ctx.DestinationHebrewPronunciation;
const changed=["rw","rn","ps","tk","kl","dz","ti","dv","my","ta","ur","gl","mi","eu","lb","ny","pap","ln","st","tl","ch","ff","gn","ht","mg","tn","fj","to","sn","sg","ay","gv","mh","la","ss","nd","nr","na","kg"];
const rawCsv=fs.readFileSync(path.join(rootDir,'docs/DICTIONARY-AUDIT-ALL-252-LANGUAGES-2026-11-13.csv'),'utf8');
const records=rawCsv.trimEnd().split(/\r?\n/).slice(1).map(line=>line.replace(/^"|"$/g,'').split('","'));
test('Every changed country-language combination exactly matches its audit row',()=>{
 let measured=0;
 for(const r of records){
  const [country,,language]=r;
  if(!changed.includes(language))continue;
  const rows=lib.lookup(language,country);
  const count=rows.filter(x=>x.native).length,hebrew=rows.filter(x=>/[א-ת]/.test(x.pronunciationHe||'')).length;
  assert.equal(count,Number(r[6]),country+'/'+language+' translated slots match source audit');
  assert.equal(hebrew,Number(r[7]),country+'/'+language+' Hebrew aids match source audit');
  assert.equal(rows.length,count,country+'/'+language+' lookup excludes honestly missing entries');
  assert.equal(rows.filter(x=>x.native&&x.pronunciationHe).length,hebrew);
  for(const x of rows){
   assert.equal(x.pronunciationHe,phon.get(language,x.id,x.native)||phon.get(lib.variant(language,country),x.id,x.native)||'',
     country+'/'+language+':'+x.id+' aligned phonetics');
   // Country-specific island spellings must have their own reading aids.
   if(language==='pap' && ['AW','BQ'].includes(country)) {
     const variant=lib.variant(language,country);
     assert.ok(variant.startsWith('pap-'));
   }
  }
  measured++;
 }
 assert.equal(measured,49,'All edited country-language pairs covered');
});
test('Papiamento spelling variants preserve native meaning AND regional readings',()=>{
 const aw=Object.fromEntries(lib.lookup('pap','AW').map(x=>[x.id,x]));
 const cw=Object.fromEntries(lib.lookup('pap','CW').map(x=>[x.id,x]));
 const bq=Object.fromEntries(lib.lookup('pap','BQ').map(x=>[x.id,x]));
 assert.equal(aw.thank_you_very_much.native,'Mashi danki');
 assert.equal(cw.thank_you_very_much.native,'Masha danki');
 assert.equal(aw.how_much.native,'Cuanto esaki ta costa?');
 assert.equal(cw.how_much.native,'Kuantu esaki ta kosta?');
 assert.equal(bq.where_is_the_toilet.native,'Unda e baño mas serka ta?');
 for(const v of [aw.thank_you_very_much,aw.how_much,bq.where_is_the_toilet])
  assert.match(v.pronunciationHe,/[א-ת]/);
});
test('Unknown regional words remain missing rather than invented',()=>{
 for(const [country,language] of [['BO','qu'],['IQ','ku']]){
  const rows=lib.lookup(language,country);
  assert.equal(rows.length,0,country+'/'+language+' cannot be replaced by another dialect');
 }
 assert.ok(lib.lookup('gn','PY').length<13,'Guarani pending phrases remain explicit');
 assert.ok(lib.lookup('ff','GN').length<13,'regional Fulfulde remains incomplete');
 assert.ok(lib.lookup('gv','IM').length<13,'Manx has no universal yes/no words');
 assert.equal(lib.lookup('ch','GU').length,13,'Guam Chamorro thanks uses a source-attested emphatic phrase');
});
test('All original countries, languages and Hebrew-first UI data shape remain intact',()=>{
 assert.equal(ctx.DestinationCatalog.list().length,252);
 assert.equal(records.length,366);
 const count=records.reduce((n,r)=>n+Number(r[6]),0);
 const readings=records.reduce((n,r)=>n+Number(r[7]),0);
 assert.equal(count,4700);
 assert.equal(readings,4700);
 assert.equal(records.filter(r=>Number(r[6])===13&&Number(r[7])===13&&r[5]==='yes').length,251);
 assert.equal(records.filter(r=>Number(r[6])<13||Number(r[7])<13).length,13);
});
