'use strict';

// This test intentionally covers features owned by different coding assistants.
// A future PR must not silently remove another contributor's feature.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');

test('PWA install, client protection, and inline phrasebooks coexist in the entry page',()=>{
  const html=read('index.html');
  for(const asset of [
    'pwa-entry.js','pwa-manifest.js','pwa-install.js',
    'client-content-guard.js','client-content-guard.css',
    'destination-phrase-library.js','destination-guide.js'
  ]) {
    assert.ok(html.includes(asset),'The shared entry page must retain '+asset);
    assert.ok(fs.existsSync(path.join(root,asset)),asset+' must exist');
  }
  assert.ok(html.indexOf('destination-phrase-library.js')<html.indexOf('destination-guide.js'),
    'Phrase library must load before the guide renderer');
  assert.ok(html.includes('id="appManifest"'), 'Preserve personal trip manifest binding');
  assert.ok(fs.existsSync(path.join(root,'sw.js')), 'Preserve installed app worker');
  assert.ok(fs.existsSync(path.join(root,'netlify/functions/app-manifest.js')),
    'Preserve personal app install manifest');
});

test('release marker and manifest agree, and Codex instructions stay available',()=>{
  const html=read('index.html');
  const release=JSON.parse(read('release.json'));
  assert.ok(html.includes('name="perfect-tours-release" content="'+release.release+'"'));
  assert.ok(html.includes('<bdi dir="ltr">'+release.release+'</bdi>'));
  const instructions=read('AGENTS.md');
  assert.match(instructions,/origin\/main/);
  assert.match(instructions,/Netlify/);
  assert.match(instructions,/dictionary/);
});

test('dictionary is inline and speech-controlled; standard dictionary has no translation links',()=>{
  const guide=read('destination-guide.js');
  assert.ok(guide.includes('data-dg-speak'));
  assert.ok(guide.includes('DestinationPhraseLibrary'));
  assert.ok(!guide.includes('dg-phrase-translate') && !guide.includes('data-dg-translate'),
    'Dictionary must not regress to external translation actions');
  const countries=read('destination-country-reference.js');
  assert.match(countries,/HK:\['הונג קונג','Hong Kong'\]/);
  assert.match(countries,/SC:\['סיישל'\]/);
});
