'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const picker = require('../destination-picker');

function catalog() {
  const root = path.resolve(__dirname, '..');
  const ctx = vm.createContext({});
  for (const file of ['destination-guides-data.js','destination-country-reference.js','destination-catalog.js']) {
    vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),ctx);
  }
  return ctx.DestinationCatalog;
}

test('the autocomplete includes country and city results with Hebrew and English prefixes', () => {
  const cat = catalog(), choices = picker.optionsFrom(cat);
  assert.ok(choices.length > 500);
  for (const [query,expected] of [
    ['רוס','רוסיה'],['יוון','יוון'],['אתו','אתונה, יוון'],
    ['מוסק','מוסקבה, רוסיה'],['Rome','רומא, איטליה']
  ]) {
    assert.ok(picker.suggest(choices,query).some(item => item.value===expected), query);
  }
  assert.deepEqual(picker.suggest(choices,''),[]);
  assert.deepEqual(picker.suggest(choices,'zqxvbnotaplace'),[]);
});

test('selected city values resolve to the correct country and city in the client guide', () => {
  const cat = catalog(), choices = picker.optionsFrom(cat);
  for (const [query,code,city,zone] of [
    ['מוסק','RU','Moscow','Europe/Moscow'],
    ['אתונ','GR','Athens','Europe/Athens'],
    ['רומא','IT','Rome','Europe/Rome'],
    ['פוקט','TH','Phuket','Asia/Bangkok']
  ]) {
    const choice=picker.suggest(choices,query).find(item=>item.kind==='city' && item.countryCode===code);
    assert.ok(choice,query);
    assert.equal(choice.timezone,zone,query);
    assert.equal(cat.resolve(choice.value)?.code,code,query);
    assert.equal(cat.city(cat.resolve(choice.value),choice.value)?.names.en,city,query);
  }
});

test('no fuzzy guessed destination is chosen as exact match', () => {
  const choices=picker.optionsFrom(catalog());
  const candidates=picker.suggest(choices,'רוס');
  assert.ok(candidates.length > 1,'Typing a prefix yields multiple possible matches');
  assert.equal(picker.suggest(choices,'הגיה')[0],undefined);
});
