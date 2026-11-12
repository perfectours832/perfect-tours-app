'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {build, validTrip} = require('../pwa-manifest.js');
const {handler} = require('../netlify/functions/app-manifest.js');

test('the default install manifest matches the static fallback and the existing icon assets', () => {
  const manifest = build();
  const root = path.join(__dirname, '..');
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root, 'app.webmanifest'), 'utf8')), manifest);
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.id, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) {
    const bytes = fs.readFileSync(path.join(root, icon.src));
    assert.equal(bytes.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.equal(`${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`, icon.sizes);
  }
});

test('an installed personal trip keeps that exact link and its own app identity without accepting an external start URL', () => {
  const token = 'legacy-ID_with&reserved=?/#%characters';
  assert.equal(validTrip(token), true);
  const manifest = build({trip: token, language: 'en'});
  const start = new URL(manifest.start_url, 'https://travel.example.test');
  const id = new URL(manifest.id, 'https://travel.example.test');
  assert.equal(start.origin, 'https://travel.example.test');
  assert.equal(start.pathname, '/');
  assert.equal(start.searchParams.get('trip'), token);
  assert.equal(start.hash, '#home');
  assert.equal(id.searchParams.get('trip'), token);
  assert.equal(id.hash, '');
  assert.equal(manifest.lang, 'en');
  assert.equal(manifest.dir, 'ltr');
  assert.notEqual(build({trip: 'another-personal-trip'}).id, manifest.id);
  assert.equal(new URL(build({trip: 'https://evil.example/'}).start_url, start.origin).origin, start.origin);
});

test('invalid and oversized trip tokens cannot enter install metadata', () => {
  for (const token of ['', 'a b', '\tbad', 'bad\nline', 'bad\u0000null', 'bad\u0085control', '\ud800', 'a'.repeat(257), null, [], {}]) {
    assert.equal(validTrip(token), false);
    assert.equal(build({trip: token}).start_url, '/');
  }
  assert.equal(validTrip('a'.repeat(256)), true);
  assert.equal(build({language: 'unsupported'}).lang, 'he');
  assert.equal(build({language: 'unsupported'}).dir, 'rtl');
});

test('manifest requests never cache personal-link metadata or trust a request host for start URLs', async () => {
  const response = await handler({
    httpMethod: 'GET', headers: {host: 'untrusted.example'},
    queryStringParameters: {trip: 'TEST-ONLY-personal-link', lang: 'en', host: 'untrusted.example'}
  });
  assert.equal(response.statusCode, 200);
  assert.match(response.headers['Content-Type'], /^application\/manifest\+json/);
  assert.match(response.headers['Cache-Control'], /private/);
  assert.match(response.headers['Cache-Control'], /no-store/);
  assert.equal(response.headers['Netlify-CDN-Cache-Control'], 'no-store');
  assert.equal(response.headers['Referrer-Policy'], 'no-referrer');
  assert.equal(response.headers['X-Content-Type-Options'], 'nosniff');
  const manifest = JSON.parse(response.body);
  assert.equal(manifest.start_url, '/?trip=TEST-ONLY-personal-link#home');
  assert.equal(manifest.lang, 'en');
  assert.doesNotMatch(response.body, /untrusted|owner_id|client_name|client_phone|itinerary|documents/);
});

test('the manifest endpoint rejects mutations and invalid query fields while HEAD has no body', async () => {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    const response = await handler({httpMethod: method, queryStringParameters: {trip: 'test'}});
    assert.equal(response.statusCode, 405);
    assert.equal(response.headers.Allow, 'GET, HEAD');
    assert.equal(response.body, '');
  }
  for (const query of [{trip: ''}, {trip: 'bad token'}, {trip: 'a'.repeat(257)}, {lang: 'fr'}, {trip: {nested: 'token'}}]) {
    assert.equal((await handler({httpMethod: 'GET', queryStringParameters: query})).statusCode, 400);
  }
  const head = await handler({httpMethod: 'HEAD', queryStringParameters: {trip: 'TEST-ONLY-token', lang: 'he'}});
  assert.equal(head.statusCode, 200);
  assert.equal(head.body, '');
  const defaultResponse = await handler({httpMethod: 'GET'});
  assert.equal(JSON.parse(defaultResponse.body).start_url, '/');
});
