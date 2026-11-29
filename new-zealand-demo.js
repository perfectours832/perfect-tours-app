/* Preview-only, read-only New Zealand itinerary (same page as the Sweden demo). No fake reservations or customer data. */
(() => {
  'use strict';
  const dayDates = ['2026-12-14','2026-12-15','2026-12-16','2026-12-17'];
  // Approximate public centroids for the route map only; not for navigation.
  const places = {"arrival":[-45.0211,168.7392],"lakefront":[-45.0326,168.6596],"gardens":[-45.0368,168.662],"evening":[-45.0312,168.6626],"depart":[-45.4144,167.718],"mirror":[-44.996,168.007],"cruise":[-44.6414,167.8974],"back":[-45.0312,168.6626],"glenorchy":[-44.85,168.388],"lagoon":[-44.846,168.383],"arrowtown":[-44.942,168.834],"dinner":[-45.0312,168.6626],"skyline":[-45.028,168.653],"checkout":[-45.0312,168.6626],"flight":[-45.0211,168.7392]};
  // Freely licensed Wikimedia Commons photos (CC BY / CC BY-SA / CC0); author and
  // licence are on each file's source page, linked from the credits list below.
  const photos = {
    cover: "Calm Day at Little Paradise Wharf, New Zealand (25028945958).jpg",
    arrival: "Long final, Queenstown, New Zealand - Flickr - PhillipC.jpg",
    lakefront: "Lake Esplanade, Queenstown (482917) (9481925921).jpg",
    gardens: "Bridge in the Queenstown Gardens 4.jpg",
    evening: "Across the calm waters of Beach Bay towards Queenstown. - panoramio.jpg",
    depart: "Cabbage Trees and Lake Te Anau - 2013.04 - panoramio.jpg",
    mirror: "00 1360 New Zealand - Mirror Lakes.jpg",
    cruise: "00 1371 New Zealand - Milford Sound.jpg",
    back: "00 1358 New Zealand, Lake Gunn. - Fiordland National Park.jpg",
    glenorchy: "Glenorchy at the Head of Lake Wakatipu.jpg",
    lagoon: 'Glenorchy "The Red Shed" (52146327507).jpg',
    arrowtown: "Arrowtown - Arrowtown10184.jpg",
    dinner: "Cecil Peak. Lake Wakatipu NZ (10435899416).jpg",
    skyline: "Queenstown, New Zealand -gondola-16Jan2008.jpg",
    checkout: "Queenstown-Nueva Zelanda08.JPG",
    flight: "Queenstown Airport 2026-05-10.jpg"
  };
  const photoUrl = name => name
    ? 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(name.replaceAll(' ', '_')) + '?width=960'
    : '';
  const activity = (day, id, time, title, description, duration, location, photo = '', extra = '') => ({
    activity_id: 'nz-' + id,
    day_id: 'nz-day-' + day,
    day: 'יום ' + day,
    day_date: dayDates[day - 1],
    time,
    title,
    description: description + (extra ? '\n\n' + extra : ''),
    duration_minutes: duration,
    address: location || '',
    latitude: places[id]?.[0],
    longitude: places[id]?.[1],
    image_url: photo || photoUrl(photos[id]),
    map_url: location
      ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(location)
      : '',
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
    end_date: dayDates[dayDates.length - 1],
    destination_timezone: 'Pacific/Auckland',
    client_name: 'אורחים יקרים',
    partner_name: '',
    welcome_message: 'ארבעה ימים בלב האי הדרומי: אגם וואקטיפו, הפיורדים של מילפורד סאונד, גלנורקי ואַרוֹוטאון. המסלול להמחשה בלבד ואינו אישור הזמנות.',
    documents: [],
    itinerary: [
      activity(1,"arrival","11:00","נחיתה בקווינסטאון והתמקמות","העברה משדה התעופה לעיר והשארת מזוודות במלון. אחרי טיסה ארוכה כדאי לשמור את היום הראשון קליל.",90,"Queenstown Airport, New Zealand","","העברה מהשדה והלינה נקבעות בנפרד לאחר אישור ההזמנה."),
      activity(1,"lakefront","13:30","טיילת האגם ומרכז העיר","הליכה לאורך חוף אגם וואקטיפו וארוחת צהריים במרכז; יש להסדיר מזון כשר מראש לפי הצורך.",120,"Queenstown Waterfront, New Zealand"),
      activity(1,"gardens","16:00","הגנים הבוטניים של קווינסטאון","שביל מעגלי קצר על חצי האי שבקצה העיר, עם תצפיות אל האגם ואל רכס ה־Remarkables.",75,"Queenstown Gardens, New Zealand"),
      activity(1,"evening","18:30","ערב חופשי ולינה מוקדמת","ארוחת ערב לפי העדפה ולינה מוקדמת לקראת היציאה לפיורדלנד.",90,"Queenstown, New Zealand"),
      activity(2,"depart","07:00","נסיעה לפיורדלנד דרך טה אנאו","יציאה מוקדמת לנסיעה נופית דרך עיירת טה אנאו. משך הנסיעה תלוי בתנאי הדרך ובעצירות.",240,"Te Anau, New Zealand","","כביש מילפורד עלול להיסגר בשל מזג אוויר; יש לבדוק את מצב הדרך ביום הנסיעה."),
      activity(2,"mirror","11:00","עצירת צילום ב־Mirror Lakes","עצירה קצרה בשביל עץ לצד אגמים קטנים שבימים שקטים משקפים את ההרים.",20,"Mirror Lakes, Milford Road, New Zealand"),
      activity(2,"cruise","12:30","שייט במילפורד סאונד","שייט בפיורד בין צוקים תלולים ומפלים, עם תצפית אל מיטר פיק; אין הבטחה לתצפית בבעלי חיים.",120,"Milford Sound, New Zealand","","השייט טרם הוזמן; השעה להמחשה בלבד וכפופה ללוח הזמנים של המפעיל."),
      activity(2,"back","15:00","חזרה לקווינסטאון","נסיעה חזרה בדרך הנופית עם עצירה לפי הצורך. הגעה משוערת בשעות הערב.",270,"Queenstown, New Zealand"),
      activity(3,"glenorchy","09:00","הדרך לגלנורקי","נסיעה לאורך החוף הצפוני של האגם עם תצפיות אל ההרים והמים.",60,"Glenorchy, New Zealand"),
      activity(3,"lagoon","10:15","שביל לגונת גלנורקי","הליכה מישורית וקלה סביב הלגונה ובמרכז הכפר הקטן.",90,"Glenorchy Lagoon Walkway, New Zealand"),
      activity(3,"arrowtown","14:00","אַרוֹוטאון — עיירת הבהלה לזהב","סיור ברחוב הראשי ההיסטורי, ביקור ביישוב הכורים הסיניים המשוחזר וזמן לקפה.",150,"Arrowtown, New Zealand"),
      activity(3,"dinner","18:30","ערב חופשי בקווינסטאון","ארוחת ערב לפי בחירה והליכה קצרה לאורך האגם בשקיעה.",120,"Queenstown, New Zealand"),
      activity(4,"skyline","09:30","רכבל לתצפית Bob’s Peak","עלייה ברכבל לתצפית פנורמית מעל העיר והאגם, בכפוף לשעות הפעילות ולמזג האוויר.",90,"Skyline Queenstown, Bob's Peak, New Zealand","","כרטיסים לא נרכשו בהדגמה."),
      activity(4,"checkout","11:30","ארוחת בוקר מאוחרת ופינוי חדר","זמן לארוחה נינוחה, קניות אחרונות ואיסוף מזוודות.",90,"Queenstown, New Zealand"),
      activity(4,"flight","14:00","העברה לשדה התעופה","נסיעה לשדה לקראת טיסת ההמשך לפי כרטיסים שטרם הוזמנו.",45,"Queenstown Airport, New Zealand")
    ],
    cover_image_url: photoUrl(photos.cover)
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

  // Presentation only: show the region after " · " as a light subtitle under the
  // destination name on the home hero. The trip data itself is unchanged.
  const refineHeroTitle = () => {
    const h1 = document.querySelector('#client-home .hero h1');
    if (!h1 || h1.querySelector('.lx-sub')) return;
    const parts = h1.textContent.split(' · ');
    if (parts.length < 2) return;
    const sub = document.createElement('span');
    sub.className = 'lx-sub';
    sub.textContent = parts.slice(1).join(' · ');
    h1.textContent = parts[0];
    h1.append(sub);
  };

  // Touch navigation: a horizontal swipe moves to the next/previous day inside
  // the itinerary, and to the next/previous tab elsewhere (or past the first or
  // last day). Taps, vertical scrolling, form fields, maps and horizontally
  // scrollable strips keep their normal behaviour.
  const enableSwipe = () => {
    const page = document.getElementById('clientPage');
    if (!page || page.dataset.lxSwipe) return;
    page.dataset.lxSwipe = '1';
    const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const blocked = el => {
      for (let n = el; n && n !== page; n = n.parentElement) {
        if (n.matches?.('input,textarea,select,iframe,[contenteditable],.pt-day-map,.client-bottom-nav')) return true;
        if (n.scrollWidth > n.clientWidth + 2 && /(auto|scroll)/.test(getComputedStyle(n).overflowX)) return true;
      }
      return false;
    };
    const slide = (el, forward) => {
      if (!el || reduced() || typeof el.animate !== 'function') return;
      const rtl = document.documentElement.dir !== 'ltr';
      const from = (forward ? 1 : -1) * (rtl ? -1 : 1) * 36;
      el.animate([{opacity: .35, transform: `translateX(${from}px)`}, {opacity: 1, transform: 'none'}], {duration: 260, easing: 'cubic-bezier(.22,1,.36,1)'});
    };
    const tabs = () => [...page.querySelectorAll('[data-client-tab]')].filter(b => !b.closest('[hidden]'));
    const moveTab = forward => {
      const list = tabs();
      const i = list.findIndex(b => b.getAttribute('aria-current') === 'page');
      const next = list[i + (forward ? 1 : -1)];
      if (!next) return;
      next.click();
      slide(document.getElementById(next.getAttribute('aria-controls')), forward);
    };
    const moveDay = forward => {
      const buttons = [...page.querySelectorAll('#client-itinerary .pt-day-button')];
      const i = buttons.findIndex(b => b.getAttribute('aria-pressed') === 'true');
      const next = buttons[i + (forward ? 1 : -1)];
      if (!next) return false;
      next.click();
      next.scrollIntoView({block: 'nearest', inline: 'center', behavior: reduced() ? 'auto' : 'smooth'});
      const nav = next.closest('.pt-day-nav');
      if (nav && nav.getBoundingClientRect().top < 0) window.scrollTo({top: window.scrollY + nav.getBoundingClientRect().top - 8, behavior: 'auto'});
      slide(page.querySelector('#client-itinerary .pt-day-content'), forward);
      return true;
    };
    let start = null;
    page.addEventListener('touchstart', event => {
      start = event.touches.length === 1 && !blocked(event.target)
        ? {x: event.touches[0].clientX, y: event.touches[0].clientY, t: Date.now()} : null;
    }, {passive: true});
    page.addEventListener('touchend', event => {
      if (!start) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - start.x, dy = touch.clientY - start.y;
      const quick = Date.now() - start.t < 700;
      start = null;
      if (!quick || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      const rtl = document.documentElement.dir !== 'ltr';
      const forward = rtl ? dx > 0 : dx < 0;
      if (page.dataset.clientActive === 'itinerary' && moveDay(forward)) return;
      moveTab(forward);
    }, {passive: true});
    page.addEventListener('touchcancel', () => { start = null; }, {passive: true});
  };
  const start = () => {
    document.getElementById('swRouteButton')?.addEventListener('click', () => document.getElementById('client-tab-itinerary')?.click());
    document.getElementById('adminPage')?.classList.add('hidden');
    document.getElementById('clientPage')?.classList.remove('hidden');
    const panel = document.getElementById('client-itinerary');
    const notice = document.createElement('p');
    notice.className = 'sweden-demo-notice';
    notice.textContent = 'מסלול להמחשה בלבד · שעות משוערות · שייט, רכבל ולינה טרם הוזמנו';
    panel.querySelector('.client-panel-content')?.prepend(notice);
    window.ClientView.render(trip, settings, 'he', {
      preview: true,
      resetNavigation: true,
      feedback: localFeedback
    });
    refineHeroTitle();
    enableSwipe();
    document.querySelector('[data-client-tab="home"]')?.click();
    // The demo bypasses app.js bootstrap; dismiss its full-screen loading section
    // after the customer screen has successfully rendered.
    document.getElementById('loading')?.classList.add('hidden');
    const credits = document.createElement('details');
    credits.className = 'sweden-demo-notice';
    credits.innerHTML = '<summary>מקורות התמונות והתמונות להמחשה</summary>';
    for (const name of new Set(Object.values(photos))) {
      const link = document.createElement('a');
      link.href = 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(name.replaceAll(' ', '_'));
      link.textContent = name + ' — יוצר ורישיון בדף המקור';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const row = document.createElement('div');
      row.append(link);
      credits.append(row);
    }
    panel.querySelector('.client-panel-content')?.append(credits);
    document.getElementById('langBtn')?.addEventListener('click', () => {
      const lang = document.documentElement.lang === 'he' ? 'en' : 'he';
      window.ClientView.render(trip, settings, lang, {preview:true,feedback:localFeedback});
      refineHeroTitle();
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();
})();
