/* Preview-only, read-only New Zealand demo itinerary (Queenstown & Fiordland).
 * Synthetic data: no customer, reservation, payment or Supabase access. */
(() => {
  'use strict';
  // Illustrative proposal, not a booking. Times must be checked against
  // operators, weather, road conditions (Milford Road) and daylight.
  const dayDates = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'];
  const dayTitles = [
    'יום 1 — קווינסטאון',
    'יום 2 — מילפורד סאונד',
    'יום 3 — גלנורקי ואַרוֹוטאון',
    'יום 4 — תצפית ופרידה'
  ];
  const activity = (day, id, time, title, description, duration, location, extra = '') => ({
    activity_id: 'nz-demo-' + id,
    day_id: 'nz-demo-day-' + day,
    day: dayTitles[day - 1],
    day_date: dayDates[day - 1],
    time,
    title,
    description: description + (extra ? '\n\n' + extra : ''),
    duration_minutes: duration,
    address: location || '',
    image_url: '',
    map_url: location
      ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(location)
      : '',
    document_url: '',
    ticket_purchased: false,
    entry_time: '',
    reservation_status: ''
  });

  const trip = {
    id: 'new-zealand-demo-proposal',
    public_id: 'new-zealand-preview-proposal',
    status: 'active',
    language: 'he',
    destination: 'ניו זילנד · קווינסטאון ופיורדלנד',
    start_date: dayDates[0],
    end_date: dayDates[3],
    destination_timezone: 'Pacific/Auckland',
    client_name: 'אורחים יקרים',
    partner_name: '',
    hotel_name: '',
    welcome_message: 'ארבעה ימים בלב האי הדרומי: אגם וואקטיפו, הפיורדים של מילפורד סאונד, הרי גלנורקי והעיירה ההיסטורית אַרוֹוטאון. המסלול נבנה בקצב נינוח עם זמן לנוף ולמנוחה. השעות הן הצעה לתכנון בלבד ולא אישור להזמנות.',
    documents: [],
    itinerary: [
      activity(1, 'arrival', '11:00', 'נחיתה בקווינסטאון והתמקמות', 'הגעה לשדה התעופה של קווינסטאון, נסיעה קצרה לעיר והשארת מזוודות במלון. אחרי טיסה ארוכה כדאי לשמור את היום הראשון קליל.', 90, 'Queenstown Airport, New Zealand', 'העברה מהשדה והלינה נקבעות בנפרד לאחר אישור ההזמנה.'),
      activity(1, 'lakefront', '13:30', 'טיילת האגם ומרכז העיר', 'הליכה נינוחה לאורך חוף אגם וואקטיפו, ארוחת צהריים במרכז וזמן לקפה מול ההרים. למטיילים שומרי כשרות מומלץ להיערך עם מזון מתאים מראש.', 120, 'Queenstown Waterfront, New Zealand'),
      activity(1, 'gardens', '16:00', 'הגנים הבוטניים של קווינסטאון', 'שביל מעגלי קצר על חצי האי שבקצה העיר, עם תצפיות אל האגם ורכס ה־Remarkables.', 75, 'Queenstown Gardens, New Zealand'),
      activity(1, 'evening', '18:30', 'ערב חופשי ולינה מוקדמת', 'ארוחת ערב לפי העדפה ולינה מוקדמת — מחר יוצאים מוקדם לכיוון פיורדלנד.', 90, 'Queenstown, New Zealand'),

      activity(2, 'depart', '07:00', 'נסיעה לפיורדלנד דרך טה אנאו', 'יציאה מוקדמת לנסיעה נופית לאורך האגם ודרך עיירת טה אנאו. משך הנסיעה בפועל תלוי בתנאי הדרך ובעצירות.', 240, 'Te Anau, New Zealand', 'כביש מילפורד עלול להיסגר בשל מזג אוויר או סכנת מפולות; יש לבדוק את מצב הדרך ביום הנסיעה.'),
      activity(2, 'mirror', '11:00', 'עצירת צילום ב־Mirror Lakes', 'עצירה קצרה בשביל עץ מישורי לצד אגמים קטנים שבימים שקטים משקפים את ההרים.', 20, 'Mirror Lakes, Milford Road, New Zealand'),
      activity(2, 'cruise', '12:30', 'שייט במילפורד סאונד', 'שייט בפיורד בין צוקים תלולים ומפלים, עם תצפית אל פסגת מיטר פיק ואפשרות לראות כלבי ים ודולפינים.', 120, 'Milford Sound, New Zealand', 'השייט טרם הוזמן; השעה המוצגת להמחשה בלבד וכפופה ללוח הזמנים של המפעיל.'),
      activity(2, 'return', '15:00', 'חזרה לקווינסטאון', 'נסיעה חזרה בדרך הנופית, עם עצירה לפי הצורך בטה אנאו. הגעה משוערת בשעות הערב.', 270, 'Queenstown, New Zealand', 'חלופה אפשרית לבדיקה: טיסה נופית חזרה, בכפוף למזג האוויר.'),

      activity(3, 'glenorchy', '09:00', 'הדרך לגלנורקי', 'נסיעה של כ־45 דקות לאורך החוף הצפוני של האגם, עם תצפיות לאורך הדרך אל ההרים והמים.', 60, 'Glenorchy, New Zealand'),
      activity(3, 'walk', '10:15', 'שביל לגונת גלנורקי', 'הליכה מישורית וקלה סביב הלגונה ובמרכז הכפר הקטן, עם נוף אל הרי ה־Humboldt. מתאים לכל המשפחה.', 90, 'Glenorchy Lagoon Walkway, New Zealand'),
      activity(3, 'arrowtown', '14:00', 'אַרוֹוטאון — עיירת הבהלה לזהב', 'סיור ברחוב הראשי ההיסטורי, ביקור ביישוב הכורים הסיניים המשוחזר וזמן לקפה ולגלריות.', 150, 'Arrowtown, New Zealand'),
      activity(3, 'dinner', '18:30', 'ערב חופשי בקווינסטאון', 'חזרה לעיר וארוחת ערב לפי בחירה. אפשר לסיים בהליכה קצרה לאורך האגם בשקיעה.', 120, 'Queenstown, New Zealand'),

      activity(4, 'skyline', '09:30', 'רכבל לתצפית Bob’s Peak', 'עלייה ברכבל אל תצפית פנורמית מעל העיר והאגם. כדאי לבדוק שעות פעילות ומזג אוויר לפני היציאה.', 90, 'Skyline Queenstown, Bob\'s Peak, New Zealand', 'כרטיסים לא נרכשו בהדגמה.'),
      activity(4, 'checkout', '11:30', 'ארוחת בוקר מאוחרת ופינוי חדר', 'זמן לארוחה נינוחה, קניות אחרונות ואיסוף מזוודות מהמלון.', 90, 'Queenstown, New Zealand'),
      activity(4, 'flight', '14:00', 'העברה לשדה התעופה', 'נסיעה לשדה התעופה לקראת טיסת ההמשך. מומלץ להשאיר מרווח ביטחון ולא לתכנן טיסה צמודה.', 45, 'Queenstown Airport, New Zealand', 'שעת הטיסה בפועל תיקבע לפי ההזמנה.')
    ]
  };

  const settings = {
    business_name: 'Perfect Tours',
    contact_phone: '',
    whatsapp_phone: '',
    logo_data: '',
    email: '',
    website: ''
  };

  // Everything stays on this page: no Supabase client, feedback service,
  // booking service or payment provider is initialised.
  const localFeedback = {
    mountActivity(host) {
      const section = document.createElement('div');
      section.className = 'nz-demo-feedback';
      section.innerHTML = `<details class="cf-details"><summary>בקשת שינוי</summary>
        <div class="cf-disclosure-body"><label>מה תרצו לשנות?
        <textarea data-demo-request rows="3" placeholder="למשל: נעדיף להתחיל מאוחר יותר"></textarea></label>
        <button type="button" class="cf-button" data-demo-send>הדגמת שליחת בקשה</button>
        <p class="nz-demo-result" aria-live="polite"></p></div></details>`;
      section.addEventListener('click', event => {
        const button = event.target.closest('[data-demo-send]');
        if (!button) return;
        const parent = button.closest('details');
        const value = parent.querySelector('[data-demo-request]').value.trim();
        parent.querySelector('.nz-demo-result').textContent = value
          ? 'הפעולה הודגמה על המסך בלבד — לא נשלח מידע לסוכן.'
          : 'מלאו את השדה לפני הדגמת הפעולה.';
      });
      host.append(section);
    },
    mountDay() {},
    mountTrip() {}
  };

  let lang = 'he';
  const render = (reset = false) => window.ClientView.render(trip, settings, lang, {
    preview: true,
    resetNavigation: reset,
    feedback: localFeedback
  });

  const start = () => {
    document.getElementById('loading')?.classList.add('hidden');
    document.getElementById('adminPage')?.classList.add('hidden');
    document.getElementById('clientPage')?.classList.remove('hidden');
    const notice = document.createElement('p');
    notice.className = 'nz-demo-notice';
    notice.textContent = 'חופשת הדגמה · נתונים סינתטיים · שעות משוערות · שייט, רכבל ולינה טרם הוזמנו';
    document.querySelector('#client-itinerary .client-panel-content')?.prepend(notice);
    render(true);
    document.querySelector('[data-client-tab="itinerary"]')?.click();
    document.getElementById('langBtn')?.addEventListener('click', () => {
      lang = lang === 'he' ? 'en' : 'he';
      render();
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true});
  else start();
})();
