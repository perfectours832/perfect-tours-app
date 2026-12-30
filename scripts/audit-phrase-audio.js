#!/usr/bin/env node
'use strict';

// Offline audit: matching text/locale, source metadata and actual asset bytes.
// No speech is generated and no customer data or remote service is accessed.
const fs = require('node:fs/promises');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const canonicalId = id => id === 'toilet' ? 'where_is_the_toilet' : String(id || '').replace(/-/g, '_');
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
const modules = ['destination-guides-data.js', 'destination-content-engine.js',
  'destination-country-reference.js', 'destination-catalog.js',
  'destination-hebrew-pronunciation.js', 'destination-phrase-library.js',
  'destination-recordings-generated.js', 'destination-recordings.js'];

function voiceLocales(guide, language, library) {
  if (guide.code === 'ES' && language.code === 'es') return ['es-ES'];
  if (['HK', 'MO'].includes(guide.code)) {
    if (language.code === 'yue') return ['yue', 'yue-HK', 'yue-MO', 'zh-HK', 'zh-MO'];
    if (language.code === 'zh') return ['zh-CN', 'zh-TW', 'zh-SG'];
  }
  if (language.code === 'ar') return {
    'ar-EG': ['ar-EG'], 'ar-LEV': ['ar-IL', 'ar-JO', 'ar-LB', 'ar-PS', 'ar-SY'],
    'ar-MA': ['ar-MA']
  }[library.variant('ar', guide.code)];
}
function voiceGroup(language, country) {
  if (language.code === 'en') return ['en-GB', 'en-IE'].includes(language.locale) ? 'en-GB' : 'en-US';
  if (language.code === 'es') return language.locale === 'es-ES' ? 'es-ES' : 'es';
  if (language.code === 'ar') return {
    EG: 'ar-EG', MA: 'ar-MA', JO: 'ar-LEV', LB: 'ar-LEV', IL: 'ar-LEV', PS: 'ar-LEV', SY: 'ar-LEV'
  }[country] || 'ar';
  return language.code === 'no' ? 'nb' : language.code;
}
async function loadRuntime(sourceRoot) {
  const runtime = vm.createContext({URL});
  for (const filename of modules) vm.runInContext(await fs.readFile(path.join(sourceRoot, filename), 'utf8'), runtime, {filename, timeout: 5000});
  return runtime;
}
function buildCorpus(runtime) {
  const cases = [], unique = new Map();
  for (const guide of runtime.DestinationCatalog.list()) for (const [index, language] of (guide.languages || []).entries()) {
    const raw = index === 0 && guide.phrases?.length ? guide.phrases : runtime.DestinationPhraseLibrary.lookup(language.code, guide.code);
    const phrases = raw.map(phrase => ({...phrase, id: canonicalId(phrase.id), sourceId: phrase.id}));
    const allowedVoiceLocales = voiceLocales(guide, language, runtime.DestinationPhraseLibrary);
    cases.push({countryCode: guide.code, countryHe: guide.names.he, languageCode: language.code,
      locale: language.locale, allowedVoiceLocales, phrases});
    for (const phrase of phrases) {
      const group = voiceGroup(language, guide.code);
      const key = digest([group, phrase.id, phrase.native].join('\0'));
      if (!unique.has(key)) unique.set(key, {key, id: phrase.id, native: phrase.native,
        languageCode: language.code, locale: language.locale, voiceGroup: group, locales: [], bindings: []});
      const entry = unique.get(key);
      if (!entry.locales.includes(language.locale)) entry.locales.push(language.locale);
      entry.bindings.push({countryCode: guide.code, sourceId: phrase.sourceId,
        languageCode: language.code, locale: language.locale, allowedVoiceLocales});
    }
  }
  return {cases, unique: [...unique.values()]};
}

async function audit({sourceRoot = path.resolve(__dirname, '..')} = {}) {
  const runtime = await loadRuntime(sourceRoot), catalog = runtime.DestinationCatalog.list();
  const ids = [...runtime.DestinationPhraseLibrary.ids];
  const registry = runtime.DestinationRecordings;
  const assetStatus = new Map(), invalidAssets = [];
  for (const recording of registry.entries) {
    if (assetStatus.has(recording.url)) continue;
    let valid = false, reason = '';
    try {
      if (!/^\/assets\/audio\/[a-z]{2,3}(?:-[a-z0-9]{2,8})*\/[a-z0-9][a-z0-9-]*\.(?:mp3|wav|ogg)$/i.test(recording.url)) throw new Error('unsafe-asset-path');
      const filename = path.join(sourceRoot, recording.url.slice(1));
      const info = await fs.lstat(filename);
      if (!info.isFile() || info.isSymbolicLink()) throw new Error('not-a-regular-file');
      const bytes = await fs.readFile(filename);
      if (bytes.length !== recording.byteLength || digest(bytes) !== recording.sha256) throw new Error('recording-bytes-do-not-match');
      valid = true;
    } catch (error) { reason = error.code === 'ENOENT' ? 'missing-asset' : error.message; }
    assetStatus.set(recording.url, {valid, reason});
    if (!valid) invalidAssets.push({url: recording.url, reason});
  }
  const cases = [], missing = [];
  for (const guide of catalog) for (const [index, language] of (guide.languages || []).entries()) {
    const source = index === 0 && guide.phrases?.length ? guide.phrases : runtime.DestinationPhraseLibrary.lookup(language.code, guide.code);
    const byId = new Map(source.map(phrase => [canonicalId(phrase.id), phrase]));
    const options = {languageCode: language.code, locale: language.locale,
      allowedVoiceLocales: voiceLocales(guide, language, runtime.DestinationPhraseLibrary)};
    const item = {countryCode: guide.code, countryHe: guide.names.he, languageCode: language.code,
      languageHe: language.names.he, locale: language.locale, primary: index === 0,
      total: ids.length, withNative: 0, recorded: 0, missingNative: 0, missingAudio: 0, phrases: []};
    for (const id of ids) {
      const phrase = byId.get(id);
      if (!phrase?.native) {
        item.missingNative++;
        item.phrases.push({id, status: 'missing-translation'});
        missing.push({countryCode: guide.code, languageCode: language.code, id, reason: 'missing-translation'});
        continue;
      }
      item.withNative++;
      const recording = registry.find(phrase, options);
      const file = recording && assetStatus.get(recording.url);
      if (recording && file?.valid) {
        item.recorded++;
        item.phrases.push({id, native: phrase.native, status: 'recorded', url: recording.url,
          sourceLocale: recording.locale, generated: recording.generated === true,
          nativeReview: recording.nativeReview === true});
      } else {
        item.missingAudio++;
        const reason = recording ? file?.reason || 'invalid-recording' : 'no-matching-recording';
        item.phrases.push({id, native: phrase.native, status: reason});
        missing.push({countryCode: guide.code, languageCode: language.code, id, native: phrase.native, reason});
      }
    }
    item.complete = item.recorded === item.total;
    cases.push(item);
  }
  const dictionaries = catalog.filter(guide => guide.languages?.length);
  const sum = key => cases.reduce((total, item) => total + item[key], 0);
  const summary = {
    destinations: catalog.length, destinationsWithDictionaries: dictionaries.length,
    countryLanguageCombinations: cases.length, uniqueLanguages: new Set(cases.map(item => item.languageCode)).size,
    phraseSlots: sum('total'), nativePhraseSlots: sum('withNative'), recordedPhraseSlots: sum('recorded'),
    missingTranslationSlots: sum('missingNative'), missingRecordingSlots: sum('missingAudio'),
    fullPrimaryDestinations: cases.filter(item => item.primary && item.complete).length,
    fullAllLanguageDestinations: dictionaries.filter(guide => cases.filter(item => item.countryCode === guide.code).every(item => item.complete)).length,
    fullLanguageDictionaries: cases.filter(item => item.complete).length,
    partialLanguageDictionaries: cases.filter(item => item.recorded > 0 && !item.complete).length,
    emptyLanguageDictionaries: cases.filter(item => item.recorded === 0).length,
    validUniqueAudioFiles: [...assetStatus.values()].filter(item => item.valid).length,
    invalidUniqueAudioFiles: invalidAssets.length
  };
  const languages = [...new Set(cases.map(item => item.languageCode))].map(code => {
    const rows = cases.filter(item => item.languageCode === code);
    return {code, nameHe: rows[0].languageHe, dictionaries: rows.length,
      completeDictionaries: rows.filter(item => item.complete).length,
      phraseSlots: rows.reduce((n, item) => n + item.total, 0),
      recordedPhraseSlots: rows.reduce((n, item) => n + item.recorded, 0),
      missingTranslationSlots: rows.reduce((n, item) => n + item.missingNative, 0),
      missingRecordingSlots: rows.reduce((n, item) => n + item.missingAudio, 0)};
  }).sort((a, b) => a.code.localeCompare(b.code));
  return {generatedAt: new Date().toISOString(), note: 'Counts verify exact phrase/language/dialect matches and existing checksummed files; they do not certify native pronunciation or physical phone audio.',
    summary, languages, invalidAssets, cases, missing};
}
function markdown(report) {
  const s = report.summary;
  return `# כיסוי השמע במילון היעד\n\nנבדק: ${report.generatedAt.slice(0, 10)}\n\n` +
    `- קובצי שמע תקינים במאגר: **${s.validUniqueAudioFiles}**.\n` +
    `- ביטויים עם הקלטה תואמת: **${s.recordedPhraseSlots} מתוך ${s.phraseSlots}** בחיבורי היעדים והשפות.\n` +
    `- יעדים עם כל 13 הביטויים בשפה הראשית: **${s.fullPrimaryDestinations} מתוך ${s.destinationsWithDictionaries}**.\n` +
    `- מילונים מלאים בכל בחירות השפה: **${s.fullLanguageDictionaries} מתוך ${s.countryLanguageCombinations}**.\n` +
    `- עדיין חסרים ${s.missingRecordingSlots} חיבורי שמע לביטויים קיימים, ו־${s.missingTranslationSlots} תרגומים.\n\n` +
    `הספירה בודקת התאמה מדויקת לביטוי, לשפה ולניב, ואת קובץ השמע עצמו. היא אינה אישור הגייה של דובר שפת אם או בדיקה של רמקול בטלפון פיזי. אנטארקטיקה אינה נספרת כיעד עם מילון.\n\n` +
    `| שפה | מילונים מלאים | ביטויים עם הקלטה | חסרים שמע | חסרים תרגום |\n|---|---:|---:|---:|---:|\n` +
    report.languages.map(item => `| ${item.nameHe} (${item.code}) | ${item.completeDictionaries}/${item.dictionaries} | ${item.recordedPhraseSlots}/${item.phraseSlots} | ${item.missingRecordingSlots} | ${item.missingTranslationSlots} |`).join('\n') + '\n';
}
async function main(argv) {
  let sourceRoot = path.resolve(__dirname, '..'), check = false, exportCorpus = null, requireComplete = false;
  for (let index = 0; index < argv.length; index++) {
    if (argv[index] === '--source-root') sourceRoot = path.resolve(argv[++index]);
    else if (argv[index] === '--check') check = true;
    else if (argv[index] === '--require-complete') requireComplete = true;
    else if (argv[index] === '--export-corpus') exportCorpus = argv[++index];
    else throw new Error(`Unknown argument: ${argv[index]}`);
  }
  const report = await audit({sourceRoot});
  if (exportCorpus) {
    const runtime = await loadRuntime(sourceRoot), corpus = buildCorpus(runtime);
    await fs.writeFile(exportCorpus, JSON.stringify(corpus, null, 2) + '\n');
  }
  if (!check) {
    await fs.writeFile(path.join(sourceRoot, 'docs/PHRASE-AUDIO-COVERAGE.json'), JSON.stringify(report, null, 2) + '\n');
    await fs.writeFile(path.join(sourceRoot, 'docs/PHRASE-AUDIO-COVERAGE.md'), markdown(report));
  }
  process.stdout.write(JSON.stringify(report.summary, null, 2) + '\n');
  if (report.invalidAssets.length || (requireComplete && (report.summary.missingRecordingSlots || report.summary.missingTranslationSlots))) process.exitCode = 1;
}
module.exports = {audit, buildCorpus, loadRuntime, voiceLocales, markdown};
if (require.main === module) main(process.argv.slice(2)).catch(error => {process.stderr.write(`Phrase audio audit failed: ${error.message}\n`); process.exitCode = 1;});
