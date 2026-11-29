/* Preview-only, read-only Swedish itinerary. No fake reservations or customer data. */
(() => {
  'use strict';
  const dayDates = ['2027-01-10','2027-01-11','2027-01-12','2027-01-13','2027-01-14'];
  const places = {"arrival":[59.33,18.058],"old":[59.325,18.071],"meal":[59.325,18.07],"palace":[59.326,18.072],"vasa":[59.328,18.091],"fika":[59.329,18.096],"water":[59.333,18.083],"flight":[59.651,17.918],"kiruna":[67.855,20.225],"dinner":[67.855,20.225],"ice":[67.851,20.596],"dogs":[67.85,20.6],"aurora":[67.855,20.225],"snow":[67.855,20.225],"return":[67.822,20.336]};
  const activity = (day, id, time, title, description, duration, location, photo = '', extra = '') => ({
    activity_id: 'sweden-' + id,
    day_id: 'sweden-day-' + day,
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
    id: 'sweden-demo-proposal',
    public_id: 'sweden-preview-proposal',
    status: 'active',
    language: 'he',
    destination: 'שוודיה · סטוקהולם ולפלנד',
    start_date: dayDates[0],
    end_date: dayDates[dayDates.length - 1],
    destination_timezone: 'Europe/Stockholm',
    client_name: 'אורחים יקרים',
    partner_name: '',
    welcome_message: 'חמישה ימים של עיר אירופאית, נופי חורף וחוויות ארקטיות. המסלול להמחשה בלבד ואינו אישור הזמנות.',
    documents: [],
    itinerary: [
      activity(1,"arrival","10:00","הגעה לסטוקהולם","העברה משדה התעופה למרכז העיר והתארגנות במלון.",90,"Stockholm Central Station, Sweden","https://commons.wikimedia.org/wiki/Special:FilePath/Stockholm_Central_Railway_station.jpg?width=960"),
      activity(1,"old","13:00","סיור בגמלה סטן","הליכה בין סמטאות העיר העתיקה והכיכרות הצבעוניות.",120,"Stortorget, Stockholm, Sweden","https://commons.wikimedia.org/wiki/Special:FilePath/Stortorget-Stockholm.jpg?width=960"),
      activity(1,"meal","16:00","ארוחה בסגנון שוודי","הפסקה לארוחה; תמונת המנה להמחשה בלבד, ללא התחייבות לכשרות.",60,"Gamla Stan, Stockholm, Sweden","https://commons.wikimedia.org/wiki/Special:FilePath/Swedish_meatballs_in_Gamla_stan%2C_Stockholm.jpg?width=960"),
      activity(2,"palace","09:30","ארמון המלוכה","ביקור בחצר הארמון ובחדרים הפתוחים לקהל בכפוף לשעות הפעילות.",90,"Royal Palace, Stockholm, Sweden","https://commons.wikimedia.org/wiki/Special:FilePath/Royalpalace_Stockholm.jpg?width=960"),
      activity(2,"vasa","12:00","מוזיאון ואסה","היכרות עם ספינת המלחמה ההיסטורית שהשתמרה במוזיאון.",120,"Vasa Museum, Stockholm, Sweden","https://commons.wikimedia.org/wiki/Special:FilePath/Vasa_ship.jpg?width=960"),
      activity(2,"fika","15:00","הפסקת פיקה שוודית","זמן לקפה ומאפה קינמון מקומי, בכפוף להתאמה תזונתית.",45,"Djurgården, Stockholm, Sweden","https://commons.wikimedia.org/wiki/Special:FilePath/Kanelbullar_in_Skansen_(Stockholm).jpg?width=960"),
      activity(2,"water","16:30","תצפית על המים","טיול לאורך קו המים; שייט רק אם פועל במועד הנסיעה.",60,"Strandvägen, Stockholm, Sweden","https://commons.wikimedia.org/wiki/Special:FilePath/Strandv%C3%A4gen.jpg?width=960"),
      activity(3,"flight","09:00","טיסת פנים לקירונה","שעת הטיסה להמחשה בלבד; יש לתאם טיסה והעברה בפועל.",180,"Stockholm Arlanda Airport, Sweden","https://commons.wikimedia.org/wiki/Special:FilePath/Stockholm-Arlanda_airport.jpg?width=960"),
      activity(3,"kiruna","14:00","היכרות עם קירונה","טיול קצר בעיר הארקטית והתארגנות לקור.",90,"Kiruna, Sweden","https://commons.wikimedia.org/wiki/Special:FilePath/Kiruna_in_Winter.jpg?width=960"),
      activity(3,"dinner","17:00","ארוחת ערב ומנוחה","הפסקה לארוחה חמה; יש להסדיר מזון כשר מראש לפי הצורך.",75,"Kiruna, Sweden","https://commons.wikimedia.org/wiki/Special:FilePath/%C3%84rtsoppa.jpg?width=960"),
      activity(4,"ice","09:00","ביקור במלון הקרח","סיור במתחם הקרח ביוקסיירווי, בכפוף לפתיחה עונתית.",120,"ICEHOTEL, Jukkasjärvi, Sweden","https://commons.wikimedia.org/wiki/Special:FilePath/Icehotel_entrance.jpg?width=960"),
      activity(4,"dogs","13:00","מזחלות כלבים","חוויה מודרכת בשלג בכפוף למזג האוויר, הזמנה וזמינות.",120,"Jukkasjärvi, Sweden","https://commons.wikimedia.org/wiki/Special:FilePath/KirunaDogsled.jpg?width=960"),
      activity(4,"aurora","20:00","חיפוש הזוהר הצפוני","יציאה מודרכת לתצפית בשמיים חשוכים; אין הבטחה להופעת הזוהר.",180,"Kiruna, Sweden","https://commons.wikimedia.org/wiki/Special:FilePath/Aurora_1_in_Kiruna.JPG?width=960"),
      activity(5,"snow","09:00","הליכה בנוף מושלג","טיול קצר בשבילים בטוחים בהתאם לתנאי מזג האוויר.",90,"Kiruna, Sweden","https://commons.wikimedia.org/wiki/Special:FilePath/Winter_in_Kiruna%2C_Sweden%2C_2023.jpg?width=960"),
      activity(5,"return","13:00","חזרה לשדה התעופה","העברה לשדה וטיסת המשך לפי כרטיסים שטרם הוזמנו.",120,"Kiruna Airport, Sweden","https://commons.wikimedia.org/wiki/Special:FilePath/Kiruna_Airport_in_Winter.jpg?width=960")
    ],
    cover_image_url: "https://images.pexels.com/photos/6386649/pexels-photo-6386649.jpeg?auto=compress&cs=tinysrgb&w=1600"
  };
  const settings = {
    business_name: 'Perfect Tours',
    contact_phone: '',
    whatsapp_phone: '',
    logo_data: '',
    email: '',
    website: 'https://perfecttours.co.il'
  };

  // All interactions remain local to this demo page. No Supabase, customer
  // account, booking service, payment gateway or external AI API is initialized.
  function mountSummaryFeedback(host, title) {
    if (!host || host.querySelector('[data-sweden-summary]')) return;
    const section = document.createElement('details');
    section.dataset.swedenSummary = '';
    section.className = 'cf-details';
    section.innerHTML = '<summary></summary><div class="cf-disclosure-body"><label>דירוג<select aria-label="דירוג"><option value="">בחרו דירוג</option><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></label><label>הערה<textarea rows="2"></textarea></label><button type="button" class="cf-button">שמירת משוב בדוגמה</button><p aria-live="polite"></p></div>';
    section.querySelector('summary').textContent = title;
    section.querySelector('button').addEventListener('click', () => {
      section.querySelector('p').textContent = section.querySelector('select').value ? 'המשוב הודגם בלבד — לא נשלח לסוכן.' : 'בחרו דירוג.';
    });
    host.append(section);
  }
  const localFeedback = {
    mountActivity(host) {
      const section = document.createElement('div');
      section.className = 'sweden-demo-feedback';
      section.innerHTML = `<details class="cf-details"><summary>דיווח ודירוג</summary>
        <div class="cf-disclosure-body"><label>דירוג החוויה
        <select data-demo-rating aria-label="דירוג החוויה">
          <option value="">בחרו דירוג</option><option value="5">★★★★★</option>
          <option value="4">★★★★</option><option value="3">★★★</option>
          <option value="2">★★</option><option value="1">★</option>
        </select></label><label>הערה<textarea data-demo-note rows="2" placeholder="איך הייתה החוויה?"></textarea></label>
        <button type="button" class="cf-button" data-demo-save>שמירת משוב בדוגמה</button><p class="sweden-demo-result" aria-live="polite"></p></div></details>
        <details class="cf-details"><summary>בקשת שינוי</summary>
        <div class="cf-disclosure-body"><label>מה תרצו לשנות?
        <textarea data-demo-request rows="3" placeholder="למשל: נעדיף להתחיל מאוחר יותר"></textarea></label>
        <button type="button" class="cf-button" data-demo-send>הדגמת שליחת בקשה</button><p class="sweden-demo-result" aria-live="polite"></p></div></details>`;
      section.addEventListener('click', event => {
        const button = event.target.closest('[data-demo-save],[data-demo-send]');
        if (!button) return;
        const parent = button.closest('details');
        const value = button.hasAttribute('data-demo-send')
          ? parent.querySelector('[data-demo-request]').value.trim()
          : parent.querySelector('[data-demo-rating]').value;
        parent.querySelector('.sweden-demo-result').textContent = value
          ? 'הפעולה הודגמה על המסך בלבד — לא נשלח מידע לסוכן.'
          : 'מלאו את השדה לפני הדגמת הפעולה.';
      });
      host.append(section);
    },
    mountDay(host) { mountSummaryFeedback(host, 'דירוג היום'); },
    mountTrip(host) { mountSummaryFeedback(host, 'דירוג החופשה והסוכן'); }
  };

  const start = () => {
    document.getElementById('swRouteButton')?.addEventListener('click', () => document.getElementById('client-tab-itinerary')?.click());
    document.getElementById('adminPage')?.classList.add('hidden');
    document.getElementById('clientPage')?.classList.remove('hidden');
    const panel = document.getElementById('client-itinerary');
    const notice = document.createElement('p');
    notice.className = 'sweden-demo-notice';
    notice.textContent = 'מסלול להמחשה בלבד · שעות משוערות · כרטיסים, רכבות ולינה טרם הוזמנו';
    panel.querySelector('.client-panel-content')?.prepend(notice);
    window.ClientView.render(trip, settings, 'he', {
      preview: true,
      resetNavigation: true,
      feedback: localFeedback
    });
    document.querySelector('[data-client-tab="home"]')?.click();
    // The demo bypasses app.js bootstrap; dismiss its full-screen loading section
    // after the customer screen has successfully rendered.
    document.getElementById('loading')?.classList.add('hidden');
    const credits = document.createElement('details');
    credits.className = 'sweden-demo-notice';
    credits.innerHTML = '<summary>מקורות התמונות והתמונות להמחשה</summary>';
    const sources = {"arrival":"Stockholm Central Railway station.jpg","old":"Stortorget-Stockholm.jpg","meal":"Swedish meatballs in Gamla stan, Stockholm.jpg","palace":"Royalpalace Stockholm.jpg","vasa":"Vasa ship.jpg","fika":"Kanelbullar_in_Skansen_(Stockholm).jpg","water":"Strandvägen.jpg","flight":"Stockholm-Arlanda airport.jpg","kiruna":"Kiruna in Winter.jpg","dinner":"Ärtsoppa.jpg","ice":"Icehotel entrance.jpg","dogs":"KirunaDogsled.jpg","aurora":"Aurora 1 in Kiruna.JPG","snow":"Winter in Kiruna, Sweden, 2023.jpg","return":"Kiruna Airport in Winter.jpg"};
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
