const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('PWA manifest uses a dedicated client launcher and existing icons', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './app.html');
  assert.equal(manifest.scope, './');
  assert.ok(manifest.icons.some(icon => icon.sizes === '192x192' && fs.existsSync(path.join(root, icon.src))));
  assert.ok(manifest.icons.some(icon => icon.sizes === '512x512' && fs.existsSync(path.join(root, icon.src))));
});

test('PWA links, opt-in storage, and service worker avoid private caches', () => {
  assert.match(read('index.html'), /rel="manifest" href="manifest.webmanifest"/);
  assert.match(read('index.html'), /src="pwa-install.js"/);
  assert.match(read('app.html'), /href="\.\/manifest\.webmanifest"/);
  assert.match(read('pwa-install.js'), /setSaved\(id\)/);
  assert.doesNotMatch(read('sw.js'), /caches\.open|cache\.put|cache\.add/i);
});
