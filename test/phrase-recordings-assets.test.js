'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const {buildPublicSite, PUBLIC_ENTRIES} = require('../scripts/build-public-site');
const recordings = require('../destination-recordings');
const humanSources = new Map([
  ...require('../docs/phrase-audio-sources.json'),
  ...require('../docs/audio-sources/human-runtime-sources-2026-11-26.json')
].map(source => [source.url, source]));
const root = path.resolve(__dirname, '..');

test('all sourced recordings retain their exact bytes, checksum, language and attribution in the public build', async t => {
  const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'pt-recording-build-'));
  t.after(() => fs.rm(temporary, {recursive: true, force: true}));
  const result = await buildPublicSite({sourceRoot: root, outputRoot: temporary + '/public'});
  const unique = new Map(recordings.entries.map(entry => [entry.url, entry]));
  assert.ok(unique.size >= 8, 'The sourced initial library includes eight actual media files');
  for (const entry of unique.values()) {
    const relative = entry.url.slice(1);
    assert.match(relative, /^assets\/audio\/[a-z]{2,3}(?:-[a-z0-9]{2,8})*\/[a-z0-9-]+\.(?:wav|ogg|mp3)$/i);
    assert.ok(result.files.includes(relative), entry.url);
    const actual = await fs.readFile(path.join(result.outputRoot, relative));
    assert.equal(actual.length, entry.byteLength, entry.url + ' byte count');
    assert.equal(crypto.createHash('sha256').update(actual).digest('hex'), entry.sha256, entry.url + ' content checksum');
    assert.match(entry.sourceUrl, /^https:\/\//);
    if (!entry.generated) {
      const source = humanSources.get(entry.url);
      assert.ok(source, entry.url + ' documented human recording');
      assert.equal(entry.sourceUrl, source.sourceUrl);
      assert.equal(entry.sha256, source.sha256);
      assert.equal(entry.license, source.license.name || source.license);
    } else {
      assert.ok(entry.provider && entry.modelLicense, 'Generated audio retains its provider and model licence');
      assert.equal(entry.licenseScope, 'model', 'A model licence is not presented as the copyright licence of its generated output');
    }
    assert.ok(entry.attribution && entry.license && entry.licenseUrl);
    assert.equal(entry.nativeReview, false, 'Source verification must not imply a native-speaker review');
    if (relative.endsWith('.wav')) assert.equal(actual.subarray(0, 4).toString(), 'RIFF');
    if (relative.endsWith('.ogg')) assert.equal(actual.subarray(0, 4).toString(), 'OggS');
  }
  for (const entry of ['offline-dictionary/index.html', 'offline-dictionary/sw.js',
    'destination-recordings.js', 'destination-recorded-speech.js', 'destination-audio-packs.js', 'destination-audio-controls.js']) {
    assert.ok(result.files.includes(entry), entry + ' is published');
  }
  assert.equal(result.files.some(file => file.startsWith('docs/') || file.startsWith('test/') || file.endsWith('.zip')), false);
});

test('public audio collection excludes unrelated files and rejects symbolic links', async t => {
  const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'pt-recording-safe-'));
  t.after(() => fs.rm(temporary, {recursive: true, force: true}));
  const sourceRoot = temporary + '/source', outputRoot = temporary + '/public';
  const write = async (name, value = '') => {
    await fs.mkdir(path.dirname(path.join(sourceRoot, name)), {recursive: true});
    await fs.writeFile(path.join(sourceRoot, name), value);
  };
  for (const file of PUBLIC_ENTRIES) await write(file, file.endsWith('.webmanifest') ? '{}' : '');
  await write('assets/audio/ka-GE/no.wav', 'SYNTHETIC PUBLIC MEDIA');
  for (const name of ['assets/audio/private.zip', 'assets/audio/ka-GE/private.json', 'assets/audio/ka-GE/notes.txt', 'assets/audio/not-a-locale/secret.wav'])
    await write(name, 'SYNTHETIC PRIVATE TEST ONLY');
  const result = await buildPublicSite({sourceRoot, outputRoot});
  assert.ok(result.files.includes('assets/audio/ka-GE/no.wav'));
  assert.equal(result.files.some(file => /private|notes|secret/.test(file)), false);
  await fs.symlink(path.join(sourceRoot, 'assets/audio/ka-GE/notes.txt'), path.join(sourceRoot, 'assets/audio/ka-GE/unsafe.ogg'));
  await assert.rejects(buildPublicSite({sourceRoot, outputRoot}), /symbolic links/);
  assert.equal((await fs.readFile(outputRoot + '/assets/audio/ka-GE/no.wav', 'utf8')), 'SYNTHETIC PUBLIC MEDIA', 'A rejected build preserves the prior output');
});
