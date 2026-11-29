/* Read-only destination concierge. No customer data, quotes or speech are fabricated. */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.DestinationGuide = api;
})(typeof globalThis === 'object' ? globalThis : this, function (root) {
  'use strict';

  let sequence = 0;
  const mounts = new WeakMap();
  const str = value => typeof value === 'string' ? value : '';
  const esc = value => str(value).replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));
  const local = (value, lang) => typeof value === 'string' ? value : str(value?.[lang]) || str(value?.he) || str(value?.en);
  const list = value => Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : [];
  const dictionaries = {
    he: {
      guide: 'להכיר את היעד', population: 'אוכלוסייה', capital: 'עיר הבירה', language: 'שפה רשמית', currency: 'המטבע המקומי',
      localTime: 'השעה המקומית', weather: 'מזג האוויר', forecast: 'לפתיחת תחזית עדכנית', maps: 'פתיחה ב־Google Maps',
      translate: 'עברית לשפה המקומית', converter: 'לפתיחת המרת מטבע בגוגל', facts: 'עובדות שכדאי להכיר',
      tips: 'טיפים לדרך', dictionary: 'מדברים מקומית', phrases: 'ביטויים שימושיים', phonetic: 'תעתיק הגייה מקורב',
      speak: phrase => `השמעת ${phrase}`, stop: 'עצירת ההשמעה', speaking: 'משמיע את הביטוי…', preparing: 'מכין את ההשמעה…',
      unsupported: 'השמעה אינה זמינה כרגע לשפה הזו. אפשר לקרוא את הביטוי ולהיעזר בתעתיק, אם קיים.',
      speechError: 'לא הצלחנו להשמיע את הביטוי. אפשר להיעזר בביטוי המוצג ובתעתיק, אם קיים.',
      travel: 'מידע שימושי למטייל', more: 'טיפים ועובדות', emergency: 'מספרי חירום', embassy: 'שגרירות ישראל', chabad: 'בתי חב״ד', kosher: 'אוכל כשר',
      transport: 'להתנייד ביעד', customs: 'מנהגים שכדאי להכיר', details: 'פרטים עדכניים', source: 'מקור',
      sources: 'מקורות ועדכניות המידע', checked: 'נבדק בתאריך', photo: 'מקור התמונה', unavailable: 'מידע אינו זמין כרגע',
      asOf: 'נכון ל־', localCity: 'לפי השעה המקומית ב', emptyTitle: 'עדיין אין מדריך ליעד הזה',
      emptyText: 'אפשר להמשיך למסלול ולמסמכים מהתפריט התחתון.', today: 'התאריך ביעד',
      sameTime: 'אותה השעה כמו בישראל', ahead: duration => `היעד מקדים את ישראל ב${duration}`, behind: duration => `היעד מאחר אחרי ישראל ב${duration}`
    },
    en: {
      guide: 'Meet your destination', population: 'Population', capital: 'Capital city', language: 'Official language', currency: 'Local currency',
      localTime: 'Local time', weather: 'Weather', forecast: 'Open the latest forecast', maps: 'Open in Google Maps',
      translate: 'Hebrew to the local language', converter: 'Open Google currency conversion', facts: 'Things to know',
      tips: 'Tips for your trip', dictionary: 'Speak like a local', phrases: 'useful phrases', phonetic: 'Approximate pronunciation in Hebrew',
      speak: phrase => `Listen to ${phrase}`, stop: 'Stop playback', speaking: 'Playing the phrase…', preparing: 'Preparing playback…',
      unsupported: 'Audio is not currently available for this language. You can read the native phrase and pronunciation guide, when available.',
      speechError: 'The phrase could not be played. You can use the native phrase and pronunciation guide, when available.',
      travel: 'Useful travel information', more: 'Tips & facts', emergency: 'Emergency numbers', embassy: 'Embassy of Israel', chabad: 'Chabad centres', kosher: 'Kosher food',
      transport: 'Getting around', customs: 'Local customs', details: 'Current details', source: 'Source',
      sources: 'Sources and information dates', checked: 'Checked on', photo: 'Photo source', unavailable: 'Information is not available yet',
      asOf: 'As of ', localCity: 'Local time in ', emptyTitle: 'A guide is not available for this destination yet',
      emptyText: 'Your itinerary and documents are still available from the bottom menu.', today: 'Date at your destination',
      sameTime: 'Same time as Israel', ahead: duration => `${duration} ahead of Israel`, behind: duration => `${duration} behind Israel`
    }
  };

  const icons = {
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a19 19 0 0 0 0 18 19 19 0 0 0 0-18Z"/>',
    people: '<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5"/>',
    pin: '<path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    language: '<path d="M4 5h12M10 3v2M6 5c0 7 7 11 10 11M14 5c0 7-7 11-10 11m10 5 4-10 4 10m-7-3h6"/>',
    currency: '<ellipse cx="10" cy="6" rx="7" ry="3"/><path d="M3 6v5c0 2 3 3 7 3m-7-3v5c0 2 3 3 7 3m7-13v5"/><circle cx="17" cy="17" r="5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    weather: '<path d="M5 16a4 4 0 1 1 2-7 6 6 0 0 1 11 2 3 3 0 0 1 0 6H5Z"/><path d="M17 3v1m4 2-1 1M4 20h13"/>',
    arrow: '<path d="M5 19 19 5M6 5h13v13"/>',
    speaker: '<path d="m11 4-6 5H2v6h3l6 5V4Zm4 4a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
    phone: '<path d="m7 3 3 5-3 2c2 4 3 5 7 7l2-3 5 3-1 4C10 22 2 14 3 4l4-1Z"/>'
  };
  const icon = key => `<svg class="dg-icon" viewBox="0 0 24 24" aria-hidden="true">${Object.hasOwn(icons, key) ? icons[key] : icons.globe}</svg>`;

  function safeUrl(value) {
    if (typeof value !== 'string' || !value.trim() || value.length > 8192) return '';
    try {
      const url = new URL(value.trim());
      return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
    } catch (_) { return ''; }
  }

  function safeImage(value) {
    const external = safeUrl(value);
    if (external) return external;
    const path = str(value);
    return /^(?:\.\/)?assets\/destinations\/[a-z\d][a-z\d._/-]*$/i.test(path) && !/(?:^|\/)\.\.(?:\/|$)/.test(path) ? path : '';
  }

  function external(url, label, className = '', extra = '') {
    const safe = safeUrl(url);
    return safe ? `<a class="${className}" href="${esc(safe)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" ${extra}>${label}</a>` : '';
  }

  function offsetMinutes(timezone, date) {
    const fields = new Intl.DateTimeFormat('en-US', {timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'}).formatToParts(date);
    const value = key => Number(fields.find(part => part.type === key)?.value);
    const localTimestamp = Date.UTC(value('year'), value('month') - 1, value('day'), value('hour'), value('minute'), value('second'));
    return Math.round((localTimestamp - Math.floor(date.getTime() / 1000) * 1000) / 60000);
  }

  function durationText(minutes, lang) {
    const hours = Math.floor(minutes / 60), rest = minutes % 60;
    if (lang === 'en') return [hours ? `${hours} ${hours === 1 ? 'hour' : 'hours'}` : '', rest ? `${rest} ${rest === 1 ? 'minute' : 'minutes'}` : ''].filter(Boolean).join(' and ');
    return [hours ? hours === 1 ? 'שעה' : hours === 2 ? 'שעתיים' : `${hours} שעות` : '', rest ? rest === 1 ? 'דקה' : `${rest} דקות` : ''].filter(Boolean).join(' ו־');
  }

  function clockSnapshot(timezone, lang = 'he', at = new Date()) {
    try {
      const date = at instanceof Date ? at : new Date(at);
      if (!Number.isFinite(date.getTime()) || !str(timezone)) return null;
      const locale = lang === 'en' ? 'en-GB' : 'he-IL';
      const differenceMinutes = offsetMinutes(timezone, date) - offsetMinutes('Asia/Jerusalem', date);
      const w = dictionaries[lang === 'en' ? 'en' : 'he'];
      return {
        time: new Intl.DateTimeFormat(locale, {timeZone: timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(date),
        date: new Intl.DateTimeFormat(locale, {timeZone: timezone, day: 'numeric', month: 'long'}).format(date),
        iso: date.toISOString(), differenceMinutes,
        difference: differenceMinutes === 0 ? w.sameTime : w[differenceMinutes > 0 ? 'ahead' : 'behind'](durationText(Math.abs(differenceMinutes), lang))
      };
    } catch (_) { return null; }
  }

  function dateLabel(value, lang) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(str(value))) return '';
    const date = new Date(`${value}T12:00:00Z`);
    if (!Number.isFinite(date.getTime())) return '';
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'he-IL', {year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC'}).format(date);
  }

  function mount(host, {trip = {}, language = 'he', active = false} = {}) {
    if (!host || typeof host.innerHTML !== 'string') return {setActive() {}, destroy() {}};
    mounts.get(host)?.destroy();
    const lang = language === 'en' ? 'en' : 'he', w = dictionaries[lang], prefix = `dg-${++sequence}`;
    const doc = host.ownerDocument;
    const guide = root.DestinationCatalog?.resolve?.(trip) || null;
    const city = guide ? root.DestinationCatalog?.city?.(guide, trip) : null;
    let destroyed = false, isActive = false, timer = null, speech = null, currentPhrase = null, speechRun = 0;
    let audioControls = null;
    const speechEngine = root.DestinationRecordedSpeech || root.DestinationSpeech;
    host.classList.add('destination-guide');
    host.setAttribute('lang', lang);
    host.setAttribute('dir', lang === 'he' ? 'rtl' : 'ltr');
    host.setAttribute('aria-labelledby', `${prefix}-title`);
    if (guide) host.dataset.guideCountry = str(guide.code);
    else delete host.dataset.guideCountry;

    const sources = list(guide?.sources);
    const sourceLink = id => {
      const source = sources.find(item => item.id === id);
      return source ? external(source.url, esc(w.source), 'dg-source-link', `aria-label="${esc(str(source.title) || w.source)}"`) : '';
    };
    const textList = values => list(values).map(item => {
      const text = local(item.text || item, lang);
      return text ? `<li><span>${esc(text)}</span>${sourceLink(item.sourceId)}</li>` : '';
    }).join('');
    const name = guide ? local(guide.names, lang) : '';
    const cityName = city ? local(city.names, lang) : '';
    const timezone = str(city?.timezone) || str(guide?.timezone);
    const primaryLanguage = list(guide?.languages)[0] || null;
    const phrases = list(guide?.phrases).filter(phrase => str(phrase.native) && str(phrase.he));
    let speechPhrases = phrases;
    const languageName = local(primaryLanguage?.names, lang);
    const targetLanguage = /^[a-z]{2,3}(?:-[a-z\d]+)?$/i.test(str(primaryLanguage?.code)) ? primaryLanguage.code : '';
    const translateUrl = targetLanguage ? `https://translate.google.com/?sl=he&tl=${encodeURIComponent(targetLanguage)}&op=translate` : '';
    const dictionaryLanguages = list(guide?.languages).filter(item => /^[a-z]{2,3}(?:-[a-z\d]+)?$/i.test(str(item.code)));
    const fallbackPhrases = [
      {he: 'שלום', en: 'Hello'}, {he: 'בוקר טוב', en: 'Good morning'},
      {he: 'ערב טוב', en: 'Good evening'}, {he: 'לילה טוב', en: 'Good night'},
      {he: 'תודה', en: 'Thank you'}, {he: 'תודה רבה', en: 'Thank you very much'},
      {he: 'בבקשה', en: 'Please'}, {he: 'סליחה', en: 'Excuse me'},
      {he: 'להתראות', en: 'Goodbye'}, {he: 'כן', en: 'Yes'}, {he: 'לא', en: 'No'},
      {he: 'כמה זה עולה?', en: 'How much does it cost?'},
      {he: 'איפה השירותים?', en: 'Where is the toilet?'}
    ];
    const translationLink = (source, target) => 'https://translate.google.com/?sl=' + lang +
      '&tl=' + encodeURIComponent(target) + '&text=' + encodeURIComponent(source) + '&op=translate';
    const fallbackLanguage = dictionaryLanguages[0]?.code || '';
    // A curated primary phrasebook must not hide a destination's other languages.
    // Spain, for example, has Spanish PLUS Basque, Catalan and Galician.
    const fallbackDictionary = Boolean(guide?.generic && dictionaryLanguages.length &&
      (!phrases.length || dictionaryLanguages.length > 1));

    // Same two-column row for curated and generated dictionaries.
    // RTL fixes the Hebrew meaning on the right and the local phrase on the left,
    // independent of the destination language's writing direction.
    function phraseRowMarkup({index, source, spoken, native, pronunciation, languageTag, id, isFallback}) {
      const label = str(source);
      const phonetic = str(pronunciation);
      const local = str(native);
      // Hebrew is already readable in the customer's language. Mark it as
      // self-readable instead of falsely reporting missing Hebrew phonetics.
      const nativeAlreadyHebrew = /^he(?:-|$)/i.test(str(languageTag)) && /[א-ת]/.test(local);
      const phoneticLabel = phonetic || (nativeAlreadyHebrew
        ? (lang === 'he' ? 'הביטוי כבר כתוב בעברית' : 'Already written in Hebrew')
        : (lang === 'he' ? 'תעתיק עברי טרם זמין' : 'Hebrew pronunciation not available'));
      const attr = isFallback
        ? ' data-dg-fallback-phrase="' + index + '"'
        : ' data-dg-phrase="' + index + '" data-guide-phrase="' + esc(str(id)) + '"';
      const audio = spoken
        ? '<button type="button" class="dg-speak" data-dg-speak="' + index +
          '" data-guide-speak="' + esc(str(id)) + '" aria-label="' + esc(w.speak(label)) +
          '" aria-pressed="false" hidden>' + icon('speaker') + '</button>' : '';
      return '<li class="dg-phrase"' + attr + '>' +
        '<div class="dg-phrase-layout" dir="rtl">' +
          '<div class="dg-phrase-meaning">' +
            '<strong lang="' + lang + '" dir="' + (lang === 'he' ? 'rtl' : 'ltr') +
              '">' + esc(label) + '</strong>' +
            '<p class="dg-phrase-phonetic' + (phonetic || nativeAlreadyHebrew ? '' : ' dg-phrase-phonetic-missing') +
              '" lang="' + (phonetic ? 'he' : lang) + '" dir="' +
              (phonetic || lang === 'he' ? 'rtl' : 'ltr') + '">' +
              esc(phoneticLabel) + '</p>' +
          '</div>' +
          '<div class="dg-phrase-local">' +
            '<div class="dg-phrase-audio">' + audio + '</div>' +
            (local
              ? '<p class="dg-phrase-native" lang="' + esc(str(languageTag)) +
                '" dir="auto">' + esc(local) + '</p>'
              : '<p class="dg-phrase-unavailable">' +
                esc(lang === 'he' ? 'הביטוי בשפה הזו עדיין אינו זמין' :
                  'This phrase is not available in the selected language') + '</p>') +
          '</div>' +
        '</div></li>';
    }
    // Local Arabic is not one spoken dialect. Label which variety the visitor
    // is seeing and never attach generic Arabic TTS to a regional phrasebook.
    const arabicVariant = code => root.DestinationPhraseLibrary?.variant?.(code,guide?.code) || '';
    const arabicDialectHint = code => {
      if (['HK','MO'].includes(guide?.code) && code === 'yue') {
        return lang === 'he'
          ? 'קנטונזית מדוברת — תעתיק עברי מקורב שאינו משקף את הטונים. השמעה רק בקול קנטונזי מתאים במכשיר.'
          : 'Spoken Cantonese; Hebrew approximations cannot encode tones. Audio requires a Cantonese device voice.';
      }
      if (['HK','MO'].includes(guide?.code) && code === 'zh') {
        return lang === 'he'
          ? 'מנדרינית (סינית תקנית) — אינה קנטונזית. ההשמעה תשתמש רק בקול מנדריני מזוהה.'
          : 'Mandarin Chinese, not Cantonese. Audio requires an explicitly tagged Mandarin voice.';
      }
      if (guide?.code === 'ET' && code === 'am') {
        return lang === 'he'
          ? 'אמהרית: תעתיק עברי מקורב בלבד. ברכת הערב פונה לקבוצה; לילה טוב ולהתראות מנוסחים כאן בפנייה לגבר. אין אישור דובר שפת אם או הבטחת קול במכשיר.'
          : 'Amharic: approximate Hebrew reading only. Evening greeting addresses a group; good night and goodbye address a man. Native and device audio not verified.';
      }
      if (code !== 'ar') return '';
      const dialect=arabicVariant(code);
      if (lang === 'he') {
        return ({
          'ar-EG':'ערבית מצרית מדוברת',
          'ar-LEV':'ערבית לבנטינית מדוברת (נוסח נפוץ; יש הבדלים מקומיים)',
          'ar-MA':'ערבית מרוקאית מדוברת (דאריג׳ה)',
          ar:'ערבית תקנית/ספרותית — לא בהכרח הניב המקומי'
        })[dialect] + '. תעתיק עברי מקורב; השמעה רק בקול מכשיר שמתאים לניב.';
      }
      return ({
        'ar-EG':'Spoken Egyptian Arabic',
        'ar-LEV':'Spoken Levantine Arabic (regional usage varies)',
        'ar-MA':'Spoken Moroccan Arabic (Darija)',
        ar:'Modern Standard Arabic; not necessarily the local spoken dialect'
      })[dialect] + '. Hebrew reading aids are approximate; audio requires an appropriate device voice.';
    };
    const dialectVoiceLocales = code => {
      // Some Web Speech engines tag Cantonese as zh-HK instead of yue-HK.
      // Do not accept generic Mandarin for Cantonese, or Cantonese for Mandarin.
      if (['HK','MO'].includes(guide?.code)) {
        if (code === 'yue') return ['yue','yue-HK','yue-MO','zh-HK','zh-MO'];
        if (code === 'zh') return ['zh-CN','zh-TW','zh-SG'];
      }
      if (code !== 'ar') return undefined;
      return ({
        'ar-EG':['ar-EG'],
        'ar-LEV':['ar-IL','ar-JO','ar-LB','ar-PS','ar-SY'],
        'ar-MA':['ar-MA']
      })[arabicVariant(code)];
    };

    function fallbackPhraseMarkup(target) {
      // Preserve the country's edited primary dictionary, including its
      // pronunciation variant and original source notes, when it is selected.
      if (phrases.length && target === targetLanguage) {
        speechPhrases = phrases;
        return phrases.map((phrase, index) => phraseRowMarkup({
          index, source: lang === 'he' ? phrase.he : str(phrase.en) || phrase.he,
          spoken: phrase, native: phrase.native,
          pronunciation: phrase.pronunciationHe,
          languageTag: targetLanguage, id: phrase.id, isFallback: false
        })).join('');
      }
      const library = root.DestinationPhraseLibrary;
      const translations = library?.lookup?.(target, guide?.code) || [];
      const matched = new Map(translations.map(item => [item.id, item]));
      const ids = library?.ids || [];
      const language = dictionaryLanguages.find(item => item.code === target);
      speechPhrases = fallbackPhrases.map((phrase, index) => {
        const translation = matched.get(ids[index]);
        return str(translation?.native)
          ? {id: ids[index], he: phrase.he, en: phrase.en, native: translation.native,
             languageCode: target, pronunciationEn: str(translation.romanization),
             pronunciationHe: str(translation.pronunciationHe)}
          : null;
      });
      return fallbackPhrases.map((phrase, index) => {
        const meaning = lang === 'he' ? phrase.he : phrase.en;
        // Irish replies to questions normally repeat the verb; 'Sea/Ní hea
        // only answer certain copular questions. Khmer polite "yes" differs
        // by speaker gender. Show the restriction next to the Hebrew meaning.
        const answerNote = target === 'yue' && (ids[index] === 'yes' || ids[index] === 'no')
          ? (lang === 'he' ? ' (תלוי בשאלה)' : ' (depends on the question)')
          : target === 'yue' && ids[index] === 'good_evening'
            ? (lang === 'he' ? ' (בקנטונזית נהוג לומר שלום)' : ' (Cantonese uses hello)')
            : target === 'yue' && ids[index] === 'thank_you'
              ? (lang === 'he' ? ' (בעיקר על מתנה; על שירות אומרים 唔該)' : ' (gift; for service say 唔該)')
              : target === 'ga' && (ids[index] === 'yes' || ids[index] === 'no')
          ? (lang === 'he' ? ' (תלוי בשאלה)' : ' (depends on the question)')
          : target === 'km' && ids[index] === 'yes'
            ? (lang === 'he' ? ' (צורה לנשים)' : ' (female speaker form)')
            : target === 'ar' && ids[index] === 'good_night'
              ? (lang === 'he' ? ' (פנייה לגבר)' : ' (addressing a man)')
              : target === 'ar' && ids[index] === 'please' && arabicVariant(target) !== 'ar-MA'
                ? (lang === 'he' ? ' (פנייה לגבר)' : ' (addressing a man)')
                : '';
        const source = meaning + answerNote;
        const spoken = speechPhrases[index];
        return phraseRowMarkup({
          index, source, spoken, native: spoken?.native,
          pronunciation: spoken?.pronunciationHe,
          languageTag: str(language?.locale) || target,
          id: spoken?.id, isFallback: true
        });
      }).join('');
    }
    const externalPhrasebookNote = lang === 'he'
      ? 'הביטויים מופיעים בשפה המקומית. התעתיק העברי מוצג מתחת למילה בעברית, אם הוא זמין. ההשמעה פועלת רק כשקיים קול מתאים במכשיר.'
      : 'Local phrases appear on the left, with available Hebrew pronunciation under the meaning. Playback requires a matching device voice.';
    const fallbackLanguageControl = dictionaryLanguages.length > 1
      ? '<label class="dg-language-label" for="' + prefix + '-lang">' +
        esc(lang === 'he' ? 'שפת המילון' : 'Phrasebook language') + '</label>' +
        '<select class="dg-language-select" id="' + prefix + '-lang" data-dg-language>' +
        dictionaryLanguages.map(item => '<option value="' + esc(item.code) + '">' +
          esc(local(item.names, lang) || item.code) + '</option>').join('') + '</select>'
      : '<p class="dg-language-single">' +
          esc(dictionaryLanguages.length ? local(dictionaryLanguages[0].names, lang)
            : (lang === 'he' ? 'בחירת שפה אוטומטית' : 'Automatic language selection')) + '</p>';
    const currency = /^[A-Z]{3}$/.test(str(guide?.currency?.code)) ? guide.currency.code : '';
    const currencyUrl = currency ? `https://www.google.com/search?q=${encodeURIComponent(`1 ${currency} to ILS`)}&hl=${lang}` : '';
    const capitalName = local(guide?.capital?.names, lang);
    const capitalQuery = str(guide?.capital?.mapQuery) || [local(guide?.capital?.names, 'en'), local(guide?.names, 'en')].filter(Boolean).join(', ');
    const mapsUrl = capitalName && capitalQuery ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(capitalQuery)}` : '';
    const weatherQuery = str(city?.weatherQuery) || [local(city?.names, 'en'), local(guide?.names, 'en'), 'weather'].filter(Boolean).join(' ');
    const weatherUrl = safeUrl(city?.weatherUrl) || (cityName ? `https://www.google.com/search?q=${encodeURIComponent(weatherQuery)}` : '');

    function card(key, label, value, hint, url = '', valueClass = '') {
      const keys = {people: 'population', pin: 'capital', language: 'language', currency: 'currency', weather: 'weather'};
      const attributes = `data-guide-card="${esc(keys[key] || key)}"`;
      const body = `${icon(key)}<span class="dg-card-label">${esc(label)}</span><strong class="dg-card-value ${valueClass}">${value || esc(w.unavailable)}</strong>${hint ? `<span class="dg-card-hint">${esc(hint)}</span>` : ''}${url ? icon('arrow') : ''}`;
      return (url && external(url, body, `dg-card dg-card-link dg-card-${key}`, attributes)) || `<article class="dg-card dg-card-${key}" ${attributes}>${body}</article>`;
    }

    function serviceGroup(title, entries) {
      const rows = list(entries).map(item => {
        const titleText = local(item.name, lang);
        const detail = local(item.text, lang);
        const rawPhone = str(item.phone).trim();
        const phone = rawPhone.replace(/[ ()-]/g, '');
        const safePhone = /^\+?\d{3,15}$/.test(phone) ? phone : '';
        const address = local(item.address, lang);
        const action = external(item.url, `${esc(w.details)}${icon('arrow')}`, 'dg-service-link');
        if (!titleText || (!action && !safePhone && !address && !detail)) return '';
        return `<li><strong>${esc(titleText)}</strong>${detail ? `<p>${esc(detail)}</p>` : ''}${address ? `<p class="dg-service-address">${esc(address)}</p>` : ''}<div class="dg-service-actions">${safePhone ? `<a class="dg-phone" href="tel:${esc(safePhone)}" target="_blank" rel="noopener noreferrer">${icon('phone')}<bdi dir="ltr">${esc(rawPhone)}</bdi></a>` : ''}${action}${sourceLink(item.sourceId)}</div></li>`;
      }).join('');
      return rows ? `<section class="dg-service-group"><h4>${esc(title)}</h4><ul class="dg-service-list">${rows}</ul></section>` : '';
    }

    if (!guide) {
      const destination = str(trip?.destination).trim().slice(0, 200);
      host.innerHTML = `<section class="dg-empty">${icon('globe')}<span class="dg-eyebrow">${esc(w.guide)}</span><h2 id="${prefix}-title" tabindex="-1">${esc(w.emptyTitle)}</h2>${destination ? `<p class="dg-empty-destination">${esc(destination)}</p>` : ''}<p>${esc(w.emptyText)}</p></section>`;
    } else {
      // Country identity covers use civic architecture, not tourist attractions.
      // Only explicitly reviewed, attributed photographs qualify.
      const governmentImages = {
        SE: {
          url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Sveriges_riksdag.jpg?width=960',
          alt: {he: 'בניין הפרלמנט השוודי בסטוקהולם', en: 'Swedish Parliament House, Stockholm'},
          credit: 'Christian Gidlöf / Wikimedia Commons (Public domain)',
          sourceUrl: 'https://commons.wikimedia.org/wiki/File:Sveriges_riksdag.jpg'
        },
        PE: {
          url: 'https://upload.wikimedia.org/wikipedia/commons/d/d3/Palacio_de_Gobierno_Per%C3%BA.jpg',
          alt: {he: 'ארמון הממשלה בלימה, פרו', en: 'Government Palace, Lima, Peru'},
          credit: 'Herwarth Morales / Wikimedia Commons',
          sourceUrl: 'https://commons.wikimedia.org/wiki/File:Palacio_de_Gobierno_Per%C3%BA.jpg',
          license: 'CC BY-SA 4.0',
          licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/'
        },
        NZ: {
          url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Beehive_and_Parliament_House_in_New_Zealand.jpg?width=960',
          alt: {he: 'בניין ה"כוורת" ובית הפרלמנט בוולינגטון, ניו זילנד', en: 'The Beehive and Parliament House, Wellington, New Zealand'},
          credit: 'ProtoKiwi / Wikimedia Commons',
          sourceUrl: 'https://commons.wikimedia.org/wiki/File:Beehive_and_Parliament_House_in_New_Zealand.jpg',
          license: 'CC BY-SA 4.0',
          licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/'
        }
      };
      const civicImage = governmentImages[guide.code];
      const image = safeImage(civicImage?.url);
      const credit = external(civicImage?.sourceUrl, esc(str(civicImage?.credit) || w.photo), 'dg-image-credit');
      const license = external(civicImage?.licenseUrl, esc(str(civicImage?.license) || 'License'), 'dg-image-credit');
      const population = typeof guide.population?.value === 'number' ? guide.population.value : NaN;
      const populationValue = Number.isFinite(population) && population > 0 ? new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'he-IL').format(population) : '';
      const asOf = dateLabel(guide.population?.asOf, lang);
      const facts = textList(guide.facts);
      const tips = textList(guide.tips), transport = textList(guide.transport), customs = textList(guide.customs);
      const emergency = list(guide.emergency).map(item => {
        const number = str(item.number).replace(/[ ()-]/g, '');
        const label = local(item.label, lang);
        return /^\+?\d{3,15}$/.test(number) && label ? `<li><a class="dg-emergency-link" href="tel:${esc(number)}" target="_blank" rel="noopener noreferrer">${icon('phone')}<span>${esc(label)}</span><bdi dir="ltr">${esc(number)}</bdi></a>${sourceLink(item.sourceId)}</li>` : '';
      }).join('');
      const services = serviceGroup(w.embassy, guide.embassy) + serviceGroup(w.chabad, guide.chabad) + serviceGroup(w.kosher, guide.kosher);
      const sourcesMarkup = sources.map(item => {
        const link = external(item.url, `${esc(str(item.title) || w.source)}${icon('arrow')}`, 'dg-source-title');
        const checked = dateLabel(item.checkedAt, lang);
        return link ? `<li>${link}${checked ? `<small>${esc(w.checked)} ${esc(checked)}</small>` : ''}</li>` : '';
      }).join('');
      host.innerHTML = `<header class="dg-header"><div class="dg-hero${image ? ' dg-has-photo' : ''}">${image ? `<img class="dg-hero-photo" src="${esc(image)}" alt="${esc(local(civicImage?.alt, lang) || name)}" referrerpolicy="no-referrer">` : ''}<div class="dg-hero-content"><span class="dg-eyebrow">${esc(w.guide)}</span><h2 id="${prefix}-title" tabindex="-1"><span class="dg-country-flag" aria-hidden="true">${esc(str(guide.flag))}</span>${esc(name)}</h2></div></div>${credit || license ? `<div class="dg-photo-credits">${credit}${credit && license ? '<span aria-hidden="true"> · </span>' : ''}${license}</div>` : ''}</header>
        <div class="dg-card-grid" aria-label="${esc(w.guide)}">
          ${card('people', w.population, esc(populationValue), asOf ? `${w.asOf}${asOf}` : '', guide.generic ? `https://data.worldbank.org/indicator/SP.POP.TOTL?locations=${encodeURIComponent(guide.code)}` : '')}
          ${card('pin', w.capital, esc(capitalName), mapsUrl ? w.maps : '', mapsUrl)}
          ${card('language', w.language, esc(languageName), translateUrl ? w.translate : '', translateUrl)}
          ${card('currency', w.currency, `${esc(local(guide.currency?.names, lang))}${currency ? `<span class="dg-currency-pair" dir="ltr">${esc(currency)} → ILS</span>` : ''}`, currencyUrl ? w.converter : '', currencyUrl)}
          <article class="dg-card dg-card-clock" data-guide-card="clock">${icon('clock')}<span class="dg-card-label">${esc(w.localTime)}</span><time class="dg-card-value dg-clock-value" data-dg-time data-guide-clock dir="ltr">—</time><span class="dg-card-hint" data-dg-date></span><span class="dg-clock-difference" data-dg-difference data-guide-local-difference></span>${cityName ? `<small class="dg-clock-city">${esc(w.localCity)}${esc(cityName)}</small>` : ''}</article>
          ${card('weather', w.weather, esc(cityName), weatherUrl ? w.forecast : '', weatherUrl)}
        </div>
        ${emergency || services || transport || customs ? `<details class="dg-disclosure dg-travel"><summary>${icon('globe')}<span><strong>${esc(w.travel)}</strong></span></summary><div class="dg-disclosure-body">${emergency ? `<section class="dg-emergency"><h4>${esc(w.emergency)}</h4><ul>${emergency}</ul></section>` : ''}${services}${transport ? `<section class="dg-service-group"><h4>${esc(w.transport)}</h4><ul class="dg-text-list">${transport}</ul></section>` : ''}${customs ? `<section class="dg-service-group"><h4>${esc(w.customs)}</h4><ul class="dg-text-list">${customs}</ul></section>` : ''}</div></details>` : ''}
        ${fallbackDictionary ? `<details class="dg-disclosure dg-dictionary"><summary>${icon('language')}<span><strong>${esc(w.dictionary)}</strong><small>${fallbackPhrases.length} ${esc(w.phrases)}</small></span></summary><div class="dg-disclosure-body"><p class="dg-phonetic-note">${esc(externalPhrasebookNote)}</p><p class="dg-speech-status" role="status" aria-live="polite"></p><div class="dg-language-control">${fallbackLanguageControl}</div>${dictionaryLanguages.some(item => item.code === 'ar' || item.code === 'yue') ? `<p class="dg-phonetic-note" data-dg-arabic-note${['ar','yue','zh'].includes(fallbackLanguage) ? '' : ' hidden'}>${esc(arabicDialectHint(fallbackLanguage))}</p>` : ''}<ul class="dg-phrases" data-dg-phrase-list>${fallbackPhraseMarkup(fallbackLanguage)}</ul><p class="dg-phrase-credit"><a href="https://github.com/MethodoxTech/Multilingualism" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${esc(lang === 'he' ? 'מקור הביטויים ורישיון השימוש' : 'Phrase source and licence')}</a></p></div></details>` : ''}
        ${phrases.length && !fallbackDictionary ? `<details class="dg-disclosure dg-dictionary"><summary>${icon('language')}<span><strong>${esc(w.dictionary)}</strong><small>${phrases.length} ${esc(w.phrases)}</small></span></summary><div class="dg-disclosure-body"><p class="dg-phonetic-note">${esc(w.phonetic)}</p><p class="dg-speech-status" role="status" aria-live="polite"></p><ul class="dg-phrases">${phrases.map((phrase, index) => phraseRowMarkup({index, source: lang === 'he' ? phrase.he : str(phrase.en) || phrase.he, spoken: phrase, native: phrase.native, pronunciation: phrase.pronunciationHe, languageTag: targetLanguage, id: phrase.id, isFallback: false})).join('')}</ul></div></details>` : ''}
        ${(local(guide.summary, lang) || facts || tips || sourcesMarkup) ? `<details class="dg-disclosure dg-about"><summary>${icon('globe')}<span><strong>${esc(w.more)}</strong></span></summary><div class="dg-disclosure-body">${local(guide.summary, lang) ? `<p class="dg-about-summary">${esc(local(guide.summary, lang))}</p>` : ''}${facts ? `<section class="dg-section dg-facts"><h3>${esc(w.facts)}</h3><ol>${facts}</ol></section>` : ''}${tips ? `<section class="dg-section dg-tips"><h3>${esc(w.tips)}</h3><ul class="dg-text-list">${tips}</ul></section>` : ''}${sourcesMarkup ? `<details class="dg-disclosure dg-sources dg-nested-sources"><summary><span><strong>${esc(w.sources)}</strong></span></summary><div class="dg-disclosure-body"><ul>${sourcesMarkup}</ul></div></details>` : ''}</div></details>` : ''}
`;
      host.querySelector('.dg-hero-photo')?.addEventListener('error', event => {
        event.target.hidden = true;
        host.querySelector('.dg-hero')?.classList.remove('dg-has-photo');
      }, {once: true});
    }

    // Population is optional live public data. Never invent a figure or date.
    // No customer details are sent; only the ISO country code is requested.
    let populationController = null;
    if (guide?.generic && /^[A-Z]{2}$/.test(str(guide.code)) && root.fetch) {
      const code = guide.code;
      populationController = typeof AbortController === 'function' ? new AbortController() : null;
      const url = 'https://api.worldbank.org/v2/country/' + encodeURIComponent(code) +
        '/indicator/SP.POP.TOTL?format=json&per_page=10';
      Promise.resolve().then(() => root.fetch(url, populationController ? {signal: populationController.signal} : {}))
        .then(response => response.ok ? response.json() : null)
        .then(payload => {
          if (destroyed || !Array.isArray(payload) || !Array.isArray(payload[1])) return;
          const point = payload[1].find(item => Number.isFinite(Number(item?.value))
            && Number(item.value) > 0 && /^\d{4}$/.test(str(item.date)));
          if (!point) return;
          const card = host.querySelector('[data-guide-card="population"]');
          if (!card) return;
          const number = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'he-IL').format(Number(point.value));
          const value = card.querySelector('.dg-card-value');
          if (value) value.textContent = number;
          let hint = card.querySelector('.dg-card-hint');
          if (!hint) {
            hint = doc.createElement('span');
            hint.className = 'dg-card-hint';
            card.appendChild(hint);
          }
          hint.textContent = (lang === 'he' ? 'לפי הבנק העולמי, ' : 'World Bank, ') + point.date;
        })
        .catch(() => { /* An unavailable API never blocks the travel guide. */ });
    }

    function updateClock() {
      if (destroyed || !guide) return;
      const value = clockSnapshot(timezone, lang);
      const time = host.querySelector('[data-dg-time]');
      if (!time) return;
      if (!value) { time.textContent = w.unavailable; return; }
      if (time.textContent !== value.time) time.textContent = value.time;
      time.dateTime = value.iso;
      const date = host.querySelector('[data-dg-date]'), difference = host.querySelector('[data-dg-difference]');
      if (date && date.textContent !== value.date) date.textContent = value.date;
      if (difference && difference.textContent !== value.difference) difference.textContent = value.difference;
    }

    function syncSpeech(state = {}) {
      if (destroyed) return;
      let supported = false;
      host.querySelectorAll('[data-dg-speak]').forEach(button => {
        const index = Number(button.dataset.dgSpeak), phrase = speechPhrases[index];
        const usable = Boolean(phrase && speech?.supports?.(phrase));
        supported ||= usable;
        button.hidden = !usable;
        const playing = Boolean(usable && speech?.busy && currentPhrase === index);
        button.setAttribute('aria-pressed', String(playing));
        button.setAttribute('aria-label', playing ? w.stop : w.speak(lang === 'he' ? phrase?.he || '' : phrase?.en || phrase?.he || ''));
      });
      const status = host.querySelector('.dg-speech-status');
      if (!status) return;
      const message = state.phase === 'error' ? w.speechError : speech?.busy ? state.phase === 'speaking' ? w.speaking : w.preparing : supported || !speechPhrases.some(Boolean) ? '' : w.unsupported;
      if (status.textContent !== message) status.textContent = message;
      status.hidden = !message;
    }

    const onClick = async event => {
      const button = event.target.closest('[data-dg-speak]');
      if (!button || !host.contains(button) || destroyed || !isActive || doc.hidden) return;
      const index = Number(button.dataset.dgSpeak), phrase = speechPhrases[index];
      if (!phrase || !speech?.supports?.(phrase)) return syncSpeech();
      if (currentPhrase === index && speech.busy) {
        currentPhrase = null;
        ++speechRun;
        speech.stop();
        syncSpeech();
        return;
      }
      const run = ++speechRun;
      currentPhrase = index;
      try {
        const result = await speech.speak(phrase);
        if (!destroyed && run === speechRun) {
          currentPhrase = null;
          syncSpeech(result?.ok ? {} : {phase: 'error'});
        }
      } catch (_) {
        if (!destroyed && run === speechRun) { currentPhrase = null; syncSpeech({phase: 'error'}); }
      }
    };
    const onDictionaryLanguageChange = event => {
      if (!event.target.matches?.('[data-dg-language]')) return;
      const target = event.target.value;
      if (!dictionaryLanguages.some(language => language.code === target)) return;
      ++speechRun;
      currentPhrase = null;
      speech?.destroy?.();
      speech = null;
      const phraseList = host.querySelector('[data-dg-phrase-list]');
      if (phraseList) phraseList.innerHTML = fallbackPhraseMarkup(target);
      const dialectNote = host.querySelector('[data-dg-arabic-note]');
      if (dialectNote) {
        const message = arabicDialectHint(target);
        dialectNote.textContent = message;
        dialectNote.hidden = !message;
      }
      const language = dictionaryLanguages.find(item => item.code === target);
      if (speechPhrases.some(Boolean) && speechEngine?.create) {
        speech = speechEngine.create({
          languageCode: target,
          locale: str(language?.locale),
          allowedVoiceLocales: dialectVoiceLocales(target),
          onChange: syncSpeech
        });
      }
      updateAudioControls(target);
      syncSpeech();
    };
    host.addEventListener('change', onDictionaryLanguageChange);
    host.addEventListener('click', onClick);

    function refreshActivity() {
      if (timer !== null) { root.clearInterval(timer); timer = null; }
      if (destroyed) return;
      if (isActive && !doc.hidden && guide) {
        updateClock();
        timer = root.setInterval(updateClock, 1000);
      } else {
        ++speechRun;
        currentPhrase = null;
        speech?.stop?.();
        syncSpeech();
      }
    }

    function updateAudioControls(selected) {
      if (!guide || !root.DestinationAudioControls?.mount) return;
      const language = dictionaryLanguages.find(item => item.code === selected);
      const options = {countryCode: guide.code, languageCode: selected,
        locale: str(language?.locale), allowedVoiceLocales: dialectVoiceLocales(selected),
        phrases: speechPhrases, uiLanguage: lang};
      if (audioControls) audioControls.update(options);
      else audioControls = root.DestinationAudioControls.mount(host, options);
    }

    if (guide && speechPhrases.some(Boolean) && speechEngine?.create) {
      const selected = fallbackDictionary ? fallbackLanguage : targetLanguage;
      const language = dictionaryLanguages.find(item => item.code === selected);
      if (selected) speech = speechEngine.create({
        languageCode: selected, locale: str(language?.locale),
        allowedVoiceLocales: dialectVoiceLocales(selected), onChange: syncSpeech
      });
    }
    updateAudioControls(fallbackDictionary ? fallbackLanguage : targetLanguage);
    syncSpeech();
    updateClock();
    doc.addEventListener('visibilitychange', refreshActivity);
    const controller = {
      setActive(value) {
        if (destroyed) return;
        isActive = Boolean(value);
        refreshActivity();
      },
      destroy() {
        if (destroyed) return;
        destroyed = true;
        populationController?.abort();
        ++speechRun;
        if (timer !== null) root.clearInterval(timer);
        timer = null;
        speech?.destroy?.();
        audioControls?.destroy?.();
        host.removeEventListener('change', onDictionaryLanguageChange);
        host.removeEventListener('click', onClick);
        doc.removeEventListener('visibilitychange', refreshActivity);
        if (mounts.get(host) === controller) mounts.delete(host);
      }
    };
    mounts.set(host, controller);
    controller.setActive(active);
    return controller;
  }

  return Object.freeze({mount, clockSnapshot, offsetMinutes, safeUrl});
});
