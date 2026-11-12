'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const manifests = require('../pwa-manifest.js');

const source = fs.readFileSync(path.join(__dirname, '..', 'pwa-entry.js'), 'utf8');

function bootstrap(search, language = 'he') {
  const attributes = new Map([['id', 'appManifest'], ['href', '/app.webmanifest']]);
  const advertised = [];
  const link = {
    setAttribute(name, value) {
      attributes.set(name, value);
      if (name === 'rel' && value.split(/\s+/).includes('manifest')) advertised.push(attributes.get('href'));
    }
  };
  const document = {documentElement: {lang: language}, getElementById: id => id === 'appManifest' ? link : null};
  vm.runInNewContext(source, {window: {location: {search}, PerfectToursManifest: manifests}, document, URLSearchParams});
  return {attributes, advertised};
}

test('the very first advertised manifest preserves a personal trip, including reserved token characters', () => {
  const token = 'TEST-ONLY-personal&legacy=?/#%link';
  const result = bootstrap(`?trip=${encodeURIComponent(token)}&v=ignored`, 'en');
  assert.equal(result.advertised.length, 1);
  const url = new URL(result.advertised[0], 'https://travel.example.test');
  assert.equal(url.pathname, '/.netlify/functions/app-manifest');
  assert.equal(url.searchParams.get('trip'), token);
  assert.equal(url.searchParams.get('lang'), 'en');
  assert.equal(result.advertised.includes('/app.webmanifest'), false, 'The browser never sees the agent manifest on initial publication');
  assert.equal(result.attributes.get('rel'), 'manifest');
});

test('agent entry and invalid personal tokens advertise only the static fallback', () => {
  for (const search of ['', '?trip=', '?trip=bad%20token', `?trip=${'x'.repeat(257)}`]) {
    const result = bootstrap(search);
    assert.deepEqual(result.advertised, ['/app.webmanifest']);
    assert.equal(result.attributes.get('href'), '/app.webmanifest');
  }
});
