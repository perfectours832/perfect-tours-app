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

  // Keep the exact country identity when a selection from the picker has
  // been saved as "City, Country". Never infer a country from a prefix alone.
  function countryAliases(guide) {
    return [guide.names?.he, guide.names?.en, guide.nativeName,
      ...(Array.isArray(guide.aliases) ? guide.aliases : [])]
      .filter(value => typeof value === 'string' && value.trim());
  }

  function cityAliases(city) {
    return [city?.names?.he, city?.names?.en,
      ...(Array.isArray(city?.aliases) ? city.aliases : [])]
      .filter(value => typeof value === 'string' && value.trim());
  }

  function exact(items, destination) {
    return items.some(value => normalize(value) === destination);
  }

  function exactCountry(entriesList, destination) {
    const found = entriesList.filter(guide => exact(countryAliases(guide), destination));
    return found.length === 1 ? found[0] : null;
  }

  function resolve(trip) {
    const raw = typeof trip === 'string' ? trip : trip?.destination;
    const destination = normalize(raw);
    if (!destination) return null;
    const all = entries();

    // Entire country names must win over partial matches. For example,
    // "French Guiana" contains "Guiana" and "France" must not hijack it.
    const directCountry = exactCountry(all, destination);
    if (directCountry) return directCountry;

    // The editor writes cities as "City, Country". Resolve both exact parts
    // before the legacy fuzzy lookup. This fixes homonymous city names
    // (Kingston, Georgetown, etc.) without changing any saved trip records.
    const separator = typeof raw === 'string' ? raw.lastIndexOf(',') : -1;
    if (separator > 0 && separator < raw.length - 1) {
      const cityPart = normalize(raw.slice(0, separator));
      const countryPart = normalize(raw.slice(separator + 1));
      const country = exactCountry(all, countryPart);
      if (country && Array.isArray(country.cities) &&
          country.cities.some(item => exact(cityAliases(item), cityPart))) return country;
    }

    // Single exact city aliases remain supported; ambiguous names still
    // require the country component to prevent showing the wrong guide.
    const exactCities = all.filter(guide =>
      Array.isArray(guide.cities) &&
      guide.cities.some(item => exact(cityAliases(item), destination)));
    if (exactCities.length === 1) return exactCities[0];
    if (exactCities.length > 1) return null;

    // Backward-compatible support for previously saved free-form trip titles.
    const found = all.filter(guide => {
      const excluded = Array.isArray(guide.excludedAliases) ? guide.excludedAliases : [];
      return !excluded.some(alias => matches(destination, alias)) && aliases(guide).some(alias => matches(destination, alias));
    });
    return found.length === 1 ? found[0] : null;
  }

  function city(guide, trip) {
    if (!guide || typeof guide !== 'object') return null;
    const raw = typeof trip === 'string' ? trip : trip?.destination;
    const destination = normalize(raw);
    const cities = Array.isArray(guide.cities) ? guide.cities.filter(value => value && typeof value === 'object') : [];
    const separator = typeof raw === 'string' ? raw.lastIndexOf(',') : -1;
    if (separator > 0 && separator < raw.length - 1) {
      const cityPart = normalize(raw.slice(0, separator));
      const countryPart = normalize(raw.slice(separator + 1));
      if (exact(countryAliases(guide), countryPart)) {
        const exactCity = cities.find(item => exact(cityAliases(item), cityPart));
        if (exactCity) return exactCity;
      }
    }
    const precise = cities.find(item => exact(cityAliases(item), destination));
    if (precise) return precise;
    const found = cities.find(value => cityAliases(value).some(alias => matches(destination, alias)));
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
