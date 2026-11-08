'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.join(__dirname, '..');
const context = vm.createContext({});
for (const file of ['destination-guides-data.js', 'destination-country-reference.js',
  'destination-catalog.js', 'destination-guide.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context);
}

test('worldwide fallback provides Greek facts, city matches and original editorial content', () => {
  const catalog = context.DestinationCatalog;
  assert.ok(catalog.list().length >= 240);
  assert.equal(catalog.get('GR').names.he, 'יוון');
  assert.equal(catalog.get('GR').currency.code, 'EUR');
  assert.ok(catalog.get('GR').phrases.length >= 8);
  assert.equal(catalog.get('GE').generic, undefined);
  for (const [text, code] of [['יוון','GR'],['אתונה','GR'],['רודוס','GR'],
    ['סנטוריני','GR'],['איטליה','IT'],['רומא','IT'],['פריז','FR'],['פוקט','TH']]) {
    assert.equal(catalog.resolve(text)?.code, code, text);
  }
  for (const text of ['יוון ואיטליה','טיול ליוון ולאיטליה','Greece and Italy','Banana']) {
    assert.equal(catalog.resolve(text), null, text);
  }
});

test('Greek client guide contains six tiles, useful information, dictionary and collapsed facts', () => {
  const doc = {hidden:false,addEventListener(){},removeEventListener(){},
    createElement:()=>({className:'',textContent:''})};
  const host = {
    innerHTML:'', ownerDocument:doc, dataset:{},
    classList:{add(){},remove(){}},setAttribute(){},removeAttribute(){},
    querySelector(){return null},querySelectorAll(){return []},
    addEventListener(){},removeEventListener(){}
  };
  const mounted = context.DestinationGuide.mount(host,{
    trip:{destination:'יוון'},language:'he',active:false
  });
  assert.equal((host.innerHTML.match(/data-guide-card=/g) || []).length, 6);
  assert.match(host.innerHTML, /אתונה/);
  assert.match(host.innerHTML, /Ευχαριστώ/);
  assert.match(host.innerHTML, /dg-travel/);
  assert.match(host.innerHTML, /dg-dictionary/);
  assert.match(host.innerHTML, /dg-about/);
  mounted.destroy();
});
