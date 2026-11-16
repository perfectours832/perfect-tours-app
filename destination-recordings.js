/* Reusable public phrase recordings. The recordings retain their own licences. */
(function (root, factory) {
  'use strict';
  const api = factory(root,
    typeof module === 'object' && module.exports ? require('./destination-recordings-generated') : null);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DestinationRecordings = api;
})(typeof globalThis === 'object' ? globalThis : this, function (root, defaultGenerated) {
  'use strict';

  // Source transcript and licence were verified against Commons imageinfo.
  // This does not claim a separate native-speaker pronunciation review.
  function english(id, native, filename, sha256, byteLength, publicDomain = false) {
    return Object.freeze({
      id, languageCode: 'en', locale: 'en-US', native,
      url: '/assets/audio/en-US/' + filename + '.ogg', sha256, byteLength,
      attribution: 'Dvortygirl (Wikimedia Commons)',
      license: publicDomain ? 'Public domain' : 'CC BY-SA 3.0',
      licenseUrl: publicDomain ? 'https://commons.wikimedia.org/wiki/Template:PD-self'
        : 'https://creativecommons.org/licenses/by-sa/3.0/',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:En-us-' + filename.replace(/-/g, '_') + '.ogg',
      sourceText: native.toLowerCase(),
      bindingNote: 'Case-only capitalization in the phrasebook; spoken words unchanged.',
      sourceVerified: true, nativeReview: false
    });
  }

  function russianNo(native) {
    return Object.freeze({
      id: 'no', languageCode: 'ru', locale: 'ru-RU', native,
      url: '/assets/audio/ru-RU/no.ogg',
      sha256: '2cbb3b9dac22c9e32da10bbb6815e9fb11c25024805dadf67f1014ad201cb193',
      byteLength: 17306, attribution: 'Pogrebnoj-Alexandroff (Wikimedia Commons)',
      license: 'CC BY 3.0', licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Ru-%D0%BD%D0%B5%D1%82.ogg',
      sourceText: 'нет',
      bindingNote: 'Explicit lowercase source / capitalized curated-text binding; spoken word unchanged.',
      sourceVerified: true, nativeReview: false
    });
  }

  const sourceEntries = [Object.freeze({
    id: 'no', languageCode: 'ka', locale: 'ka-GE', native: 'არა',
    url: '/assets/audio/ka-GE/no.wav',
    sha256: '7ac03168b4b0a3ed7fa3d2efede38b87e47d433ba76846fceb8eaf188ec48077',
    byteLength: 78100,
    attribution: 'Jana (speaker), Guilhelma (recording), Lingua Libre / Wikimedia Commons',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:LL-Q8108_(kat)-Jana_(Guilhelma)-%E1%83%90%E1%83%A0%E1%83%90.wav',
    sourceText: 'არა', sourceVerified: true, nativeReview: false
  }),
  english('hello', 'Hello', 'hello',
    'ade8485f1cfd454e27ec1bb93cc0234d3187b2507230f72e96f46ac686e82972', 9036, true),
  english('good_morning', 'Good morning', 'good-morning',
    '0efcf19cd95eda765320743405dd27bcc274e34c48da2b0e18694106f7178a6f', 9910),
  english('goodbye', 'Goodbye', 'goodbye',
    '35334cfbbef2243fc3b50e68e8aa49e5da1de2281bf6fa421b7f985ed5b389cd', 13588),
  english('please', 'Please', 'please',
    '36f9645b21f8ecc95bccbe7c55b0bb448c8b3fd4bf6b36197edcc9b7f03f6e58', 10734),
  english('yes', 'Yes', 'yes',
    'f6fa06d1d1b902ca9ff7221d13ae7257ac865ea2812d8f7bf31d7041472f8cb5', 16307),
  english('no', 'No', 'no',
    '065b7c161ca69af82eda6bf7190a69d18f647bc0c608264ee89ea3993bfaf9f6', 14141),
  // The two exact text spellings share one unchanged source recording.
  russianNo('нет'), russianNo('Нет')];

  function locale(value) {
    if (typeof value !== 'string') return '';
    const normalized = value.trim().replace(/_/g, '-').toLowerCase();
    return /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/.test(normalized) ? normalized : '';
  }
  const primary = value => locale(value).split('-')[0];
  // The existing device speech engine treats generic Norwegian and Bokmål as
  // interoperable. Nynorsk has its own reading and must retain its own voice.
  const languageKey = value => primary(value) === 'no' ? 'nb' : primary(value);
  const phraseId = value => {
    const id = typeof value === 'string' ? value.replace(/-/g, '_') : '';
    return id === 'toilet' ? 'where_is_the_toilet' : id;
  };

  function localeMatches(entry, options = {}) {
    const requested = locale(options.locale || options.languageCode);
    const language = languageKey(options.languageCode || requested);
    if (!language || language !== languageKey(entry.languageCode)) return false;
    const actual = locale(entry.locale);
    if (!actual) return false;
    const isCantoneseLocale = value => language === 'yue' && ['zh-hk', 'zh-mo'].includes(value);
    if (languageKey(actual) !== language && !isCantoneseLocale(actual)) return false;
    if (requested && languageKey(requested) !== language && !isCantoneseLocale(requested)) return false;
    // Every shared country binding is explicitly listed by the importer after
    // matching the actual native text. Merely sharing a language never grants
    // a recording an unlisted regional/dialect binding.
    if (requested.includes('-') && requested !== actual &&
        !(Array.isArray(entry.appliesToLocales) &&
          entry.appliesToLocales.some(value => locale(value) === requested))) return false;
    // The source voice keeps its real locale. An alias cannot bypass a strict
    // Castilian, Arabic-dialect, Cantonese or Mandarin voice restriction.
    if (Array.isArray(options.allowedVoiceLocales) &&
        !options.allowedVoiceLocales.some(value => locale(value) === actual)) return false;
    return true;
  }

  function create(values = []) {
    const entries = Object.freeze(values.filter(entry => entry && typeof entry === 'object').map(entry => {
      const copy = {...entry};
      if (Array.isArray(entry.appliesToLocales)) copy.appliesToLocales = Object.freeze([...entry.appliesToLocales]);
      return Object.freeze(copy);
    }));
    function find(phrase, options = {}) {
      if (!phrase || typeof phrase !== 'object' || typeof phrase.native !== 'string') return null;
      const taggedLanguage = phrase.languageCode || phrase.locale;
      if (taggedLanguage && languageKey(taggedLanguage) !== languageKey(options.languageCode || options.locale)) return null;
      let fallback = null;
      for (const entry of entries) {
        if (entry.sourceVerified !== true || entry.native !== phrase.native ||
            !localeMatches(entry, options) ||
            (phrase.id && phraseId(phrase.id) !== phraseId(entry.id))) continue;
        // A completed pack can explicitly keep one consistent voice. Priority
        // never relaxes the text, language, country or dialect checks above.
        if (entry.preferred === true) return entry;
        fallback ||= entry;
      }
      return fallback;
    }

    function listForPhrases(phrases, options = {}) {
      const found = new Map();
      for (const phrase of Array.isArray(phrases) ? phrases : []) {
        const recording = find(phrase, options);
        if (recording) found.set(recording.url, recording);
      }
      return [...found.values()];
    }
    return Object.freeze({entries, find, listForPhrases, create,
      forLocale: value => entries.filter(entry => entry.sourceVerified === true && localeMatches(entry,
        typeof value === 'string' ? {locale: value} : value || {}))});
  }

  const generated = root?.DestinationGeneratedRecordings || defaultGenerated;
  return create([...sourceEntries, ...(Array.isArray(generated?.entries) ? generated.entries : [])]);
});
