/* Synthetic, read-only New Zealand demo trip shared by the demo pages.
 * Not a booking: times, drive durations and coordinates are approximate and
 * must be checked against operators, road status and daylight. */
(() => {
  'use strict';
  const dayDates = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'];
  const days = [
    {title: 'יום 1 — קווינסטאון', short: 'קווינסטאון', theme: 'נחיתה רכה מול האגם'},
    {title: 'יום 2 — מילפורד סאונד', short: 'מילפורד סאונד', theme: 'הפיורד והדרך אליו'},
    {title: 'יום 3 — גלנורקי ואַרוֹוטאון', short: 'גלנורקי ואַרוֹוטאון', theme: 'הרים, לגונה ועיירת זהב'},
    {title: 'יום 4 — תצפית ופרידה', short: 'תצפית ופרידה', theme: 'מבט אחרון מלמעלה'}
  ];
  // Approximate public centroids, for a schematic route sketch only.
  const places = {
    airport: [-45.0211, 168.7392], waterfront: [-45.0326, 168.6596], gardens: [-45.0368, 168.6620],
    queenstown: [-45.0312, 168.6626], teanau: [-45.4144, 167.7180], mirror: [-44.9960, 168.0070],
    milford: [-44.6414, 167.8974], glenorchy: [-44.8500, 168.3880], lagoon: [-44.8460, 168.3830],
    arrowtown: [-44.9420, 168.8340], skyline: [-45.0280, 168.6530]
  };
  const activity = (day, id, time, title, description, duration, location, opts = {}) => ({
    activity_id: 'nz-demo-' + id,
    day_id: 'nz-demo-day-' + day,
    day: days[day - 1].title,
    day_date: dayDates[day - 1],
    time,
    title,
    description: description + (opts.note ? '\n\n' + opts.note : ''),
    duration_minutes: duration,
    address: location || '',
    image_url: '',
    map_url: location ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(location) : '',
    document_url: '',
    ticket_purchased: false,
    entry_time: '',
    reservation_status: opts.booking ? 'not_booked' : '',
    // Presentation-only hints for the journal demo; ignored by ClientView.
    demo_scene: opts.scene || 'lake',
    demo_place: opts.place || '',
    demo_note: opts.note || '',
    demo_travel: opts.travel || null
  });

  const itinerary = [
    activity(1, 'arrival', '11:00', 'נחיתה בקווינסטאון והתמקמות', 'הגעה לשדה התעופה של קווינסטאון, נסיעה קצרה לעיר והשארת מזוודות במלון. אחרי טיסה ארוכה כדאי לשמור את היום הראשון קליל.', 90, 'Queenstown Airport, New Zealand', {scene: 'air', place: 'airport', booking: true, note: 'העברה מהשדה והלינה נקבעות בנפרד לאחר אישור ההזמנה.'}),
    activity(1, 'lakefront', '13:30', 'טיילת האגם ומרכז העיר', 'הליכה נינוחה לאורך חוף אגם וואקטיפו, ארוחת צהריים במרכז וזמן לקפה מול ההרים. למטיילים שומרי כשרות מומלץ להיערך עם מזון מתאים מראש.', 120, 'Queenstown Waterfront, New Zealand', {scene: 'lake', place: 'waterfront', travel: {mode: 'car', minutes: 15, label: 'נסיעה קצרה לעיר'}}),
    activity(1, 'gardens', '16:00', 'הגנים הבוטניים של קווינסטאון', 'שביל מעגלי קצר על חצי האי שבקצה העיר, עם תצפיות אל האגם ורכס ה־Remarkables.', 75, 'Queenstown Gardens, New Zealand', {scene: 'forest', place: 'gardens', travel: {mode: 'walk', minutes: 10, label: 'הליכה לאורך החוף'}}),
    activity(1, 'evening', '18:30', 'ערב חופשי ולינה מוקדמת', 'ארוחת ערב לפי העדפה ולינה מוקדמת. מחר יוצאים מוקדם לכיוון פיורדלנד.', 90, 'Queenstown, New Zealand', {scene: 'dusk', place: 'queenstown'}),

    activity(2, 'depart', '07:00', 'נסיעה לפיורדלנד דרך טה אנאו', 'יציאה מוקדמת לנסיעה נופית לאורך האגם ודרך עיירת טה אנאו. משך הנסיעה בפועל תלוי בתנאי הדרך ובעצירות.', 240, 'Te Anau, New Zealand', {scene: 'road', place: 'teanau', note: 'כביש מילפורד עלול להיסגר בשל מזג אוויר או סכנת מפולות; יש לבדוק את מצב הדרך ביום הנסיעה.'}),
    activity(2, 'mirror', '11:00', 'עצירת צילום ב־Mirror Lakes', 'עצירה קצרה בשביל עץ מישורי לצד אגמים קטנים שבימים שקטים משקפים את ההרים.', 20, 'Mirror Lakes, Milford Road, New Zealand', {scene: 'mirror', place: 'mirror', travel: {mode: 'car', minutes: 35, label: 'כביש מילפורד, משוער'}}),
    activity(2, 'cruise', '12:30', 'שייט במילפורד סאונד', 'שייט בפיורד בין צוקים תלולים ומפלים, עם תצפית אל פסגת מיטר פיק ואפשרות לראות כלבי ים ודולפינים.', 120, 'Milford Sound, New Zealand', {scene: 'fiord', place: 'milford', booking: true, travel: {mode: 'car', minutes: 75, label: 'דרך מנהרת הומר, משוער'}, note: 'השייט טרם הוזמן; השעה המוצגת להמחשה בלבד וכפופה ללוח הזמנים של המפעיל.'}),
    activity(2, 'return', '15:00', 'חזרה לקווינסטאון', 'נסיעה חזרה בדרך הנופית, עם עצירה לפי הצורך בטה אנאו. הגעה משוערת בשעות הערב.', 270, 'Queenstown, New Zealand', {scene: 'road', place: 'queenstown', note: 'חלופה אפשרית לבדיקה: טיסה נופית חזרה, בכפוף למזג האוויר.'}),

    activity(3, 'glenorchy', '09:00', 'הדרך לגלנורקי', 'נסיעה לאורך החוף הצפוני של האגם, עם תצפיות לאורך הדרך אל ההרים והמים.', 60, 'Glenorchy, New Zealand', {scene: 'lake', place: 'glenorchy', travel: {mode: 'car', minutes: 45, label: 'כביש החוף של האגם'}}),
    activity(3, 'walk', '10:15', 'שביל לגונת גלנורקי', 'הליכה מישורית וקלה סביב הלגונה ובמרכז הכפר הקטן, עם נוף אל ההרים. מתאים לכל המשפחה.', 90, 'Glenorchy Lagoon Walkway, New Zealand', {scene: 'mirror', place: 'lagoon'}),
    activity(3, 'arrowtown', '14:00', 'אַרוֹוטאון — עיירת הבהלה לזהב', 'סיור ברחוב הראשי ההיסטורי, ביקור ביישוב הכורים הסיניים המשוחזר וזמן לקפה ולגלריות.', 150, 'Arrowtown, New Zealand', {scene: 'town', place: 'arrowtown', travel: {mode: 'car', minutes: 60, label: 'משוער, דרך קווינסטאון'}}),
    activity(3, 'dinner', '18:30', 'ערב חופשי בקווינסטאון', 'חזרה לעיר וארוחת ערב לפי בחירה. אפשר לסיים בהליכה קצרה לאורך האגם בשקיעה.', 120, 'Queenstown, New Zealand', {scene: 'dusk', place: 'queenstown', travel: {mode: 'car', minutes: 25, label: 'חזרה לעיר'}}),

    activity(4, 'skyline', '09:30', 'רכבל לתצפית Bob’s Peak', 'עלייה ברכבל אל תצפית פנורמית מעל העיר והאגם. כדאי לבדוק שעות פעילות ומזג אוויר לפני היציאה.', 90, 'Skyline Queenstown, Bob\'s Peak, New Zealand', {scene: 'gondola', place: 'skyline', booking: true, note: 'כרטיסים לא נרכשו בהדגמה.'}),
    activity(4, 'checkout', '11:30', 'ארוחת בוקר מאוחרת ופינוי חדר', 'זמן לארוחה נינוחה, קניות אחרונות ואיסוף מזוודות מהמלון.', 90, 'Queenstown, New Zealand', {scene: 'town', place: 'queenstown'}),
    activity(4, 'flight', '14:00', 'העברה לשדה התעופה', 'נסיעה לשדה התעופה לקראת טיסת ההמשך. מומלץ להשאיר מרווח ביטחון ולא לתכנן טיסה צמודה.', 45, 'Queenstown Airport, New Zealand', {scene: 'air', place: 'airport', booking: true, travel: {mode: 'car', minutes: 20, label: 'משוער'}, note: 'שעת הטיסה בפועל תיקבע לפי ההזמנה.'})
  ];

  window.NZ_DEMO = Object.freeze({
    days,
    dayDates,
    places,
    trip: {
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
      itinerary
    },
    settings: {business_name: 'Perfect Tours', contact_phone: '', whatsapp_phone: '', logo_data: '', email: '', website: ''}
  });
})();
