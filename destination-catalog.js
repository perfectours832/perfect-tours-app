/* Country guides are shared content, resolved without changing any trip data. */
(function (root, factory) {
  'use strict';
  const catalog = factory(() => {
    const editorial = root?.DestinationGuideData?.guides || [];
    const generated = root?.DestinationCountryReference?.guides?.(editorial) || [];
    return [...editorial, ...generated];
  });
  if (typeof module === 'object' && module.exports) module.exports = catalog;
  if (root) root.DestinationCatalog = catalog;
})(typeof globalThis === 'object' ? globalThis : this, function catalogFactory(readGuides) {
  'use strict';

  const text = value => typeof value === 'string' ? value : '';
  function normalize(value) {
    return text(value).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
  }

  function matches(destination, alias) {
    const needle = normalize(alias);
    if (!needle) return false;
    if (` ${destination} `.includes(` ${needle} `)) return true;
    // Hebrew destinations are often written as "טיול לגאורגיה". A single
    // preposition may be attached to an otherwise exact Hebrew country/city.
    return /^[\u05d0-\u05ea]+$/.test(needle) && destination.split(' ')
      .some(word => (/^[בלמו]/.test(word) && word.slice(1) === needle) ||
        (/^ו[בלמ]/.test(word) && word.slice(2) === needle));
  }

  function entries() {
    const value = readGuides();
    return Array.isArray(value) ? value.filter(guide => guide && typeof guide === 'object' && typeof guide.code === 'string') : [];
  }

  function aliases(guide) {
    return [guide.names?.he, guide.names?.en, guide.nativeName,
      ...(Array.isArray(guide.aliases) ? guide.aliases : []),
      ...(Array.isArray(guide.cities) ? guide.cities.flatMap(city =>
        [city?.names?.he, city?.names?.en, ...(Array.isArray(city?.aliases) ? city.aliases : [])]) : [])]
      .filter(value => typeof value === 'string' && value.trim());
  }

  function get(code) {
    const key = text(code).toUpperCase();
    return entries().find(guide => guide.code.toUpperCase() === key) || null;
  }

  function resolve(trip) {
    const destination = normalize(typeof trip === 'string' ? trip : trip?.destination);
    if (!destination) return null;
    const found = entries().filter(guide => {
      const excluded = Array.isArray(guide.excludedAliases) ? guide.excludedAliases : [];
      return !excluded.some(alias => matches(destination, alias)) && aliases(guide).some(alias => matches(destination, alias));
    });
    // A guide is never inferred from an unrelated timezone or used as a default.
    // With more countries in the catalog, ambiguous multi-country titles remain
    // unassigned instead of silently choosing the first guide in the array.
    return found.length === 1 ? found[0] : null;
  }

  function city(guide, trip) {
    if (!guide || typeof guide !== 'object') return null;
    const destination = normalize(typeof trip === 'string' ? trip : trip?.destination);
    const cities = Array.isArray(guide.cities) ? guide.cities.filter(value => value && typeof value === 'object') : [];
    const found = cities.find(value => [value.names?.he, value.names?.en,
      ...(Array.isArray(value.aliases) ? value.aliases : [])].some(alias => matches(destination, alias)));
    if (found) return found;
    const capital = cities.find(value => normalize(value.names?.en) === normalize(guide.capital?.names?.en));
    return capital || cities[0] || (guide.capital?.names ? {
      names: guide.capital.names, timezone: guide.timezone,
      weatherQuery: guide.capital.mapQuery
    } : null);
  }

  function createCatalog(guides) {
    // Useful for future country modules and for isolated catalog tests.
    return catalogFactory(() => guides);
  }

  return Object.freeze({normalize, matches, get, resolve, city, list: () => entries().slice(), createCatalog});
});
