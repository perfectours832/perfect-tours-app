'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {buildPublicSite, PUBLIC_ENTRIES} = require('../scripts/build-public-site');

const repository = path.resolve(__dirname, '..');

async function fixture(t) {
  const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'perfect-tours-public-build-test-'));
  const sourceRoot = path.join(temporary, 'source');
  const outputRoot = path.join(sourceRoot, 'dist');
  await fs.mkdir(sourceRoot);
  t.after(() => fs.rm(temporary, {recursive: true, force: true}));
  async function write(name, content = '') {
    const filename = path.join(sourceRoot, name);
    await fs.mkdir(path.dirname(filename), {recursive: true});
    await fs.writeFile(filename, content);
  }
  for (const entry of PUBLIC_ENTRIES) {
    let content = '';
    if (entry.endsWith('.html')) content = '<!doctype html><html><body>TEST ONLY</body></html>';
    else if (entry === 'app.webmanifest') content = JSON.stringify({start_url: '/', icons: [{src: '/icon-192.png'}]});
    else if (entry === 'release.json') content = '{"release":"TEST ONLY"}';
    await write(entry, content);
  }
  await write('index.html', '<!doctype html><html><head><script src="app.js"></script><link rel="stylesheet" href="client.css"><link rel="manifest" href="app.webmanifest"></head><body>TEST ONLY</body></html>');
  await write('app.js', 'window.TEST_ONLY = true;');
  await write('client.css', 'body { color: #17374a; }');
  await write('icon-192.png', Buffer.from('TEST ONLY image bytes'));
  return {temporary, sourceRoot, outputRoot, write};
}

async function filesBelow(directory) {
  const result = [];
  async function visit(relative = '') {
    for (const entry of await fs.readdir(path.join(directory, relative), {withFileTypes: true})) {
      const name = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) await visit(name);
      else result.push(name);
    }
  }
  await visit();
  return result.sort();
}

test('the actual project publishes current runtime assets byte-for-byte, including all dictionary and PWA modules', async t => {
  const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'perfect-tours-public-real-'));
  t.after(() => fs.rm(temporary, {recursive: true, force: true}));
  const outputRoot = path.join(temporary, 'public');
  const result = await buildPublicSite({sourceRoot: repository, outputRoot});
  assert.deepEqual(await filesBelow(outputRoot), result.files);
  for (const required of [
    ...PUBLIC_ENTRIES, 'legacy-entry.js', 'destination-guide.js', 'destination-guide.css',
    'destination-phrase-library.js', 'destination-hebrew-pronunciation.js',
    'destination-content-engine.js', 'destination-picker.js', 'pwa-entry.js', 'pwa-install.js',
    'pwa-manifest.js', 'client-content-guard.js', 'icon.svg', 'icon-192.png', 'icon-512.png',
    'assets/destinations/georgia.jpg'
  ]) {
    assert.ok(result.files.includes(required), `Required runtime asset survives the build: ${required}`);
    assert.deepEqual(await fs.readFile(path.join(outputRoot, required)), await fs.readFile(path.join(repository, required)), `${required} is not rewritten`);
  }
  for (const forbidden of ['AGENTS.md', 'package.json', 'package-lock.json', 'netlify.toml', 'scripts/build-public-site.js',
    'netlify/functions/app-manifest.js', 'docs/VALIDATION.md', 'test/fixtures.js',
    'supabase/migrations/20261106070833_perfect_tours_feedback_v1.sql', 'PerfectTours-password-6-clean.zip']) {
    assert.equal(result.files.includes(forbidden), false, `Repository-only file is outside public output: ${forbidden}`);
    await assert.rejects(fs.stat(path.join(outputRoot, forbidden)), {code: 'ENOENT'});
  }
});

test('unreferenced source, archives, secrets and arbitrary asset files never enter public output', async t => {
  const f = await fixture(t);
  for (const file of ['private-plan.js', 'secrets.js', '.env', 'backup.zip', 'old.sql', 'package.json', 'AGENTS.md',
    'docs/private.html', 'test/fixtures.js', 'supabase/schema.sql', 'netlify/functions/private.js', 'assets/destinations/notes.json']) {
    await f.write(file, 'SYNTHETIC PRIVATE TEST ONLY');
  }
  await f.write('index.html', '<!-- <script src="private-plan.js"></script><a href="backup.zip">Old archive</a> --><script src="app.js"></script><link rel="stylesheet" href="client.css">');
  await f.write('client.css', '/* old background:url(docs/private.html) */ body {color: #17374a}');
  await f.write('assets/destinations/georgia.jpg', 'PUBLIC TEST ONLY IMAGE');
  await f.write('dist/stale-secret.zip', 'OLD OUTPUT TEST ONLY');
  const result = await buildPublicSite(f);
  assert.ok(result.files.includes('assets/destinations/georgia.jpg'));
  assert.equal(result.files.some(name => /secret|private|\.zip$|\.sql$|notes\.json/.test(name)), false);
  assert.equal((await filesBelow(f.outputRoot)).includes('stale-secret.zip'), false, 'A successful build cannot retain old output files');
});

test('local HTML media, inline styles, CSS imports and manifest icons are followed without fetching external URLs', async t => {
  const f = await fixture(t);
  await f.write('index.html', '<!doctype html><html><head><link href="client.css" rel="stylesheet"><script src="app.js?v=1&amp;lang=he"></script><script src="https://cdn.example.test/sdk.js"></script></head><body><img srcset="hero.png 1x, hero-2x.png 2x"><div style="background-image:url(\'card.webp\')"></div><a href="./#home">Home</a><a href="mailto:test@example.test">Contact</a></body></html>');
  await f.write('client.css', '@import "theme.css"; .icon { background:url("icon.svg#shape"); } .inline {background:url(data:image/png;base64,VEVTVA==)}');
  await f.write('theme.css', 'body { background: white; }');
  for (const asset of ['hero.png', 'hero-2x.png', 'card.webp', 'icon.svg']) await f.write(asset, 'PUBLIC TEST ONLY');
  const result = await buildPublicSite(f);
  for (const asset of ['theme.css', 'hero.png', 'hero-2x.png', 'card.webp', 'icon.svg', 'icon-192.png', 'app.js']) assert.ok(result.files.includes(asset), asset);
  assert.equal(result.files.some(name => name.includes('?') || name.includes('#') || name.includes('example.test')), false);
});

test('a missing dependency fails before replacing a previously successful public build', async t => {
  const f = await fixture(t);
  await buildPublicSite(f);
  const before = await filesBelow(f.outputRoot);
  await f.write('index.html', '<script src="missing-public-module.js"></script>');
  await assert.rejects(buildPublicSite(f), /Missing public dependency: missing-public-module\.js/);
  assert.deepEqual(await filesBelow(f.outputRoot), before);
  assert.match(await fs.readFile(path.join(f.outputRoot, 'index.html'), 'utf8'), /TEST ONLY/);
});

test('references to repository-only files or traversal are rejected instead of making them public', async t => {
  const f = await fixture(t);
  await fs.mkdir(f.outputRoot); await fs.writeFile(path.join(f.outputRoot, 'keep.txt'), 'previous output');
  for (const reference of ['test/fixtures.js', 'netlify/functions/app-manifest.js', 'docs/private.svg', 'package.json',
    'supabase/schema.sql', '.env', 'secrets.js', '../secret.js', '%2e%2e/secret.js', 'assets%2f..%2fprivate.js']) {
    await f.write('index.html', `<script src="${reference}"></script>`);
    await assert.rejects(buildPublicSite(f), /Refusing non-public dependency|Unsafe local path/);
    assert.equal(await fs.readFile(path.join(f.outputRoot, 'keep.txt'), 'utf8'), 'previous output');
  }
});

test('symbolic-link files and destination asset directories cannot expose files outside the source graph', async t => {
  const f = await fixture(t);
  const outside = path.join(f.temporary, 'not-public.js');
  await fs.writeFile(outside, 'SYNTHETIC PRIVATE TEST ONLY');
  await fs.unlink(path.join(f.sourceRoot, 'app.js'));
  await fs.symlink(outside, path.join(f.sourceRoot, 'app.js'));
  await assert.rejects(buildPublicSite(f), /must not be symbolic links/);
  await fs.unlink(path.join(f.sourceRoot, 'app.js')); await f.write('app.js', 'TEST ONLY');
  await fs.mkdir(path.join(f.sourceRoot, 'assets/destinations'), {recursive: true});
  await fs.symlink(f.temporary, path.join(f.sourceRoot, 'assets/destinations/private-directory'));
  await assert.rejects(buildPublicSite(f), /must not be symbolic links/);
});

test('output guards preserve the source and its parents, including aliases through a symbolic-link parent', async t => {
  const f = await fixture(t);
  for (const outputRoot of [f.sourceRoot, f.temporary]) {
    await assert.rejects(buildPublicSite({sourceRoot: f.sourceRoot, outputRoot}), /must not replace the source directory/);
  }
  const alias = path.join(f.temporary, 'alias');
  await fs.symlink(f.temporary, alias);
  await assert.rejects(buildPublicSite({sourceRoot: f.sourceRoot, outputRoot: path.join(alias, 'source')}), /must not replace the source directory/);
  assert.match(await fs.readFile(path.join(f.sourceRoot, 'index.html'), 'utf8'), /TEST ONLY/);
});

test('first-party locale-scoped audio is published; unrelated or unsafe files stay private', async t => {
  const f = await fixture(t);
  await f.write('assets/audio/ka-GE/hello.mp3', 'TEST ONLY AUDIO');
  await f.write('assets/audio/ka-GE/thank-you.ogg', 'TEST ONLY AUDIO');
  await f.write('assets/audio/ka-GE/notes.json', 'SYNTHETIC PRIVATE TEST ONLY');
  await f.write('assets/audio/ka-GE/backup.zip', 'SYNTHETIC PRIVATE TEST ONLY');
  await f.write('assets/audio/bad_locale/invalid.mp3', 'SYNTHETIC PRIVATE TEST ONLY');
  const result = await buildPublicSite(f);
  for (const expected of ['assets/audio/ka-GE/hello.mp3', 'assets/audio/ka-GE/thank-you.ogg']) {
    assert.ok(result.files.includes(expected));
    assert.deepEqual(await fs.readFile(path.join(f.outputRoot, expected)), await fs.readFile(path.join(f.sourceRoot, expected)));
  }
  assert.equal(result.files.some(name => /notes\.json|backup\.zip|bad_locale/.test(name)), false);
});

test('audio symlinks are rejected before a deploy replaces the prior output', async t => {
  const f = await fixture(t);
  await buildPublicSite(f);
  const before = await filesBelow(f.outputRoot);
  await f.write('assets/audio/ka-GE/hello.mp3', 'TEST ONLY AUDIO');
  const outside = path.join(f.temporary, 'outside.mp3');
  await fs.writeFile(outside, 'SYNTHETIC PRIVATE TEST ONLY');
  await fs.symlink(outside, path.join(f.sourceRoot, 'assets/audio/ka-GE/unsafe.mp3'));
  await assert.rejects(buildPublicSite(f), /Public audio files must not be symbolic links/);
  assert.deepEqual(await filesBelow(f.outputRoot), before);
});
