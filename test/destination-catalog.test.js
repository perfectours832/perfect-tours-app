'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const catalog = require('../destination-catalog');

const root = path.resolve(__dirname, '..');
function browserCatalog() {
  // Exercise the same global data loading order as the browser. These are
  // repository-owned guides, with no API calls or customer trip data.
  const context = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(root, 'destination-guides-data.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(root, 'destination-catalog.js'), 'utf8'), context);
  return {catalog: context.DestinationCatalog, data: context.DestinationGuideData};
}

function syntheticGuides() {
  return [
    {code: 'AA', names: {he: 'אלפא', en: 'Alpha'}, aliases: ['Alpha Republic'], cities: [{names: {he: 'עיראלפא', en: 'Alpha City'}, aliases: ['Alphatown']}]},
    {code: 'BB', names: {he: 'ביתא', en: 'Beta'}, aliases: ['Beta Kingdom'], cities: [{names: {he: 'עירביתא', en: 'Beta City'}, aliases: ['Betatown']}]},
  ];
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

test('country resolution is explicit and never falls back to a guide or timezone for an unknown destination', () => {
  const lookup = catalog.createCatalog(syntheticGuides());
  for (const trip of [undefined, null, {}, 42, {destination: {}}, '', 'Rome', {destination: 'Rome', destination_timezone: 'Asia/Tbilisi'}, {destination: '', destination_timezone: 'Alpha'}]) {
    assert.equal(lookup.resolve(trip), null);
  }
  assert.equal(lookup.resolve('Alpha Republic').code, 'AA');
  assert.equal(lookup.resolve({destination: 'Alphatown', destination_timezone: 'Europe/Rome'}).code, 'AA');
  assert.equal(lookup.resolve('Alphaville'), null, 'A country name embedded in an unrelated word is not an exact alias');
});

test('a multi-country destination remains unassigned regardless of country catalog order', () => {
  const guides = syntheticGuides();
  for (const ordered of [guides, [...guides].reverse()]) {
    const lookup = catalog.createCatalog(ordered);
    assert.equal(lookup.resolve('Alpha and Beta'), null);
    assert.equal(lookup.resolve('טיול לאלפא, ביתא'), null);
    assert.equal(lookup.resolve('Alphatown / Betatown'), null);
    assert.equal(lookup.resolve('Beta Kingdom').code, 'BB');
  }
  assert.equal(catalog.createCatalog([]).resolve('Alpha'), null);
  assert.equal(catalog.createCatalog(null).resolve('Alpha'), null);
});

test('lookup and list operations do not modify caller-owned trips or country catalog data', () => {
  const guides = syntheticGuides();
  const before = JSON.stringify(guides);
  deepFreeze(guides);
  const lookup = catalog.createCatalog(guides);
  const trip = deepFreeze({destination: 'Alphatown', destination_timezone: 'Europe/Rome', other: {keep: true}});
  const tripBefore = JSON.stringify(trip);
  const guide = lookup.resolve(trip);
  assert.equal(guide.code, 'AA');
  assert.equal(lookup.city(guide, trip).names.en, 'Alpha City');
  assert.equal(lookup.get('aa').code, 'AA');
  assert.equal(lookup.get('unknown'), null);
  const list = lookup.list();
  list.splice(0, list.length);
  assert.equal(lookup.list().length, 2, 'Returned list arrays do not own the catalog collection');
  assert.equal(JSON.stringify(guides), before);
  assert.equal(JSON.stringify(trip), tripBefore);
});

test('normalization accepts Hebrew vowel marks and punctuation without broad substring matching', () => {
  assert.equal(catalog.normalize('  גֵּאוֹרְגִיָּה — GEORGIA!  '), 'גאורגיה georgia');
  const lookup = catalog.createCatalog([{code: 'GE', names: {he: 'גאורגיה', en: 'Georgia'}, cities: []}]);
  for (const destination of ['טיול לגאורגיה', 'חופשה בגאורגיה', 'חזרנו מגאורגיה', 'גֵּאוֹרְגִיָּה', 'GEORGIA']) assert.equal(lookup.resolve(destination)?.code, 'GE', destination);
  assert.equal(lookup.resolve('Georgianness'), null);
  assert.equal(lookup.resolve('מיקרוגאורגיה'), null);
});

// The remaining tests intentionally load the real country data rather than
// maintaining a parallel alias fixture that could drift from the actual app.
test('the shipped country guide resolves Hebrew, English and native country names', () => {
  const {catalog: real, data} = browserCatalog();
  assert.ok(Array.isArray(data.guides) && data.guides.length > 0, 'Actual guide data is loaded before the resolver');
  const before = JSON.stringify(data);
  for (const guide of real.list()) {
    assert.equal(real.resolve(guide.names.he)?.code, guide.code);
    assert.equal(real.resolve(guide.names.en)?.code, guide.code);
    if (guide.nativeName) assert.equal(real.resolve(guide.nativeName)?.code, guide.code);
    for (const alias of guide.aliases || []) assert.equal(real.resolve(alias)?.code, guide.code, alias);
    for (const prefix of ['ב', 'ל', 'מ']) assert.equal(real.resolve(`טיול ${prefix}${guide.names.he}`)?.code, guide.code, prefix);
  }
  assert.equal(JSON.stringify(data), before, 'Resolving real destination names does not modify the shared country data');
});

test('the shipped country guide resolves its actual Hebrew and English city aliases', () => {
  const {catalog: real} = browserCatalog();
  for (const guide of real.list()) {
    for (const city of guide.cities || []) {
      for (const alias of [city.names?.he, city.names?.en, ...(city.aliases || [])].filter(Boolean)) {
        assert.equal(real.resolve(alias)?.code, guide.code, alias);
        assert.equal(real.city(guide, alias)?.names.en, city.names.en, alias);
      }
    }
  }
});

test('the actual guide does not assign Georgia in the United States or an unrelated Rome trip', () => {
  const {catalog: real} = browserCatalog();
  const excluded = real.get('GE').excludedAliases.map(alias => `Georgia ${alias}`);
  for (const destination of ['Rome', 'רומא', 'Georgia, USA', 'Georgia United States', 'Georgia Atlanta', 'ג׳ורג׳יה ארצות הברית', ...excluded]) {
    assert.equal(real.resolve({destination, destination_timezone: 'Asia/Tbilisi'}), null, destination);
  }
});
