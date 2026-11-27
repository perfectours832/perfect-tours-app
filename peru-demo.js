/* Preview-only, read-only Peruvian itinerary. No fake reservations or customer data. */
(() => {
  'use strict';
  const pics = {
    cusco: 'https://commons.wikimedia.org/wiki/Special:FilePath/San_Bl%C3%A1s_-_Cusco.jpg?width=1200',
    plaza: 'https://www.hotelsolyluna.com/blog/wp-content/uploads/2023/05/Cusco-plaza-National-Geographic.jpg',
    ollanta: 'https://commons.wikimedia.org/wiki/Special:FilePath/Ollantaytambo_Peru_ruins.jpg?width=1200',
    village: 'https://commons.wikimedia.org/wiki/Special:FilePath/View_of_Ollantaytambo_town_and_ruins.jpg?width=1200',
    machu: 'https://images.unsplash.com/photo-1587595431973-160d0d94add1?auto=format&fit=crop&w=1400&q=80'
  };
  // This is a sample proposal, not a reservation. Times are illustrative and require
  // checking tickets, rail schedules, weather, fitness, and local guide availability.
  const dayDates = ['2026-12-06', '2026-12-07', '2026-12-08'];
  // Published geographic reference coordinates (approximate town/site centroids);
  // map visualization only. Official route and entry coordinates need agent validation.
  const places = {
    arrival: [-13.516711, -71.978822],
    plaza: [-13.516711, -71.978822],
    lunch: [-13.516711, -71.978822],
    sanblas: [-13.5150, -71.9728],
    evening: [-13.516711, -71.978822],
    depart: [-13.42417, -71.85778],
    pisac: [-13.4195, -71.8509],
    urubamba: [-13.3052, -72.1246],
    ollanta: [-13.2585231, -72.264074],
    train: [-13.2585231, -72.264074],
    aguas: [-13.15472, -72.52528],
    bus: [-13.15472, -72.52528],
    site: [-13.16286435, -72.545249],
    down: [-13.15472, -72.52528],
    returnrail: [-13.15472, -72.52528],
    returncusco: [-13.516711, -71.978822]
  };
  const activity = (day, id, time, title, description, duration, location, photo = '', extra = '') => ({
    activity_id: 'peru-' + id,
    day_id: 'peru-day-' + day,
    day: 'יום ' + day,
    day_date: dayDates[day - 1],
    time,
    title,
    description: description + (extra ? '\n\n' + extra : ''),
    duration_minutes: duration,
    address: location || '',
    latitude: places[id]?.[0],
    longitude: places[id]?.[1],
    image_url: photo,
    map_url: location
      ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(location)
      : '',
    ticket_purchased: false,
    entry_time: '',
    reservation_status: ''
  });
  const trip = {
    id: 'peru-demo-proposal',
    public_id: 'peru-preview-proposal',
    status: 'active',
    language: 'he',
    destination: 'פרו · קוסקו, העמק הקדוש ומאצ׳ו פיצ׳ו',
    start_date: dayDates[0],
    end_date: dayDates[2],
    destination_timezone: 'America/Lima',
    client_name: 'אורחים יקרים',
    partner_name: '',
    welcome_message: 'שלושה ימים של תרבות האינקה, נופי האנדים ואחד האתרים המרהיבים בעולם. המסלול נבנה בקצב נעים עם זמן להתאקלמות בגובה, ומסתיים בביקור במאצ׳ו פיצ׳ו. שעות הפעילויות הן הצעה לתכנון ולא אישור להזמנות.',
    documents: [],
    itinerary: [
      activity(1, 'arrival', '09:30', 'הגעה לקוסקו והתארגנות', 'הגעה למרכז קוסקו, השארת מזוודות במלון ומנוחה קלה. קוסקו שוכנת בגובה רב; מומלץ לשתות מים ולהימנע ממאמץ כבר בתחילת הטיול.', 90, 'Centro Histórico, Cusco, Peru', "https://commons.wikimedia.org/wiki/Special:FilePath/Panorama_of_Cusco%2C_Peru.jpg?width=960", 'העברה מהשדה והלינה נקבעות בנפרד לאחר אישור ההזמנה.'),
      activity(1, 'plaza', '11:30', 'פלאסה דה ארמס והמרכז העתיק', 'הליכה נינוחה בכיכר המרכזית, תצפית אל חזית הקתדרלה והסמטאות ההיסטוריות. זמן לצילום, קפה והיכרות ראשונה עם העיר.', 75, 'Plaza de Armas, Cusco, Peru', pics.plaza),
      activity(1, 'lunch', '13:00', 'הפסקת צהריים ומנוחה', 'זמן לארוחה לפי העדפות אישיות ולמנוחה. למטיילים שומרי כשרות יש להיערך עם מזון מתאים מראש ולא להסתמך על זמינות מסעדה מסוימת.', 90, 'Centro Histórico, Cusco, Peru', "https://commons.wikimedia.org/wiki/Special:FilePath/Quinoa_soup.jpg?width=960"),
      activity(1, 'sanblas', '15:00', 'סמטאות סן בלאס', 'סיור קל ונעים בין בתי האבן, גלריות האמנים והרחובות הציוריים של שכונת סן בלאס. להתקדם בקצב רגוע בשל העליות והגובה.', 90, 'Plazoleta de San Blas, Cusco, Peru', pics.cusco),
      activity(1, 'evening', '17:30', 'ערב חופשי בקוסקו', 'חזרה לאזור המלון, זמן לקניות קלות או בית קפה ולינה מוקדמת לקראת יום העמק הקדוש.', 90, 'Plaza de Armas, Cusco, Peru', "https://commons.wikimedia.org/wiki/Special:FilePath/Mirador_urbano_al_ocaso.jpg?width=960"),
      activity(2, 'depart', '07:30', 'יציאה לעמק הקדוש', 'אחרי ארוחת הבוקר יוצאים בנסיעה נופית מקוסקו לכיוון פיסאק. משך הנסיעה מושפע מתנועה, מזג אוויר ועצירות צילום.', 105, 'Pisac, Sacred Valley, Peru', "https://commons.wikimedia.org/wiki/Special:FilePath/Sacred_Valley_Panorama.jpg?width=960"),
      activity(2, 'pisac', '09:30', 'תצפיות וטרסות פיסאק', 'ביקור במתחם הארכאולוגי של פיסאק ובטרסות החקלאיות המרשימות, בכפוף לכרטיס כניסה וליכולת הליכה. אפשר לקצר ולהסתפק בתצפיות.', 105, 'Parque Arqueológico de Pisac, Peru', "https://commons.wikimedia.org/wiki/Special:FilePath/Pisac_Terrassen_-_Terraces_of_Pisac.jpg?width=960", 'הכניסה למתחם תלויה בהסדרי כרטוס מקומיים; אין כרטיס שנרכש בהדגמה.'),
      activity(2, 'urubamba', '12:30', 'הפסקת צהריים באורובמבה', 'נסיעה לאורך העמק, הפסקה מסודרת לארוחה ולהתרעננות. מומלץ לשמור מקום לגמישות בגלל זמן הנסיעה.', 75, 'Urubamba, Cusco, Peru', "https://commons.wikimedia.org/wiki/Special:FilePath/Lomo_saltado%2C_a_Peruvian_dish.jpg?width=960"),
      activity(2, 'ollanta', '14:15', 'מבצר אולנטייטמבו', 'ביקור בשרידי המצודה ומקדשי האינקה שמעל העיירה, או סיור במרכז האבן ההיסטורי למי שמעדיף פחות מדרגות.', 90, 'Ollantaytambo Archaeological Park, Peru', pics.ollanta),
      activity(2, 'train', '17:15', 'רכבת אל מאצ׳ו פיצ׳ו פואבלו', 'מעבר לתחנת אולנטייטמבו ועלייה לרכבת לכיוון אגואס קליינטס. זמן היציאה כאן להמחשה בלבד — יש להתאים את כל היום לשעת הרכבת שניתן להזמין.', 135, 'Ollantaytambo Train Station, Peru', "https://commons.wikimedia.org/wiki/Special:FilePath/Train_going_to_Aguas_Calientes_(Machu_Picchu_City)_at_Inca_Trail%2C_Peru.jpg?width=960", 'כרטיסי רכבת, מקומות ישיבה ויציאה בפועל טרם הוזמנו.'),
      activity(2, 'aguas', '20:00', 'התמקמות באגואס קליינטס', 'הגעה לעיירה שלמרגלות מאצ׳ו פיצ׳ו, הליכה קצרה למלון, ארוחת ערב ומנוחה לקראת העלייה לאתר למחרת.', 60, 'Aguas Calientes, Peru', "https://commons.wikimedia.org/wiki/Special:FilePath/Aguas_Calientes_(Peru).jpg?width=960"),
      activity(3, 'bus', '06:30', 'עלייה למאצ׳ו פיצ׳ו', 'התארגנות מוקדמת ועלייה באוטובוס מהעיירה אל שערי האתר. יש לקחת בחשבון תורים וזמן הגעה מוקדם ביחס לחלון הכניסה המוזמן.', 90, 'Machu Picchu Bus Station, Aguas Calientes, Peru', "https://commons.wikimedia.org/wiki/Special:FilePath/Buses_on_the_switchback_climb_to_Machu_Picchu.jpg?width=960"),
      activity(3, 'site', '08:00', 'סיור מודרך במאצ׳ו פיצ׳ו', 'הליכה באתר מורשת האינקה עם מדריך מקצועי, תצפיות פנורמיות והסברים על המבנים, החקלאות וההיסטוריה. המסלול והכניסה כפופים לכרטיס לפי מעגל, שעה ותאריך.', 165, 'Santuario Histórico de Machu Picchu, Peru', pics.machu, 'שעת 08:00 היא שעת יעד בלבד. כרטיס כניסה לא נרכש; חובה לאשר מסלול ושעה בפורטל הרשמי.'),
      activity(3, 'down', '11:30', 'ירידה לעיירה והפסקת צהריים', 'ירידה באוטובוס בחזרה לאגואס קליינטס, זמן להפסקה, איסוף חפצים וארוחת צהריים לפני הרכבת.', 120, 'Machu Picchu Pueblo, Peru', "https://commons.wikimedia.org/wiki/Special:FilePath/Causa_Rellena.jpg?width=960"),
      activity(3, 'returnrail', '14:30', 'רכבת חזרה לאולנטייטמבו', 'יציאה ברכבת חזרה דרך עמק אורובמבה. יש להזמין מושבים ולתאם את חלון הרכבת עם שעת הסיור בפועל; זמני הרכבת משתנים.', 135, 'Aguas Calientes Train Station, Peru', "https://commons.wikimedia.org/wiki/Special:FilePath/Tren_a_Aguas_Calientes%2C_Machu_Picchu.jpg?width=960"),
      activity(3, 'returncusco', '18:00', 'העברה לקוסקו וסיום המסלול', 'נסיעה ברכב מאולנטייטמבו לקוסקו, הגעה משוערת בשעות הערב. מומלץ לא לתכנן טיסה צמודה בלי מרווח ביטחון משמעותי.', 150, 'Centro Histórico, Cusco, Peru', "https://commons.wikimedia.org/wiki/Special:FilePath/The_Sacred_Valley%2C_Peru-2_(8445855270).jpg?width=960")
    ],
    cover_image_url: pics.machu
  };
  const settings = {
    business_name: 'Perfect Tours',
    contact_phone: '',
    whatsapp_phone: '',
    logo_data: '',
    email: '',
    website: ''
  };

  // All interactions remain local to this demo page. No Supabase, customer
  // account, booking service, payment gateway or external AI API is initialized.
  const localFeedback = {
    mountActivity(host) {
      const section = document.createElement('div');
      section.className = 'peru-demo-feedback';
      section.innerHTML = `<details class="cf-details"><summary>דיווח ודירוג</summary>
        <div class="cf-disclosure-body"><label>דירוג החוויה
        <select data-demo-rating aria-label="דירוג החוויה">
          <option value="">בחרו דירוג</option><option value="5">★★★★★</option>
          <option value="4">★★★★</option><option value="3">★★★</option>
          <option value="2">★★</option><option value="1">★</option>
        </select></label><label>הערה<textarea data-demo-note rows="2" placeholder="איך הייתה החוויה?"></textarea></label>
        <button type="button" class="cf-button" data-demo-save>שמירת משוב בדוגמה</button><p class="peru-demo-result" aria-live="polite"></p></div></details>
        <details class="cf-details"><summary>בקשת שינוי</summary>
        <div class="cf-disclosure-body"><label>מה תרצו לשנות?
        <textarea data-demo-request rows="3" placeholder="למשל: נעדיף להתחיל מאוחר יותר"></textarea></label>
        <button type="button" class="cf-button" data-demo-send>הדגמת שליחת בקשה</button><p class="peru-demo-result" aria-live="polite"></p></div></details>`;
      section.addEventListener('click', event => {
        const button = event.target.closest('[data-demo-save],[data-demo-send]');
        if (!button) return;
        const parent = button.closest('details');
        const value = button.hasAttribute('data-demo-send')
          ? parent.querySelector('[data-demo-request]').value.trim()
          : parent.querySelector('[data-demo-rating]').value;
        parent.querySelector('.peru-demo-result').textContent = value
          ? 'הפעולה הודגמה על המסך בלבד — לא נשלח מידע לסוכן.'
          : 'מלאו את השדה לפני הדגמת הפעולה.';
      });
      host.append(section);
    },
    mountDay() {},
    mountTrip() {}
  };

  const start = () => {
    document.getElementById('adminPage')?.classList.add('hidden');
    document.getElementById('clientPage')?.classList.remove('hidden');
    const panel = document.getElementById('client-itinerary');
    const notice = document.createElement('p');
    notice.className = 'peru-demo-notice';
    notice.textContent = 'מסלול להמחשה בלבד · שעות משוערות · כרטיסים, רכבות ולינה טרם הוזמנו';
    panel.querySelector('.client-panel-content')?.prepend(notice);
    window.ClientView.render(trip, settings, 'he', {
      preview: true,
      resetNavigation: true,
      feedback: localFeedback
    });
    document.querySelector('[data-client-tab="itinerary"]')?.click();
    // The demo bypasses app.js bootstrap; dismiss its full-screen loading section
    // after the customer screen has successfully rendered.
    document.getElementById('loading')?.classList.add('hidden');
    const credits = document.createElement('details');
    credits.className = 'peru-demo-notice';
    credits.innerHTML = '<summary>מקורות התמונות והתמונות להמחשה</summary>';
    const sources = {"arrival":"Panorama of Cusco, Peru.jpg","lunch":"Quinoa soup.jpg","evening":"Mirador urbano al ocaso.jpg","depart":"Sacred Valley Panorama.jpg","pisac":"Pisac Terrassen - Terraces of Pisac.jpg","urubamba":"Lomo saltado, a Peruvian dish.jpg","train":"Train going to Aguas Calientes (Machu Picchu City) at Inca Trail, Peru.jpg","aguas":"Aguas Calientes (Peru).jpg","bus":"Buses on the switchback climb to Machu Picchu.jpg","down":"Causa Rellena.jpg","returnrail":"Tren a Aguas Calientes, Machu Picchu.jpg","returncusco":"The Sacred Valley, Peru-2 (8445855270).jpg"};
    for (const [id, name] of Object.entries(sources)) {
      const a = document.createElement('a');
      a.href = 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(name.replaceAll(' ', '_'));
      a.textContent = name + ' — יוצר ורישיון בדף המקור';
      a.target = '_blank'; a.rel = 'noopener noreferrer';
      const row = document.createElement('div'); row.append(a); credits.append(row);
    }
    panel.querySelector('.client-panel-content')?.append(credits);
    document.getElementById('langBtn')?.addEventListener('click', () => {
      const lang = document.documentElement.lang === 'he' ? 'en' : 'he';
      window.ClientView.render(trip, settings, lang, {preview:true,feedback:localFeedback});
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();
})();
