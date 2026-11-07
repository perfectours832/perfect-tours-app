/* Perfect Tours client presentation. Rendering never writes trip data. */
(() => {
  'use strict';

  const M = window.ItineraryModel;
  const navigationStates = new WeakMap();
  const timelineStates = new WeakMap();
  const panels = ['home', 'itinerary', 'documents', 'contact'];
  const esc = value => M.escapeHtml(value);
  const text = (id, value) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value ?? '';
  };
  const words = lang => lang === 'en' ? {
    itinerary: 'Your itinerary', days: 'Trip days', day: 'Day', activities: 'activities',
    empty: 'Your itinerary will be added here.', emptyDay: 'A day to enjoy at your own pace. No activities have been added yet.',
    legacy: 'Your itinerary', legacyNote: 'The original itinerary, as prepared by your agent.',
    legacyUnavailable: 'Your itinerary will be added here. Contact your agent for details.',
    booked: 'Ticket purchased', recommended: 'Suggested time', entry: 'Required entry time', duration: 'Duration',
    minutes: 'minutes', address: 'Address', reservation: 'Booking status', directions: 'Directions', ticket: 'Ticket / document',
    contact: 'Contact your agent on WhatsApp', skip: 'A ticket has been purchased. You can choose to skip this activity. You may lose the cost of the ticket. Skipping does not cancel the booking and does not automatically entitle you to a refund.',
    late: 'Entry is scheduled for a fixed time. Arriving late may affect admission.',
    noDocs: 'Your travel documents will appear here.', invalidDoc: 'Link unavailable — contact your agent',
    unknown: 'To be arranged', none: 'No booking', pending: 'Pending', confirmed: 'Confirmed', cancelled: 'Cancelled',
    planned: 'Planned', not_booked: 'Not booked', requested: 'Requested',
    count: count => `${count} activities`, greeting: names => `${names}’s personal getaway`,
    help: 'Hello, I need help with my trip', activityHelp: (title, day, time) => `Hello, I would like to discuss ${title} (${day}${time ? `, ${time}` : ''}).`,
    durationValue: value => `${value} minutes`,
    flights: 'Flights & boarding passes', hotel: 'Hotel & accommodation', tickets: 'Attraction tickets', other: 'Other documents',
    noContact: 'Your agent’s contact details will appear here.',
    today: 'Today', switchLanguage: 'החלפה לעברית'
  } : {
    itinerary: 'המסלול שלכם', days: 'ימי החופשה', day: 'יום', activities: 'פעילויות',
    empty: 'המסלול שלכם יופיע כאן בהמשך.', emptyDay: 'יום בקצב שלכם. עדיין לא נוספו פעילויות.',
    legacy: 'המסלול שלכם', legacyNote: 'המסלול המקורי, כפי שהוכן על ידי הסוכן שלכם.',
    legacyUnavailable: 'המסלול יתווסף בהמשך; ניתן לפנות לסוכן לפרטים.',
    booked: 'כרטיס נרכש', recommended: 'שעה מומלצת', entry: 'שעת כניסה מחייבת', duration: 'משך הפעילות',
    minutes: 'דקות', address: 'כתובת', reservation: 'סטטוס הזמנה', directions: 'ניווט למקום', ticket: 'כרטיס / מסמך',
    contact: 'פנייה לסוכן ב־WhatsApp', skip: 'לפעילות נרכש כרטיס מראש. אפשר לבחור לדלג עליה, וייתכן אובדן של עלות הכרטיס. דילוג אינו מבטל את ההזמנה ואינו מקנה החזר אוטומטי.',
    late: 'לפעילות נקבעה שעת כניסה מחייבת. איחור עלול לפגוע באפשרות הכניסה.',
    noDocs: 'מסמכי הנסיעה שלכם יופיעו כאן.', invalidDoc: 'הקישור אינו זמין — פנו לסוכן',
    unknown: 'טרם נקבע', none: 'ללא הזמנה', pending: 'ממתינה לאישור', confirmed: 'מאושרת', cancelled: 'מבוטלת',
    planned: 'מתוכננת', not_booked: 'לא הוזמן', requested: 'התבקשה הזמנה',
    count: count => `${count} פעילויות`, greeting: names => `החופשה האישית של ${names}`,
    help: 'שלום, אשמח לעזרה בקשר לחופשה שלי', activityHelp: (title, day, time) => `שלום, אשמח לשוחח על הפעילות ${title} (${day}${time ? `, ${time}` : ''}).`,
    durationValue: value => `${value} דקות`,
    flights: 'טיסות ובורדינג פס', hotel: 'מלון ולינה', tickets: 'כרטיסים לאטרקציות', other: 'מסמכים נוספים',
    noContact: 'פרטי ההתקשרות עם הסוכן יופיעו כאן.',
    today: 'היום', switchLanguage: 'Switch to English'
  };

  function dateFormat(value, lang, short = false) {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return '';
    const date = new Date(`${value}T12:00:00`);
    if (Number.isNaN(date.valueOf())) return '';
    return date.toLocaleDateString(lang === 'en' ? 'en-GB' : 'he-IL', {
      day: 'numeric', month: short ? 'short' : 'long', ...(short ? {} : {year: 'numeric'})
    });
  }

  function setLink(id, url, direct = false) {
    const element = document.getElementById(id);
    if (!element) return;
    const safe = direct ? url : M.safeUrl(url);
    element.hidden = !safe;
    if (safe) {
      element.href = safe;
      element.rel = 'noopener noreferrer';
      element.referrerPolicy = 'no-referrer';
    } else {
      element.removeAttribute('href');
    }
  }

  function externalLink(url, label, className = '') {
    const safe = M.safeUrl(url);
    return safe ? `<a class="${className}" href="${esc(safe)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${esc(label)}<svg class="pt-link-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12 12 4M4.5 4H12v7.5"/></svg></a>` : '';
  }

  function currentPanel() {
    const hash = location.hash.slice(1);
    const aliases = {schedule: 'itinerary', docs: 'documents', documentsSection: 'documents', top: 'home'};
    return panels.includes(hash) ? hash : (Object.hasOwn(aliases, hash) ? aliases[hash] : 'home');
  }

  // Navigation keeps the existing panels mounted: drafts, saved feedback and
  // expanded activity cards survive a visit to documents or contact.
  function renderNavigation(page, tripKey) {
    let state = navigationStates.get(page);
    if (!state) {
      state = {tripKey, active: null, scroll: new Map(), epoch: 0};
      navigationStates.set(page, state);
      // The browser otherwise restores the outgoing panel's document offset
      // after popstate, overriding the offset saved for the newly shown panel.
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      state.show = (key, {historyEntry = false, focus = false, initial = false} = {}) => {
        if (!panels.includes(key) || (!initial && state.active === key)) return;
        if (state.active) state.scroll.set(state.active, window.scrollY);
        state.active = key;
        page.dataset.clientActive = key;
        page.querySelectorAll('[data-client-panel]').forEach(panel => { panel.hidden = panel.dataset.clientPanel !== key; });
        page.querySelectorAll('[data-client-tab]').forEach(button => {
          if (button.dataset.clientTab === key) button.setAttribute('aria-current', 'page');
          else button.removeAttribute('aria-current');
        });
        if (historyEntry) {
          const url = new URL(location.href);
          url.hash = key;
          history.pushState(null, '', url);
        }
        const epoch = ++state.epoch;
        requestAnimationFrame(() => {
          if (epoch !== state.epoch) return;
          window.scrollTo({top: state.scroll.get(key) || 0, behavior: 'instant'});
          if (focus) page.querySelector(`[data-client-panel="${key}"] h1, [data-client-panel="${key}"] h2`)?.focus({preventScroll: true});
        });
      };
      page.addEventListener('click', event => {
        const button = event.target.closest('[data-client-tab], [data-client-open]');
        if (!button || !page.contains(button)) return;
        state.show(button.dataset.clientTab || button.dataset.clientOpen, {historyEntry: true, focus: true});
      });
      const restore = () => {
        if (!page.classList.contains('hidden')) state.show(currentPanel(), {focus: true});
      };
      window.addEventListener('popstate', restore);
      window.addEventListener('hashchange', restore);
    }
    if (state.tripKey !== tripKey) {
      state.tripKey = tripKey;
      state.active = null;
      state.scroll.clear();
    }
    if (state.active) state.scroll.set(state.active, window.scrollY);
    state.show(state.active || currentPanel(), {initial: true});
  }

  function localToday() {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function renderActivity(activity, day, index, lang, phone) {
    const w = words(lang);
    const ticket = M.paid(activity.ticket_purchased);
    const photo = M.safeUrl(activity.image_url);
    const fields = [
      activity.time && [w.recommended, activity.time, 'pt-clock'],
      activity.entry_time && [w.entry, activity.entry_time, 'pt-fixed-entry'],
      activity.duration_minutes !== '' && Number(activity.duration_minutes) > 0 && [w.duration, w.durationValue(activity.duration_minutes), ''],
      activity.address && [w.address, activity.address, 'pt-address'],
      activity.reservation_status && [w.reservation, w[activity.reservation_status] || activity.reservation_status, '']
    ].filter(Boolean);
    const message = w.activityHelp(activity.title, day.label, activity.time);
    const whatsapp = phone ? externalLink(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, w.contact, 'pt-contact') : '';
    return `<details class="pt-activity" data-activity-id="${esc(activity.activity_id || `activity-${index}`)}">
      <summary>
        <span class="pt-time" dir="ltr">${esc(activity.time || '—')}</span>
        <span class="pt-title">${esc(activity.title)}</span>
        ${ticket ? `<span class="pt-ticket" aria-label="${esc(w.booked)}" title="${esc(w.booked)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v5a2 2 0 0 0 0 4v5H4v-5a2 2 0 0 0 0-4V5Zm11 1v3m0 2v2m0 2v3"/></svg><span>${esc(w.booked)}</span></span>` : ''}
        <span class="pt-chevron" aria-hidden="true">⌄</span>
      </summary>
      <div class="pt-activity-body">
        ${photo ? `<img class="pt-activity-photo" src="${esc(photo)}" alt="${esc(activity.title)}" loading="lazy" referrerpolicy="no-referrer">` : ''}
        ${activity.description ? `<p class="pt-description">${esc(activity.description)}</p>` : ''}
        ${fields.length ? `<dl class="pt-facts">${fields.map(([label, value, cls]) => `<div class="${cls}"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>` : ''}
        ${activity.entry_time ? `<p class="pt-entry-note"><span aria-hidden="true">◷</span>${esc(w.late)}</p>` : ''}
        ${ticket ? `<p class="pt-ticket-note">${esc(w.skip)}</p>` : ''}
        <div class="pt-activity-actions">${externalLink(activity.map_url, w.directions, 'pt-map')}${externalLink(activity.document_url, w.ticket, 'pt-document')}${whatsapp}</div>
      </div>
    </details>`;
  }

  // Client presentation projects only itinerary text. Unknown metadata remains
  // intact in the model/editor and is never rendered as technical JSON here.
  function clientLegacyText(input) {
    if (typeof input === 'string') return input;
    if (!Array.isArray(input)) return '';
    return input.map(row => {
      if (typeof row === 'string') return row;
      if (!row || typeof row !== 'object' || Array.isArray(row)) return '';
      return ['day', 'time', 'title', 'description']
        .filter(key => Object.prototype.hasOwnProperty.call(row, key) && typeof row[key] === 'string' && row[key].trim())
        .map(key => row[key]).join(' | ');
    }).filter(value => value.trim()).join('\n');
  }

  function renderTimeline(host, input, lang = 'he', options = {}) {
    if (!host) return;
    const w = words(lang);
    let state = timelineStates.get(host);
    state?.capture?.();
    if (!state) {
      state = {openByDay: new Map()};
      timelineStates.set(host, state);
    }
    const decoded = M.decode(input);
    if (decoded.kind !== 'structured') {
      const originalText = clientLegacyText(input);
      host.innerHTML = originalText.trim()
        ? `<div class="pt-legacy"><p class="pt-legacy-note">${esc(w.legacyNote)}</p><div class="pt-legacy-text">${esc(originalText)}</div></div>`
        : `<p class="pt-empty">${esc(w.legacyUnavailable)}</p>`;
      return;
    }
    const days = decoded.days;
    if (!days.length) {
      host.innerHTML = `<p class="pt-empty">${esc(w.empty)}</p>`;
      return;
    }
    const savedDay = host.dataset.selectedDay;
    const today = localToday();
    const previousIndex = days.findIndex(day => day.id === savedDay);
    const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '');
    const withinTrip = (!validDate(options.startDate) || today >= options.startDate) && (!validDate(options.endDate) || today <= options.endDate);
    const todayIndex = withinTrip ? days.findIndex(day => day.date === today) : -1;
    let activeIndex = previousIndex >= 0 ? previousIndex : Math.max(0, todayIndex);
    host.innerHTML = `<nav class="pt-day-nav" aria-label="${esc(w.days)}">${days.map((day, index) => `<button type="button" class="pt-day-button" data-day-index="${index}" aria-pressed="${index === activeIndex}"${day.date === today ? ' aria-current="date"' : ''}><span>${esc(day.label || `${w.day} ${index + 1}`)}</span>${day.date ? `<small>${esc(day.date === today ? `${w.today} · ` : '')}${esc(dateFormat(day.date, lang, true))}</small>` : ''}</button>`).join('')}</nav><div class="pt-day-content" aria-live="polite"></div>`;
    const content = host.querySelector('.pt-day-content');
    let shownDay = null;
    state.capture = () => {
      if (shownDay) state.openByDay.set(shownDay, new Set([...content.querySelectorAll('.pt-activity[open]')].map(card => card.dataset.activityId)));
    };
    const show = index => {
      state.capture();
      activeIndex = index;
      const day = days[activeIndex];
      shownDay = day.id;
      host.dataset.selectedDay = day.id;
      host.querySelectorAll('.pt-day-button').forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
      const activities = M.orderedActivities(day.activities);
      content.innerHTML = `<div class="pt-day-heading"><h3>${esc(day.label || `${w.day} ${index + 1}`)}</h3><span>${esc(w.count(activities.length))}</span></div>${activities.length ? activities.map((activity, i) => renderActivity(activity, day, i, lang, options.phone)).join('') : `<p class="pt-empty">${esc(w.emptyDay)}</p>`}`;
      content.querySelectorAll('.pt-activity').forEach(card => { card.open = state.openByDay.get(day.id)?.has(card.dataset.activityId) || false; });
      content.querySelectorAll('img').forEach(image => image.addEventListener('error', () => { image.hidden = true; }, {once: true}));
      if (options.feedback) {
        content.querySelectorAll('.pt-activity-body').forEach((host, i) => options.feedback.mountActivity(host, activities[i], day));
        options.feedback.mountDay(content, day);
      }
    };
    host.querySelectorAll('.pt-day-button').forEach(button => button.addEventListener('click', () => {
      if (Number(button.dataset.dayIndex) !== activeIndex) show(Number(button.dataset.dayIndex));
    }));
    show(activeIndex);
  }

  function documentCategory(doc) {
    const explicit = String(doc.category || doc.type || '').toLowerCase();
    const aliases = {flight: 'flights', flights: 'flights', boarding_pass: 'flights', check_in: 'flights', hotel: 'hotel', accommodation: 'hotel', ticket: 'tickets', tickets: 'tickets', attraction: 'tickets', other: 'other'};
    if (Object.hasOwn(aliases, explicit)) return aliases[explicit];
    const name = String(doc.name || '');
    if (/מלון|לינה|hotel|accommodation/iu.test(name)) return 'hotel';
    if (/טיס|בורדינג|כרטיס עלי[יה]|boarding|flight|check[ -]?in|צ.?ק[ -]?אין/iu.test(name)) return 'flights';
    if (/אטרקצי|כניסה|כרטיס|ticket|attraction|admission/iu.test(name)) return 'tickets';
    return 'other';
  }

  function renderDocuments(host, documents, lang) {
    if (!host) return;
    const w = words(lang);
    if (typeof documents === 'string') {
      host.innerHTML = `<p class="pt-legacy-text">${esc(documents)}</p>`;
      return;
    }
    const list = Array.isArray(documents) ? documents : [];
    if (!list.length) {
      host.innerHTML = `<p class="pt-empty">${esc(w.noDocs)}</p>`;
      return;
    }
    const groups = {flights: [], hotel: [], tickets: [], other: []};
    list.forEach(doc => {
      const record = doc && typeof doc === 'object' && !Array.isArray(doc);
      const label = record ? (typeof doc.name === 'string' && doc.name.trim() ? doc.name : w.ticket) : (typeof doc === 'string' ? doc : w.ticket);
      const item = (record && externalLink(doc.url, label, 'doc')) || `<div class="pt-document-unavailable"><strong>${esc(label)}</strong><small>${esc(w.invalidDoc)}</small></div>`;
      groups[record ? documentCategory(doc) : 'other'].push(item);
    });
    host.innerHTML = Object.entries(groups).filter(([, items]) => items.length).map(([category, items]) => `<section class="pt-document-group" data-document-category="${category}"><h3>${esc(w[category])}</h3>${items.join('')}</section>`).join('');
  }

  function render(trip, settings = {}, lang = 'he', options = {}) {
    const w = words(lang);
    const page = document.getElementById('clientPage');
    if (!page) return;
    const tripKey = trip.public_id || trip.id || '';
    if (navigationStates.has(page) && navigationStates.get(page).tripKey !== tripKey) {
      const timeline = document.getElementById('timeline');
      if (timeline) {
        delete timeline.dataset.selectedDay;
        timelineStates.delete(timeline);
      }
    }
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
    page.querySelectorAll('[data-he][data-en]').forEach(element => { element.textContent = element.dataset[lang === 'en' ? 'en' : 'he']; });
    page.querySelectorAll('[data-he-label][data-en-label]').forEach(element => { element.setAttribute('aria-label', element.dataset[lang === 'en' ? 'enLabel' : 'heLabel']); });
    const names = [trip.client_name, trip.partner_name].filter(Boolean).join(lang === 'en' ? ' & ' : ' ו');
    text('clientBusinessName', settings.business_name || 'Perfect Tours');
    text('contactBusinessName', settings.business_name || 'Perfect Tours');
    const logo = document.getElementById('clientLogo');
    if (logo) {
      const data = typeof settings.logo_data === 'string' ? settings.logo_data : '';
      const logoUrl = /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i.test(data)
        ? data : M.safeUrl(data);
      logo.hidden = !logoUrl;
      logo.classList.toggle('hidden', !logoUrl);
      logo.referrerPolicy = 'no-referrer';
      if (logoUrl) {
        logo.src = logoUrl;
        logo.onerror = () => { logo.hidden = true; };
      } else logo.removeAttribute('src');
    }
    text('heroTitle', trip.destination || (lang === 'en' ? 'Your getaway' : 'החופשה שלכם'));
    text('heroGreeting', names ? w.greeting(names) : '');
    const tripDates = [dateFormat(trip.start_date, lang), dateFormat(trip.end_date, lang)].filter(Boolean).join(' — ');
    text('heroDates', tripDates);
    const datesRow = page.querySelector('.hero-dates-row');
    if (datesRow) datesRow.hidden = !tripDates;
    text('langBtn', lang === 'en' ? 'עברית' : 'English');
    document.getElementById('langBtn')?.setAttribute('aria-label', w.switchLanguage);
    text('welcome', trip.welcome_message || settings.default_welcome || '');
    const welcome = document.getElementById('welcome');
    if (welcome) welcome.closest('section').hidden = !welcome.textContent;
    for (const [id, value] of [['booking', trip.booking_number], ['outbound', trip.outbound_flight], ['returnFlightView', trip.return_flight]]) {
      text(id, value || '');
      const field = document.getElementById(id);
      if (field) field.parentElement.hidden = !value;
    }
    const tripDetails = page.querySelector('.trip-details-card');
    if (tripDetails) tripDetails.hidden = !trip.booking_number && !trip.outbound_flight && !trip.return_flight;
    text('hotelText', trip.hotel_name || '');
    setLink('hotelLink', trip.hotel_map);
    const hotelSection = document.getElementById('hotelSection');
    if (hotelSection) hotelSection.hidden = !trip.hotel_name && !M.safeUrl(trip.hotel_map);
    const normalizePhone = value => {
      const source = String(value || '').trim();
      const digits = source.replace(/\D/g, '');
      return /^[+\d\s().-]+$/.test(source) && digits.length >= 7 && digits.length <= 15 ? digits : '';
    };
    const phone = normalizePhone(settings.whatsapp_phone || settings.contact_phone);
    const callPhone = normalizePhone(settings.contact_phone);
    const whatsapp = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(w.help)}` : '';
    setLink('contactWa', whatsapp);
    setLink('callBtn', callPhone ? `tel:${String(settings.contact_phone).trim().startsWith('+') ? '+' : ''}${callPhone}` : '', true);
    const email = typeof settings.email === 'string' ? settings.email.trim() : '';
    const safeEmail = /^[^\s@<>?&#%:;,"\\]+@[a-z\d](?:[a-z\d.-]*[a-z\d])?\.[a-z]{2,63}$/i.test(email) ? email : '';
    setLink('contactEmail', safeEmail ? `mailto:${encodeURIComponent(safeEmail).replace('%40', '@')}` : '', true);
    const website = M.safeUrl(settings.website);
    setLink('contactWebsite', website);
    const contactEmpty = document.getElementById('contactEmpty');
    if (contactEmpty) { contactEmpty.hidden = Boolean(phone || callPhone || safeEmail || website); contactEmpty.textContent = w.noContact; }
    renderTimeline(document.getElementById('timeline'), trip.itinerary, lang, {phone, feedback: options.feedback, startDate: trip.start_date, endDate: trip.end_date});
    renderDocuments(document.getElementById('docs'), trip.documents, lang);
    const tripFeedback = document.getElementById('tripFeedback');
    if (tripFeedback) {
      tripFeedback.replaceChildren();
      options.feedback?.mountTrip(tripFeedback);
    }

    const hero = page.querySelector('.hero');
    if (hero) {
      let image = hero.querySelector('.hero-photo');
      const decoded = M.decode(trip.itinerary);
      const photo = decoded.kind === 'structured' ? decoded.days.flatMap(day => day.activities).map(activity => M.safeUrl(activity.image_url)).find(Boolean) : '';
      if (photo) {
        if (!image) {
          image = document.createElement('img');
          image.className = 'hero-photo';
          image.alt = '';
          image.referrerPolicy = 'no-referrer';
          hero.prepend(image);
        }
        image.hidden = false;
        image.src = photo;
        image.onerror = () => { image.hidden = true; hero.classList.remove('has-photo'); };
        hero.classList.add('has-photo');
      } else {
        image?.remove();
        hero.classList.remove('has-photo');
      }
    }
    renderNavigation(page, tripKey);
  }

  window.ClientView = Object.freeze({render, renderTimeline});
})();
