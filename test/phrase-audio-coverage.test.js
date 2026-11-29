'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Registry = require('../destination-recordings');
const Generated = require('../destination-recordings-generated');

const fake = (changes = {}) => ({id: 'hello', native: 'Hello', languageCode: 'en', locale: 'en-US',
  url: '/assets/audio/en-US/synthetic-test-only.mp3', sourceVerified: true,
  generated: true, nativeReview: false, ...changes});

test('an explicitly preferred pack voice wins only after all exact-text and dialect guards pass', () => {
  const source = fake({generated: false, url: '/assets/audio/en-US/source-test-only.ogg'});
  const preferred = fake({preferred: true, url: '/assets/audio/en-US/preferred-test-only.mp3'});
  const phrase = {id: 'hello', native: 'Hello', languageCode: 'en'};
  const options = {languageCode: 'en', locale: 'en-US'};
  const registry = Registry.create([source,
    fake({preferred: true, native: 'Hello!'}),
    fake({preferred: true, id: 'goodbye'}),
    fake({preferred: true, sourceVerified: false}),
    preferred]);
  assert.equal(registry.find(phrase, options)?.url, preferred.url);
  assert.equal(Registry.create([source, fake({preferred: true, native: 'Hello!'})]).find(phrase, options)?.url,
    source.url, 'the original recording remains available when no preferred exact match exists');
  const spanish = Registry.create([
    fake({native: 'Gracias', languageCode: 'es', locale: 'es-ES', url: '/assets/audio/es-ES/source-test-only.ogg'}),
    fake({preferred: true, native: 'Gracias', languageCode: 'es', locale: 'es-MX', appliesToLocales: ['es-ES']})
  ]);
  assert.equal(spanish.find({id: 'hello', native: 'Gracias'},
    {languageCode: 'es', locale: 'es-ES', allowedVoiceLocales: ['es-ES']})?.locale, 'es-ES',
  'a preferred recording cannot override an actual source-voice restriction');
});

test('a shared recording enables only explicitly bound countries and retains the actual source voice guard', () => {
  const aliases = ['en-GU', 'en-PR'];
  const registry = Registry.create([fake({appliesToLocales: aliases})]);
  const phrase = {id: 'hello', native: 'Hello', languageCode: 'en'};
  assert.equal(registry.find(phrase, {languageCode: 'en', locale: 'en-GU'})?.locale, 'en-US');
  assert.equal(registry.find(phrase, {languageCode: 'en', locale: 'en-GB'}), null);
  assert.equal(registry.find(phrase, {languageCode: 'en', locale: 'en-GU', allowedVoiceLocales: ['en-GB']}), null);
  assert.ok(registry.find(phrase, {languageCode: 'en', locale: 'en-GU', allowedVoiceLocales: ['en-US']}));
  assert.equal(registry.find({...phrase, native: 'Hello!'}, {languageCode: 'en', locale: 'en-GU'}), null);
  assert.equal(registry.find({...phrase, id: 'goodbye'}, {languageCode: 'en', locale: 'en-GU'}), null);
  assert.equal(registry.find({...phrase, languageCode: 'fr'}, {languageCode: 'en', locale: 'en-GU'}), null);
  assert.equal(Registry.create([fake({locale: 'fr-FR', appliesToLocales: ['en-GU']})]).find(phrase,
    {languageCode: 'en', locale: 'en-GU'}), null, 'source locale cannot contradict the declared spoken language');
  assert.equal(registry.find(phrase, {languageCode: 'en', locale: 'fr-FR'}), null);
  assert.equal(Registry.create([fake({sourceVerified: false})]).forLocale('en-US').length, 0);
  aliases.push('en-GB');
  assert.equal(registry.find(phrase, {languageCode: 'en', locale: 'en-GB'}), null, 'mutating an input array cannot add a binding');
  assert.ok(Object.isFrozen(registry.entries[0].appliesToLocales));
  assert.throws(() => registry.entries[0].appliesToLocales.push('en-GB'), TypeError);
});

test('country aliases cannot bypass Castilian, Arabic dialect or Cantonese voice restrictions', () => {
  const registry = Registry.create([
    fake({id: 'thank_you', native: 'Gracias', languageCode: 'es', locale: 'es-MX', appliesToLocales: ['es-ES']}),
    fake({id: 'hello', native: 'أهلاً', languageCode: 'ar', locale: 'ar-SA', appliesToLocales: ['ar-EG']}),
    fake({id: 'hello', native: 'مرحبا', languageCode: 'ar', locale: 'ar-JO', appliesToLocales: ['ar-LB']}),
    fake({id: 'hello', native: '你好', languageCode: 'zh', locale: 'zh-CN', appliesToLocales: ['yue-HK']}),
    fake({id: 'hello', native: '你好', languageCode: 'yue', locale: 'yue-HK', appliesToLocales: ['zh-HK']})
  ]);
  assert.equal(registry.find({id: 'thank-you', native: 'Gracias'},
    {languageCode: 'es', locale: 'es-ES', allowedVoiceLocales: ['es-ES']}), null);
  assert.equal(registry.find({id: 'hello', native: 'أهلاً'},
    {languageCode: 'ar', locale: 'ar-EG', allowedVoiceLocales: ['ar-EG']}), null);
  assert.ok(registry.find({id: 'hello', native: 'مرحبا'},
    {languageCode: 'ar', locale: 'ar-LB', allowedVoiceLocales: ['ar-JO', 'ar-LB']}));
  assert.equal(registry.find({id: 'hello', native: '你好'},
    {languageCode: 'yue', locale: 'yue-HK', allowedVoiceLocales: ['yue-HK', 'zh-HK']}), registry.entries[4], 'a real Cantonese recording is eligible');
  assert.equal(registry.create([registry.entries[3]]).find({id: 'hello', native: '你好'},
    {languageCode: 'yue', locale: 'yue-HK', allowedVoiceLocales: ['yue-HK', 'zh-HK']}), null);
  assert.equal(registry.create([registry.entries[4]]).find({id: 'hello', native: '你好'},
    {languageCode: 'zh', locale: 'zh-HK', allowedVoiceLocales: ['zh-CN', 'zh-TW']}), null);
});

test('Bokmål aliases remain separate from Nynorsk, and curated/generic toilet IDs share one exact recording', () => {
  const registry = Registry.create([
    fake({id: 'hello', native: 'Hei', languageCode: 'nb', locale: 'nb-NO', appliesToLocales: ['no-NO', 'nn-NO']}),
    fake({id: 'where_is_the_toilet', native: 'Where is the toilet?', appliesToLocales: ['en-GU']})
  ]);
  assert.ok(registry.find({id: 'hello', native: 'Hei', languageCode: 'no'}, {languageCode: 'no', locale: 'no-NO'}));
  assert.equal(registry.find({id: 'hello', native: 'Hei', languageCode: 'nn'}, {languageCode: 'nn', locale: 'nn-NO'}), null);
  const phrases = [{id: 'toilet', native: 'Where is the toilet?'}, {id: 'where-is-the-toilet', native: 'Where is the toilet?'}];
  assert.equal(registry.listForPhrases(phrases, {languageCode: 'en', locale: 'en-GU'}).length, 1);
  assert.ok(registry.find(phrases[0], {languageCode: 'en', locale: 'en-GU'}));
});

test('every generated country binding refers to an exact current dictionary phrase, never an inferred translation', () => {
  const context = vm.createContext({});
  const directory = path.resolve(__dirname, '..');
  for (const file of ['destination-guides-data.js', 'destination-content-engine.js',
    'destination-country-reference.js', 'destination-catalog.js',
    'destination-hebrew-pronunciation.js', 'destination-phrase-library.js']) {
    vm.runInContext(fs.readFileSync(path.join(directory, file), 'utf8'), context, {filename: file});
  }
  const canonical = id => id === 'toilet' ? 'where_is_the_toilet' : id.replace(/-/g, '_');
  const language = value => value === 'no' ? 'nb' : value;
  const cases = [];
  for (const guide of context.DestinationCatalog.list()) {
    for (const [index, selected] of guide.languages.entries()) {
      const phrases = index === 0 && guide.phrases?.length ? guide.phrases
        : context.DestinationPhraseLibrary.lookup(selected.code, guide.code);
      cases.push({languageCode: selected.code, locale: selected.locale, phrases});
    }
  }
  for (const entry of Generated.entries) {
    assert.equal(entry.sourceVerified, true, entry.url);
    assert.equal(entry.generated, true, entry.url);
    assert.equal(entry.nativeReview, false, 'model/source verification is not a native-speaker review');
    assert.ok(Array.isArray(entry.appliesToLocales) && entry.appliesToLocales.length, entry.url + ' country bindings');
    assert.ok(entry.sourceUrl && entry.license && entry.licenseUrl && entry.attribution, entry.url + ' provenance');
    assert.match(entry.sha256, /^[a-f0-9]{64}$/, entry.url);
    assert.ok(entry.byteLength > 0, entry.url);
    for (const locale of entry.appliesToLocales) {
      const matched = cases.some(item => item.locale === locale && language(item.languageCode) === language(entry.languageCode) &&
        item.phrases.some(phrase => phrase.native === entry.native && canonical(phrase.id) === canonical(entry.id)));
      assert.ok(matched, `${entry.languageCode} / ${locale} / ${entry.id}: ${entry.native}`);
    }
  }
});
