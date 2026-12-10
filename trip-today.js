/* "Up next" summary for the customer home screen. Pure: reads a trip, never writes it. */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TripToday = api;
})(typeof globalThis === 'object' ? globalThis : this, function (root) {
  'use strict';

  const DATE = /^\d{4}-\d{2}-\d{2}$/;
  const model = () => root?.ItineraryModel || (typeof require === 'function' ? require('./itinerary-model.js') : null);

  function validTimezone(value) {
    if (typeof value !== 'string' || !value.trim() || value.length > 128) return '';
    try { new Intl.DateTimeFormat('en', {timeZone: value.trim()}).format(); return value.trim(); }
    catch (_) { return ''; }
  }

  // Date and minutes-since-midnight at the destination (or on the device when no zone is set).
  function clock(now, timezone) {
    const zone = validTimezone(timezone);
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: zone || undefined, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(now);
    const get = type => parts.find(part => part.type === type)?.value || '00';
    return {date: `${get('year')}-${get('month')}-${get('day')}`, minutes: Number(get('hour')) * 60 + Number(get('minute'))};
  }

  function minutesOf(value) {
    const match = /^(\d{1,2}):(\d{2})$/.exec(typeof value === 'string' ? value.trim() : '');
    return match && Number(match[1]) < 24 && Number(match[2]) < 60 ? Number(match[1]) * 60 + Number(match[2]) : null;
  }

  function daysBetween(from, to) {
    return Math.round((Date.UTC(...to.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0))) -
      Date.UTC(...from.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0)))) / 86400000);
  }

  /**
   * Returns one of:
   *   {state: 'before', daysUntil}                      trip has not started yet
   *   {state: 'today', day, next, minutesUntil, later}  a trip day matching today's date
   *   {state: 'done', day}                              today's planned activities are over
   *   null                                              nothing useful to show
   */
  function summarize(trip, options = {}) {
    const M = model();
    if (!trip || !M) return null;
    const now = options.now instanceof Date ? options.now : new Date();
    const {date: today, minutes} = clock(now, trip.destination_timezone);
    const start = DATE.test(trip.start_date || '') ? trip.start_date : '';
    const end = DATE.test(trip.end_date || '') ? trip.end_date : '';
    if (start && today < start) return {state: 'before', daysUntil: daysBetween(today, start)};
    if (end && today > end) return null;

    const decoded = M.decode(trip.itinerary);
    if (decoded.kind !== 'structured') return null;
    const day = decoded.days.find(candidate => candidate.date === today);
    if (!day || !day.activities.length) return null;

    const ordered = M.orderedActivities(day.activities);
    const timed = ordered.filter(activity => minutesOf(activity.time) !== null);
    if (!timed.length) return {state: 'today', day, next: ordered[0], minutesUntil: null, later: ordered.length - 1};
    const index = timed.findIndex(activity => minutesOf(activity.time) >= minutes);
    if (index < 0) return {state: 'done', day};
    const next = timed[index];
    return {state: 'today', day, next, minutesUntil: minutesOf(next.time) - minutes, later: timed.length - index - 1};
  }

  return Object.freeze({summarize, clock});
});
