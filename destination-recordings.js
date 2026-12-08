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

  const thaiRecordings = [
    {
      "ids": [
        "hello",
        "good_evening",
        "goodbye"
      ],
      "native": "สวัสดี",
      "sourceText": "สวัสดี!",
      "url": "/assets/audio/th/hello-a293500b.mp3",
      "sha256": "a293500b46dcea5bc4783c6bbd10d270474e964a874a585ff1220a2e0002d31d",
      "byteLength": 25934,
      "sourceUrl": "https://tatoeba.org/en/sentences/show/7784257"
    },
    {
      "ids": [
        "thank_you_very_much"
      ],
      "native": "ขอบคุณมาก",
      "sourceText": "ขอบคุณมาก",
      "url": "/assets/audio/th/thank-you-very-much-98d97c24.mp3",
      "sha256": "98d97c2412bdfa45753b9702e4b60606866e301c8467f0d697d8b009a2e56af9",
      "byteLength": 29902,
      "sourceUrl": "https://tatoeba.org/en/sentences/show/8675965"
    },
    {
      "ids": [
        "good_night"
      ],
      "native": "ราตรีสวัสดิ์",
      "sourceText": "ราตรีสวัสดิ์",
      "url": "/assets/audio/th/good-night-59550e03.mp3",
      "sha256": "59550e0318b29e7bea9104867675480d5a08ff2486799c84dc215da0d1d1f5b3",
      "byteLength": 33979,
      "sourceUrl": "https://tatoeba.org/en/sentences/show/8676109"
    },
    {
      "ids": [
        "yes"
      ],
      "native": "ใช่",
      "sourceText": "ใช่",
      "url": "/assets/audio/th/yes-470a8bd3.wav",
      "sha256": "470a8bd398f438abd4e8e84f801d7285b3a98e19a492da07c16c765cee9d1b99",
      "byteLength": 32760,
      "sourceUrl": "https://tatoeba.org/en/sentences/show/8679137",
      "attribution": "ThaiVoice (Tatoeba), excerpt edited by Perfect Tours"
    },
    {
      "ids": [
        "no"
      ],
      "native": "ไม่",
      "sourceText": "ไม่",
      "url": "/assets/audio/th/no-a9dab1a6.wav",
      "sha256": "a9dab1a6b921a84ab1da56a55738f23f38b47c42c3a53693a8b7e16903945b20",
      "byteLength": 25426,
      "sourceUrl": "https://tatoeba.org/en/sentences/show/7878434",
      "attribution": "ThaiVoice (Tatoeba), excerpt edited by Perfect Tours"
    },
    {
      "ids": [
        "good_morning"
      ],
      "native": "อรุณสวัสดิ์",
      "sourceText": "อรุณสวัสดิ์",
      "url": "/assets/audio/th/good-morning-7d3cbf80.mp3",
      "sha256": "7d3cbf80be7aaaccdf5b12a4c69ed0f37960277af514c9e3effbc87b18afb25e",
      "byteLength": 9634,
      "sourceUrl": "https://huggingface.co/datasets/CMKL/Porjai-Thai-voice-dataset-central/blob/b4fbcbb638b6942399afad9871297032e6c6eb89/README.md",
      "attribution": "Artit Suwanbandit, Burin Naowarat, Orathai Sangpetch and Ekapol Chuangsuwanich (Porjai Thai Dialect Corpus, CMKL); excerpt edited by Perfect Tours",
      "attributionUrl": "https://doi.org/10.21437/Interspeech.2023-1828",
      "license": "CC BY-SA 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
      "locale": "th-TH"
    },
    {
      "ids": [
        "please"
      ],
      "native": "กรุณา",
      "sourceText": "กรุณา",
      "url": "/assets/audio/th/please-bb2a14d2.wav",
      "sha256": "bb2a14d248c34eb5b7754e6b94d421a7e77b9b18f3320efd7fae56b481f514c1",
      "byteLength": 42126,
      "sourceUrl": "https://tatoeba.org/en/sentences/show/8817757",
      "attribution": "TonySpeaks (Tatoeba), excerpt edited by Perfect Tours",
      "attributionUrl": "https://tatoeba.org/user/profile/TonySpeaks"
    }
  ].flatMap(({ids, ...recording}) => ids.map(id => ({
    id, languageCode: 'th', locale: 'th', appliesToLocales: ['th-TH'],
    attribution: 'ThaiVoice (Tatoeba)', attributionUrl: 'https://tatoeba.org/user/profile/ThaiVoice',
    license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    ...recording, sourceVerified: true, nativeReview: false
  })));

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
  russianNo('нет'), russianNo('Нет'),
  // Human source recordings: exact words, independently sourced rights; no
  // synthetic candidate is accepted merely because it decodes or plays.
  Object.freeze({
    "id": "thank_you",
    "languageCode": "bn",
    "locale": "bn",
    "native": "ধন্যবাদ",
    "url": "/assets/audio/bn/thank-you-f8df496a.wav",
    "sha256": "f8df496ac32254d5f0204dacbdcdde189146d81bb22a8fc0b1f9853e81d22549",
    "byteLength": 133932,
    "attribution": "Titodutta (speaker and recorder), Lingua Libre / Wikimedia Commons",
    "license": "CC0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/deed.en",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:LL-Q9610_(ben)-Titodutta-%E0%A6%A7%E0%A6%A8%E0%A7%8D%E0%A6%AF%E0%A6%AC%E0%A6%BE%E0%A6%A6.wav",
    "sourceText": "ধন্যবাদ",
    "bindingNote": "Exact source transcript; actual source language retained without a regional accent claim.",
    "appliesToLocales": [
      "bn-BD"
    ],
    "sourceVerified": true,
    "nativeReview": false
  }),
  Object.freeze({
    "id": "thank_you",
    "languageCode": "is",
    "locale": "is",
    "native": "takk",
    "url": "/assets/audio/is/thank-you-e82c16d4.wav",
    "sha256": "e82c16d4937f1de91770a2ff8358051879383ec549e67aab249b6d2195dc2c4b",
    "byteLength": 49836,
    "attribution": "Headphonehijack (speaker and recorder), Lingua Libre / Wikimedia Commons",
    "license": "CC BY 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/4.0",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:LL-Q294_(isl)-Headphonehijack-takk.wav",
    "sourceText": "takk",
    "bindingNote": "Exact source transcript; actual source language retained without a regional accent claim.",
    "appliesToLocales": [
      "is-IS"
    ],
    "sourceVerified": true,
    "nativeReview": false
  }),
  Object.freeze({
    "id": "thank_you",
    "languageCode": "ur",
    "locale": "ur",
    "native": "شُکْرِیَہ",
    "url": "/assets/audio/ur/thank-you-cf3e7d61.wav",
    "sha256": "cf3e7d611318ae5b1d39d2d8e4b0a9c1f7a11e06996e8d60c32ed4f326d44fe3",
    "byteLength": 101164,
    "attribution": "نعم البدل (speaker and recorder), Lingua Libre / Wikimedia Commons",
    "license": "CC0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/deed.en",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:LL-Q1617_(urd)-%D9%86%D8%B9%D9%85_%D8%A7%D9%84%D8%A8%D8%AF%D9%84-%D8%B4%DA%A9%D8%B1%DB%8C%DB%81.wav",
    "sourceText": "شکریہ",
    "bindingNote": "Explicit existing phrase binding; the source omits optional Urdu vowel marks, spoken words unchanged.",
    "appliesToLocales": [
      "ur-FJ",
      "ur-PK"
    ],
    "sourceVerified": true,
    "nativeReview": false
  }),
  Object.freeze({
    "id": "good_morning",
    "languageCode": "ur",
    "locale": "ur",
    "native": "صُبْح بَخَیر",
    "url": "/assets/audio/ur/good-morning-7fd04686.wav",
    "sha256": "7fd046869b15160ce16663e1e87587457217a83fbbca4fc8198a58f8bded9cb0",
    "byteLength": 133932,
    "attribution": "نعم البدل (speaker and recorder), Lingua Libre / Wikimedia Commons",
    "license": "CC0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/deed.en",
    "sourceUrl": "https://commons.wikimedia.org/wiki/File:LL-Q1617_(urd)-%D9%86%D8%B9%D9%85_%D8%A7%D9%84%D8%A8%D8%AF%D9%84-%D8%B5%D8%A8%D8%AD_%D8%A8%D8%AE%DB%8C%D8%B1.wav",
    "sourceText": "صبح بخیر",
    "bindingNote": "Explicit existing phrase binding; the source omits optional Urdu vowel marks, spoken words unchanged.",
    "appliesToLocales": [
      "ur-FJ",
      "ur-PK"
    ],
    "sourceVerified": true,
    "nativeReview": false
  }), ...thaiRecordings];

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
