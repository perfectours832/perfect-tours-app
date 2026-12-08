/* Preview-only, read-only New Zealand itinerary (same page as the Sweden demo). No fake reservations or customer data. */
(() => {
  'use strict';
  const dayDates = ["2027-01-10","2027-01-11","2027-01-12","2027-01-13","2027-01-14","2027-01-15","2027-01-16","2027-01-17"];
  // Approximate public centroids for the route map only; not for navigation.
  const places = {};
  // Freely licensed Wikimedia Commons photos (CC BY / CC BY-SA / CC0); author and
  // licence are on each file's source page, linked from the credits list below.
  const photos = {cover:"Maya Bay, Ko Phi Phi Leh, Thailand.jpg"};
  const photoUrl = name => name
    ? 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(name.replaceAll(' ', '_')) + '?width=960'
    : '';
  const activity = (day, id, time, title, description, duration, location, photo = '', extra = '') => ({
    activity_id: 'th-' + id,
    day_id: 'th-day-' + day,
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
    id: 'thailand-demo-proposal',
    public_id: 'thailand-preview-proposal',
    status: 'active',
    language: 'he',
    destination: 'תאילנד',
    start_date: dayDates[0],
    end_date: dayDates[dayDates.length - 1],
    destination_timezone: 'Asia/Bangkok',
    client_name: 'אורחים יקרים',
    partner_name: '',
    welcome_message: 'שמונה ימים בתאילנד — בנגקוק, צ׳יאנג מאי ופוקט. מסלול להמחשה בלבד.',
    documents: [],
    itinerary: [activity(1,"d1-0","09:00","נחיתה בבנגקוק","פעילות מוצעת להמחשה בלבד. יש לתאם מראש לפי הצורך.",120,"Bangkok Suvarnabhumi Airport"),
activity(1,"d1-1","15:00","טיול ערב על הנהר","פעילות מוצעת להמחשה בלבד. יש לתאם מראש לפי הצורך.",120,"Chao Phraya Bangkok"),
activity(2,"d2-0","09:00","ארמון המלך ומקדש ואט פו","פעילות מוצעת להמחשה בלבד. יש לתאם מראש לפי הצורך.",120,"Grand Palace Bangkok"),
activity(2,"d2-1","15:00","מקדש ואט ארון","פעילות מוצעת להמחשה בלבד. יש לתאם מראש לפי הצורך.",120,"Wat Arun Bangkok"),
activity(3,"d3-0","09:00","טיסה לצ׳יאנג מאי ושוק הלילה","פעילות מוצעת להמחשה בלבד. יש לתאם מראש לפי הצורך.",120,"Chiang Mai Night Bazaar"),
activity(3,"d3-1","15:00","העיר העתיקה","פעילות מוצעת להמחשה בלבד. יש לתאם מראש לפי הצורך.",120,"Chiang Mai Old City"),
activity(4,"d4-0","09:00","מקדש דוי סוטפ","פעילות מוצעת להמחשה בלבד. יש לתאם מראש לפי הצורך.",120,"Wat Phra That Doi Suthep"),
activity(4,"d4-1","15:00","סיור בטבע","פעילות מוצעת להמחשה בלבד. יש לתאם מראש לפי הצורך.",120,"Doi Inthanon National Park"),
activity(5,"d5-0","09:00","טיסה לפוקט והתמקמות","פעילות מוצעת להמחשה בלבד. יש לתאם מראש לפי הצורך.",120,"Phuket Thailand"),
activity(5,"d5-1","15:00","שקיעה בחוף","פעילות מוצעת להמחשה בלבד. יש לתאם מראש לפי הצורך.",120,"Patong Beach Phuket"),
activity(6,"d6-0","09:00","שייט באיי פי פי","פעילות מוצעת להמחשה בלבד. יש לתאם מראש לפי הצורך.",120,"Phi Phi Islands Thailand"),
activity(6,"d6-1","15:00","זמן חופשי בחוף","פעילות מוצעת להמחשה בלבד. יש לתאם מראש לפי הצורך.",120,"Maya Bay Thailand"),
activity(7,"d7-0","09:00","חוף קאטה ותצפית","פעילות מוצעת להמחשה בלבד. יש לתאם מראש לפי הצורך.",120,"Kata Beach Phuket"),
activity(7,"d7-1","15:00","שוק מקומי","פעילות מוצעת להמחשה בלבד. יש לתאם מראש לפי הצורך.",120,"Phuket Old Town"),
activity(8,"d8-0","09:00","חזרה הביתה","פעילות מוצעת להמחשה בלבד. יש לתאם מראש לפי הצורך.",120,"Phuket International Airport"),
activity(8,"d8-1","15:00","העברה לשדה","פעילות מוצעת להמחשה בלבד. יש לתאם מראש לפי הצורך.",120,"Phuket International Airport")],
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

  // Touch navigation: the content follows the finger horizontally. Releasing
  // past a threshold (or with a quick flick) slides it out and the next or
  // previous day (inside the itinerary) or tab slides in; otherwise it springs
  // back. Vertical scrolling, taps, form fields, maps and horizontally
  // scrollable strips keep their normal behaviour. Only transforms animate.
  const enableSwipe = () => {
    const page = document.getElementById('clientPage');
    if (!page || page.dataset.lxSwipe) return;
    page.dataset.lxSwipe = '1';
    const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isRtl = () => document.documentElement.dir !== 'ltr';
    const blocked = el => {
      for (let n = el; n && n !== page; n = n.parentElement) {
        if (n.matches?.('input,textarea,select,iframe,[contenteditable],.pt-day-map,.client-bottom-nav')) return true;
        if (n.scrollWidth > n.clientWidth + 2 && /(auto|scroll)/.test(getComputedStyle(n).overflowX)) return true;
      }
      return false;
    };
    const activePanel = () => page.querySelector('[data-client-panel]:not([hidden])');
    const neighbourTab = forward => {
      const list = [...page.querySelectorAll('[data-client-tab]')];
      const i = list.findIndex(b => b.getAttribute('aria-current') === 'page');
      return list[i + (forward ? 1 : -1)] || null;
    };
    const neighbourDay = forward => {
      if (page.dataset.clientActive !== 'itinerary') return null;
      const buttons = [...page.querySelectorAll('#client-itinerary .pt-day-button')];
      const i = buttons.findIndex(b => b.getAttribute('aria-pressed') === 'true');
      return buttons[i + (forward ? 1 : -1)] || null;
    };
    // What a swipe in this direction would move, and what it would open.
    const plan = forward => {
      const day = neighbourDay(forward);
      if (day) return {el: page.querySelector('#client-itinerary .pt-day-content'), day};
      return {el: activePanel(), tab: neighbourTab(forward)};
    };
    const setX = (el, x) => { el.style.transform = x ? `translate3d(${x}px,0,0)` : ''; };
    const glide = (el, from, to, ms, easing) => {
      if (typeof el.animate !== 'function') { setX(el, to); return Promise.resolve(); }
      const run = el.animate([{transform: `translate3d(${from}px,0,0)`}, {transform: `translate3d(${to}px,0,0)`}], {duration: ms, easing, fill: 'forwards'});
      return run.finished.catch(() => {}).then(() => { setX(el, to); run.cancel(); });
    };
    // Wait briefly for the incoming photos so they slide in already painted.
    const painted = el => Promise.race([
      Promise.all([...el.querySelectorAll('img')].slice(0, 6).map(img => img.decode ? img.decode().catch(() => {}) : null)),
      new Promise(resolve => setTimeout(resolve, 160))
    ]);
    const open = target => {
      if (target.day) {
        target.day.click();
        target.day.scrollIntoView({block: 'nearest', inline: 'center'});
        const nav = target.day.closest('.pt-day-nav');
        const top = nav?.parentElement?.getBoundingClientRect().top;
        if (typeof top === 'number' && top < 0) window.scrollTo({top: window.scrollY + top, behavior: 'instant'});
        return target.el;
      }
      target.tab.click();
      return document.getElementById(target.tab.getAttribute('aria-controls'));
    };
    let g = null, busy = false;
    page.addEventListener('touchstart', event => {
      g = !busy && event.touches.length === 1 && !blocked(event.target)
        ? {x: event.touches[0].clientX, y: event.touches[0].clientY, t: performance.now(), lock: null, target: null, dx: 0} : null;
    }, {passive: true});
    page.addEventListener('touchmove', event => {
      if (!g) return;
      const dx = event.touches[0].clientX - g.x, dy = event.touches[0].clientY - g.y;
      if (!g.lock) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        g.lock = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y';
        if (g.lock === 'y') { g = null; return; }
      }
      if (event.cancelable) event.preventDefault();
      const forward = isRtl() ? dx > 0 : dx < 0;
      const target = plan(forward);
      if (g.target && g.target.el !== target.el) setX(g.target.el, 0);
      g.target = target;
      g.dx = dx;
      const canMove = Boolean(target.day || target.tab);
      if (!reduced()) {
        target.el.style.willChange = 'transform';
        setX(target.el, canMove ? dx : dx * 0.22);
      }
    }, {passive: false});
    const finish = async () => {
      const state = g; g = null;
      if (!state || state.lock !== 'x' || !state.target) return;
      const {target, dx} = state;
      const el = target.el;
      const width = page.clientWidth || innerWidth;
      const speed = Math.abs(dx) / Math.max(1, performance.now() - state.t);
      const commit = Boolean(target.day || target.tab) && (Math.abs(dx) > width * 0.2 || (speed > 0.45 && Math.abs(dx) > 30));
      busy = true;
      try {
        if (reduced()) {
          setX(el, 0);
          if (commit) open(target);
          return;
        }
        if (!commit) { await glide(el, dx, 0, 240, 'cubic-bezier(.22,1,.36,1)'); return; }
        const side = Math.sign(dx) || 1;
        await glide(el, dx, side * width, 150, 'cubic-bezier(.4,0,.9,.6)');
        const incoming = open(target);
        if (incoming !== el) setX(el, 0);
        incoming.style.willChange = 'transform';
        setX(incoming, -side * width);
        await painted(incoming);
        await glide(incoming, -side * width, 0, 300, 'cubic-bezier(.16,1,.3,1)');
      } finally {
        page.querySelectorAll('[data-client-panel], .pt-day-content').forEach(node => { node.style.willChange = ''; setX(node, 0); });
        busy = false;
      }
    };
    page.addEventListener('touchend', finish, {passive: true});
    page.addEventListener('touchcancel', finish, {passive: true});
    // Warm the cache so photos are ready before a swipe reveals them.
    const warm = () => Object.values(photos).forEach(name => { const img = new Image(); img.decoding = 'async'; img.src = photoUrl(name); });
    (window.requestIdleCallback || (fn => setTimeout(fn, 1200)))(warm);
  };
  const start = () => {
    document.getElementById('swRouteButton')?.addEventListener('click', () => document.getElementById('client-tab-itinerary')?.click());
    document.getElementById('adminPage')?.classList.add('hidden');
    document.getElementById('clientPage')?.classList.remove('hidden');
    const panel = document.getElementById('client-itinerary');
    const notice = document.createElement('p');
    notice.className = 'sweden-demo-notice';
    notice.textContent = 'מסלול להמחשה בלבד · שעות משוערות · הפעילויות והלינה טרם הוזמנו';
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
