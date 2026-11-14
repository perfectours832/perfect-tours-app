/* Shared, editorial destination content. No trip data, credentials or live rates. */
(function (root, factory) {
  'use strict';
  const data = factory();
  if (typeof module === 'object' && module.exports) module.exports = data;
  if (root) root.DestinationGuideData = data;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const checkedAt = '2026-11-08';
  const data = {
    version: 1,
    guides: [{
      code: 'GE',
      names: {he: 'גיאורגיה', en: 'Georgia'},
      nativeName: 'საქართველო',
      flag: '🇬🇪',
      aliases: ['גאורגיה', 'גיאורגיה', 'Georgia', 'Sakartvelo', 'საქართველო'],
      // The US state must never accidentally receive the country guide.
      excludedAliases: ['USA', 'US', 'United States', 'United States of America', 'Atlanta', 'ארצות הברית', 'ארה״ב', 'ארהב', 'אטלנטה'],
      summary: {
        he: 'פסגות הקווקז, ערים עתיקות ומסורת של אירוח חם — גיאורגיה משלבת טבע ותרבות בקצב משלה.',
        en: 'Caucasus peaks, historic towns and a warm tradition of hospitality shape Georgia’s character.'
      },
      image: {
        url: 'assets/destinations/georgia.jpg',
        alt: {he: 'כנסיית גרגטי והר קזבק בגיאורגיה', en: 'Gergeti Trinity Church and Mount Kazbek, Georgia'},
        credit: 'Braveheart / Wikimedia Commons',
        sourceUrl: 'https://commons.wikimedia.org/wiki/File:Gergeti_Trinity_Church_and_Mt._Kazbeg_03.jpg',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/'
      },
      // Geostat publishes this table in thousands, to one decimal place.
      population: {value: 3941100, asOf: '2026-01-01', sourceId: 'geostat-population'},
      capital: {
        names: {he: 'טביליסי', en: 'Tbilisi'},
        mapQuery: 'Tbilisi, Georgia',
        sourceId: 'georgia-tbilisi'
      },
      languages: [{
        code: 'ka', locale: 'ka-GE',
        names: {he: 'גאורגית', en: 'Georgian'},
        nativeName: 'ქართული',
        sourceId: 'georgia-language'
      }],
      currency: {
        code: 'GEL', symbol: '₾',
        names: {he: 'לארי גאורגי', en: 'Georgian lari'},
        sourceId: 'nbg-lari'
      },
      timezone: 'Asia/Tbilisi',
      cities: [
        {code: 'tbilisi', names: {he: 'טביליסי', en: 'Tbilisi'}, aliases: ['תביליסי', 'თბილისი'], timezone: 'Asia/Tbilisi', weatherQuery: 'Tbilisi Georgia weather'},
        {code: 'batumi', names: {he: 'בטומי', en: 'Batumi'}, aliases: ['באטומי', 'ბათუმი'], timezone: 'Asia/Tbilisi', weatherQuery: 'Batumi Georgia weather'},
        {code: 'kutaisi', names: {he: 'כותאיסי', en: 'Kutaisi'}, aliases: ['קוטאיסי', 'ქუთაისი'], timezone: 'Asia/Tbilisi', weatherQuery: 'Kutaisi Georgia weather'},
        {code: 'stepantsminda', names: {he: 'סטפנצמינדה', en: 'Stepantsminda'}, aliases: ['קזבגי', 'קזבק', 'Kazbegi', 'ყაზბეგი', 'სტეფანწმინდა'], timezone: 'Asia/Tbilisi', weatherQuery: 'Stepantsminda Georgia weather'}
      ],
      facts: [
        {text: {
          he: 'מסורת הכנת היין בכדי חרס גדולים, קווברי, מוכרת כמורשת תרבותית בלתי מוחשית של אונסק״ו.',
          en: 'Traditional qvevri winemaking, using large earthenware vessels, is recognised by UNESCO as intangible cultural heritage.'
        }, sourceId: 'unesco-georgia'},
        {text: {
          he: 'לגאורגית שלוש מערכות כתב חיות: אסומתברולי, נוסחורי ומחדרולי. התרבות הקשורה בהן מוכרת בידי אונסק״ו.',
          en: 'The living culture of Georgia’s three writing systems — Asomtavruli, Nuskhuri and Mkhedruli — is recognised by UNESCO.'
        }, sourceId: 'unesco-georgia'},
        {text: {
          he: 'השירה הפוליפונית הגאורגית, שבה משתלבים כמה קולות, נכללת ברשימת המורשת התרבותית של אונסק״ו.',
          en: 'Georgian polyphonic singing, which intertwines several vocal parts, appears on UNESCO’s intangible cultural heritage list.'
        }, sourceId: 'unesco-georgia'}
      ],
      tips: [
        {text: {
          he: 'לפני המרת כסף בדקו את השער, העמלות והסכום שתקבלו בפועל. שערי המרה מסחריים עשויים להשתנות.',
          en: 'Before exchanging money, check the rate, fees and final amount you will receive. Commercial exchange rates can change.'
        }, sourceId: 'georgia-currency'},
        {text: {
          he: 'שמרו את כתובת המלון גם בגאורגית, כדי להציג אותה לנהג או לבקש הכוונה.',
          en: 'Keep your hotel address in Georgian as well, so you can show it to a driver or ask for directions.'
        }, sourceId: 'georgia-language'},
        {text: {
          he: 'תכננו את הנסיעה לפי מסלולים ועדכונים של המפעיל המקומי, ובדקו שוב את הפרטים לפני היציאה.',
          en: 'Plan journeys using the local operator’s routes and updates, and check the details again before setting out.'
        }, sourceId: 'ttc'}
      ],
      transport: [
        {text: {
          he: 'בטביליסי פועלים מטרו ואוטובוסים עירוניים. מידע על הקווים והנסיעות נמצא באתר חברת התחבורה העירונית TTC.',
          en: 'Tbilisi has a metro and municipal buses. The city transport operator, TTC, provides route and journey information.'
        }, url: 'https://ttc.com.ge/en', sourceId: 'ttc'}
      ],
      customs: [
        {text: {
          he: 'בביקור בכנסיות ובמנזרים כבדו את הנחיות הלבוש במקום ובקשו רשות לפני צילום בפנים.',
          en: 'At churches and monasteries, follow local dress guidance and ask permission before taking photographs inside.'
        }, sourceId: 'georgia-etiquette'},
        {text: {
          he: 'ברכת ״גמרג׳ובה״ מתאימה בכל שעה ביום; כמה מילים בגאורגית הן דרך נעימה לפתוח שיחה.',
          en: '“Gamarjoba” can be used throughout the day; a few Georgian words are a friendly way to start a conversation.'
        }, sourceId: 'georgia-useful-phrases'}
      ],
      emergency: [{
        label: {he: 'משטרה, אמבולנס וכבאות', en: 'Police, ambulance and fire'},
        number: '112', sourceId: 'georgia-112'
      }],
      embassy: [{
        name: {he: 'שגרירות ישראל בטביליסי', en: 'Embassy of Israel in Tbilisi'},
        text: {he: 'פרטי קשר ושירות קונסולרי באתר הרשמי של השגרירות.', en: 'Official embassy contact and consular information.'},
        url: 'https://embassies.gov.il/georgia/en/contacts',
        phone: '+995322556500',
        address: '154 Davit Aghmashenebeli Ave, Tbilisi, Georgia',
        sourceId: 'israel-embassy'
      }],
      chabad: [{
        name: {he: 'בית חב״ד טביליסי', en: 'Chabad House Tbilisi'},
        text: {he: 'מידע על שירותים למטיילים ותיאום ביקור באתר בית חב״ד.', en: 'Visitor services and arrangements through Chabad House’s own website.'},
        url: 'https://chabadtbilisi.ge/en/chabad-house/',
        phone: '+995322429770',
        whatsappUrl: 'https://wa.me/995551009655',
        address: '7 Bambis Rigi Street, Tbilisi, Georgia',
        sourceId: 'chabad-tbilisi'
      }],
      kosher: [{
        name: {he: 'המטבח החלבי בבית חב״ד', en: 'Dairy kitchen at Chabad House'},
        text: {he: 'בדקו תפריט, זמינות ופרטים עדכניים ישירות מול המפעיל.', en: 'Check the current menu, availability and details directly with the operator.'},
        url: 'https://chabadtbilisi.ge/en/food/762/',
        address: '7 Bambis Rigi Street, Tbilisi, Georgia',
        sourceId: 'chabad-kosher'
      }],
      pronunciationNote: {
        he: 'התעתיק העברי הוא קירוב להגייה: בּ מציינת B, ו־ע׳ היא קירוב לצליל הגרוני של האות הגאורגית ღ, לא ג רגילה. ההשמעה זמינה רק כשמותקן במכשיר קול גאורגי מתאים.',
        en: 'The Hebrew pronunciation is approximate. Playback requires a suitable Georgian voice installed on the device.'
      },
      phrases: [
        {id: 'hello', he: 'שלום', en: 'Hello', native: 'გამარჯობა', pronunciationHe: 'גַמַרְג׳וֹבַּה', pronunciationEn: 'gamarjoba', audioUrl: null, sourceId: 'georgian-phrases'},
        {id: 'good-morning', he: 'בוקר טוב', en: 'Good morning', native: 'დილა მშვიდობისა', pronunciationHe: 'דִילַה מְשְוִידוֹבִּיסַה', pronunciationEn: 'dila mshvidobisa', audioUrl: null, sourceId: 'georgian-phrases'},
        {id: 'good-evening', he: 'ערב טוב', en: 'Good evening', native: 'საღამო მშვიდობისა', pronunciationHe: 'סַע׳ַמוֹ מְשְוִידוֹבִּיסַה', pronunciationEn: 'saghamo mshvidobisa', audioUrl: null, sourceId: 'georgian-phrases'},
        {id: 'good-night', he: 'לילה טוב', en: 'Good night', native: 'ღამე მშვიდობისა', pronunciationHe: 'ע׳ַמֶה מְשְוִידוֹבִּיסַה', pronunciationEn: 'ghame mshvidobisa', audioUrl: null, sourceId: 'georgian-phrases'},
        {id: 'thank-you', he: 'תודה', en: 'Thank you', native: 'მადლობა', pronunciationHe: 'מַדְלוֹבַּה', pronunciationEn: 'madloba', audioUrl: null, sourceId: 'georgian-phrases'},
        {id: 'thank-you-very-much', he: 'תודה רבה', en: 'Thank you very much', native: 'დიდი მადლობა', pronunciationHe: 'דִידִי מַדְלוֹבַּה', pronunciationEn: 'didi madloba', audioUrl: null, sourceId: 'georgian-phrases'},
        {id: 'please', he: 'בבקשה', en: 'Please', native: 'თუ შეიძლება', pronunciationHe: 'תוּ שֵידְזְלֶבַּה', pronunciationEn: 'tu sheidzleba', audioUrl: null, sourceId: 'georgian-phrasebook'},
        {id: 'excuse-me', he: 'סליחה', en: 'Excuse me / Sorry', native: 'უკაცრავად', pronunciationHe: 'אוּקַצְרַבַד', pronunciationEn: 'ukatsravad', audioUrl: null, sourceId: 'georgian-phrases'},
        {id: 'goodbye', he: 'להתראות', en: 'Goodbye', native: 'ნახვამდის', pronunciationHe: 'נַחְוַמְדִיס', pronunciationEn: 'nakhvamdis', audioUrl: null, sourceId: 'georgian-phrases'},
        {id: 'yes', he: 'כן', en: 'Yes', native: 'დიახ', pronunciationHe: 'דִיאַח', pronunciationEn: 'diakh', audioUrl: null, sourceId: 'georgian-phrases'},
        {id: 'no', he: 'לא', en: 'No', native: 'არა', pronunciationHe: 'אַרַה', pronunciationEn: 'ara', audioUrl: null, sourceId: 'georgian-phrases'},
        {id: 'how-much', he: 'כמה זה עולה?', en: 'How much is this?', native: 'რა ღირს?', pronunciationHe: 'רַה ע׳ִירְס', pronunciationEn: 'ra ghirs?', audioUrl: null, sourceId: 'georgian-phrases'},
        {id: 'toilet', he: 'איפה השירותים?', en: 'Where is the toilet?', native: 'სად არის ტუალეტი?', pronunciationHe: 'סַד אַרִיס טוּאַלֶטִי', pronunciationEn: 'sad aris tualeti?', audioUrl: null, sourceId: 'georgian-phrases'}
      ],
      sources: [
        {id: 'geostat-population', title: 'Geostat — Population as of 1 January', url: 'https://www.geostat.ge/en/modules/categories/41/population', checkedAt},
        {id: 'georgia-tbilisi', title: 'Georgia Travel — Tbilisi', url: 'https://georgia.travel/cities-towns/tbilisi', checkedAt},
        {id: 'georgia-language', title: 'Georgia Travel — Communication in Georgia', url: 'https://georgia.travel/coming-to-georgia/communication-in-georgia', checkedAt},
        {id: 'nbg-lari', title: 'National Bank of Georgia — Georgian lari', url: 'https://nbg.gov.ge/en/georgian-money/georgian-lari', checkedAt},
        {id: 'georgia-currency', title: 'Georgia Travel — Currency', url: 'https://georgia.travel/coming-to-georgia/currency', checkedAt},
        {id: 'unesco-georgia', title: 'UNESCO — Georgia: elements on the lists', url: 'https://ich.unesco.org/en/state/georgia-GE?cp=GE&info=elements-on-the-lists&topic=en-state', checkedAt},
        {id: 'ttc', title: 'Tbilisi Transport Company — About us and official travel information', url: 'https://ttc.com.ge/en/about-us', checkedAt},
        {id: 'georgia-etiquette', title: 'Georgia Travel — Travel tips for exploring Tbilisi', url: 'https://georgia.travel/travel-tips-for-exploring-tbilisi', checkedAt},
        {id: 'georgia-useful-phrases', title: 'Georgia Travel — Useful phrases', url: 'https://georgia.travel/coming-to-georgia/useful-phrases', checkedAt},
        {id: 'georgia-112', title: 'Ministry of Internal Affairs of Georgia — 112', url: 'https://mia.police.ge/en/lepl/lepl112', checkedAt},
        {id: 'israel-embassy', title: 'Embassy of Israel in Georgia — Contacts', url: 'https://embassies.gov.il/georgia/en/contacts', checkedAt},
        {id: 'chabad-tbilisi', title: 'Chabad Tbilisi — Chabad House', url: 'https://chabadtbilisi.ge/en/chabad-house/', checkedAt},
        {id: 'chabad-kosher', title: 'Chabad Tbilisi — Dairy kitchen at Chabad House', url: 'https://chabadtbilisi.ge/en/food/762/', checkedAt},
        {id: 'georgian-phrases', title: 'Omniglot — Useful Georgian phrases', url: 'https://www.omniglot.com/language/phrases/georgian.php', checkedAt},
        {id: 'georgian-phrasebook', title: 'Wikivoyage contributors — Georgian phrasebook', url: 'https://en.wikivoyage.org/wiki/Georgian_phrasebook', checkedAt}
      ]
    }]
  };

  function freeze(value) {
    if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
    Object.values(value).forEach(freeze);
    return Object.freeze(value);
  }
  return freeze(data);
});
