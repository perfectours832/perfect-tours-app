'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {clockSnapshot, safeUrl} = require('../destination-guide');

test('the local clock compares IANA zones across Israeli daylight-saving changes and ignores device timezone', () => {
  const winter = clockSnapshot('Asia/Tbilisi', 'en', '2026-01-15T12:00:00Z');
  const summer = clockSnapshot('Asia/Tbilisi', 'en', '2026-07-15T12:00:00Z');
  assert.equal(winter.time, '16:00');
  assert.equal(winter.differenceMinutes, 120);
  assert.equal(winter.difference, '2 hours ahead of Israel');
  assert.equal(summer.time, '16:00');
  assert.equal(summer.differenceMinutes, 60);
  assert.equal(summer.difference, '1 hour ahead of Israel');
  assert.equal(clockSnapshot('Asia/Jerusalem', 'en', '2026-07-15T12:00:00Z').differenceMinutes, 0);
});

test('clock calculation handles fractional offsets, earlier destinations and date boundaries', () => {
  const nepal = clockSnapshot('Asia/Kathmandu', 'en', '2026-01-15T12:00:00Z');
  assert.equal(nepal.time, '17:45');
  assert.equal(nepal.differenceMinutes, 225);
  assert.equal(nepal.difference, '3 hours and 45 minutes ahead of Israel');
  const ny = clockSnapshot('America/New_York', 'en', '2026-01-15T12:00:00Z');
  assert.equal(ny.differenceMinutes, -420);
  assert.equal(ny.difference, '7 hours behind Israel');
  const nextDay = clockSnapshot('Asia/Tbilisi', 'en', '2026-01-15T22:30:00Z');
  assert.equal(nextDay.time, '02:30');
  assert.match(nextDay.date, /16 January/);
  assert.equal(nextDay.differenceMinutes, 120);
});

test('invalid timezones and dates never fabricate a local time', () => {
  assert.equal(clockSnapshot('invented/timezone', 'en'), null);
  assert.equal(clockSnapshot('', 'he'), null);
  assert.equal(clockSnapshot('Asia/Tbilisi', 'he', 'invalid'), null);
});

test('external guide links reject script protocols, embedded credentials and malformed URLs', () => {
  for (const value of ['javascript:alert(1)', 'data:text/html,unsafe', '//example.test', 'https://user:secret@example.test/', 'not a URL', null]) {
    assert.equal(safeUrl(value), '');
  }
  assert.equal(safeUrl('https://example.test/path?a=1&b=2'), 'https://example.test/path?a=1&b=2');
});
