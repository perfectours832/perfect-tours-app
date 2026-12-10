'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const TripToday = require('../trip-today.js');
const { structuredTrip } = require('./fixtures');

// Synthetic trip only: days 2026-11-10 (08:30, 10:00) and 2026-11-11 (11:00).
const trip = (overrides = {}) => ({ ...structuredClone(structuredTrip), ...overrides });
const at = iso => ({ now: new Date(iso) });

test('before the trip the card counts down whole days to the start date', () => {
  assert.deepEqual(TripToday.summarize(trip(), at('2026-11-06T12:00:00Z')), { state: 'before', daysUntil: 4 });
  assert.deepEqual(TripToday.summarize(trip(), at('2026-11-09T12:00:00Z')), { state: 'before', daysUntil: 1 });
});

test('during a trip day the next timed activity is chosen in time order, with minutes until it', () => {
  const morning = TripToday.summarize(trip({ destination_timezone: 'UTC' }), at('2026-11-10T08:00:00Z'));
  assert.equal(morning.state, 'today');
  assert.equal(morning.next.activity_id, 'test-breakfast', 'the 08:30 activity precedes 10:00 although listed second');
  assert.equal(morning.minutesUntil, 30);
  assert.equal(morning.later, 1);

  const later = TripToday.summarize(trip({ destination_timezone: 'UTC' }), at('2026-11-10T09:15:00Z'));
  assert.equal(later.next.activity_id, 'test-museum');
  assert.equal(later.minutesUntil, 45);
  assert.equal(later.later, 0);
});

test('after the last timed activity the day is reported as done, and after the trip nothing is shown', () => {
  assert.equal(TripToday.summarize(trip({ destination_timezone: 'UTC' }), at('2026-11-10T19:00:00Z')).state, 'done');
  assert.equal(TripToday.summarize(trip({ destination_timezone: 'UTC' }), at('2026-11-13T09:00:00Z')), null);
});

test('the destination timezone decides the date and the time, not the device', () => {
  // 23:30 UTC on 9 Nov is already 10 Nov 08:30 in Tokyo.
  const tokyo = TripToday.summarize(trip({ destination_timezone: 'Asia/Tokyo' }), at('2026-11-09T23:30:00Z'));
  assert.equal(tokyo.state, 'today');
  assert.equal(tokyo.next.activity_id, 'test-breakfast');
  assert.equal(tokyo.minutesUntil, 0);
});

test('legacy text itineraries, days without activities and untimed days are handled honestly', () => {
  assert.equal(TripToday.summarize(trip({ itinerary: 'יום 1: טקסט חופשי', destination_timezone: 'UTC' }), at('2026-11-10T08:00:00Z')), null);
  assert.equal(TripToday.summarize(trip({ destination_timezone: 'UTC' }), at('2026-11-12T08:00:00Z')), null, 'no itinerary row for the last day');
  const untimed = trip({ destination_timezone: 'UTC', itinerary: [{ day: 'יום 1', day_date: '2026-11-10', title: 'יום חופשי · בדיקה', time: '' }] });
  const summary = TripToday.summarize(untimed, at('2026-11-10T08:00:00Z'));
  assert.equal(summary.state, 'today');
  assert.equal(summary.next.title, 'יום חופשי · בדיקה');
  assert.equal(summary.minutesUntil, null);
});

test('summarizing never changes the trip', () => {
  const source = trip({ destination_timezone: 'UTC' });
  const copy = structuredClone(source);
  TripToday.summarize(source, at('2026-11-10T08:00:00Z'));
  assert.deepEqual(source, copy);
});
