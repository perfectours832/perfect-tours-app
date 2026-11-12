'use strict';
// Offline coverage report. Does not call external services, Supabase or Netlify.
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const context=vm.createContext({});
const files=['destination-guides-data.js','destination-content-engine.js',
  'destination-country-reference.js','destination-catalog.js',
  'destination-hebrew-pronunciation.js','destination-phrase-library.js'];
for(const file of files)vm.runInContext(
  fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});
const report=context.DestinationContentEngine.audit(
  context.DestinationCatalog.list(),context.DestinationPhraseLibrary);
const output={
  total:report.total,withFacts:report.withFacts,withTips:report.withTips,
  withNativePhrases:report.withNativePhrases,
  withHebrewPronunciation:report.withHebrewPronunciation,
  missing:report.missing,
  pronunciationGaps:report.issues.filter(x=>x.reason==='hebrew-pronunciation-incomplete'),
  contentGaps:report.issues.filter(x=>x.reason==='country-content-incomplete')
};
process.stdout.write(JSON.stringify(output,null,2)+'\n');
if(report.total!==252||report.withFacts!==252||report.withTips!==252)process.exitCode=1;
