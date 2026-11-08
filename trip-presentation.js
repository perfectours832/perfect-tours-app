/* Public trip presentation settings shared by the agent and client. */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TripPresentation = api;
})(typeof globalThis === 'object' ? globalThis : this, function (root) {
  'use strict';
  const MAX_COVER_LENGTH = 750000;

  function safeCover(value) {
    if (typeof value !== 'string' || !value.trim() || value.length > MAX_COVER_LENGTH) return '';
    const source = value.trim();
    if (/^data:image\/(?:jpeg|png|webp);base64,(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(source) && source.split(',')[1]) return source;
    try {
      const url = new URL(source);
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
    } catch (_) { return ''; }
  }

  function focus(value) {
    if (value === null || value === undefined || value === '') return 50;
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0, Math.min(100, Math.round(number))) : 50;
  }

  function validTimezone(value) {
    if (typeof value !== 'string' || !value.trim() || value.length > 100 || !/^[A-Za-z_][A-Za-z0-9_+./-]*$/.test(value.trim())) return false;
    try { new Intl.DateTimeFormat('en', {timeZone: value.trim()}).format(); return true; }
    catch (_) { return false; }
  }

  function cover(trip = {}) {
    const dedicated = safeCover(trip.cover_image_url);
    if (dedicated) return {url: dedicated, x: focus(trip.cover_focus_x), y: focus(trip.cover_focus_y)};
    const decoded = root?.ItineraryModel?.decode(trip.itinerary);
    const activities = decoded?.kind === 'structured'
      ? decoded.days.flatMap(day => day.activities)
      : [];
    const fallback = activities.map(activity => root.ItineraryModel.safeUrl(activity.image_url)).find(Boolean) || '';
    return {url: fallback, x: 50, y: 50};
  }

  return Object.freeze({safeCover, focus, validTimezone, cover, MAX_COVER_LENGTH});
});
