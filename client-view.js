/* Perfect Tours client presentation. Rendering never writes trip data. */
(() => {
  'use strict';

  const M = window.ItineraryModel;
  const navigationStates = new WeakMap();
  const timelineStates = new WeakMap();
  const destinationGuides = new WeakMap();
  let timelineSequence = 0;
  const panels = ['home', 'destination', 'itinerary', 'documents', 'contact'];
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
    skip: 'A ticket has been purchased. You can choose to skip this activity. You may lose the cost of the ticket. Skipping does not cancel the booking and does not automatically entitle you to a refund.',
    late: 'Entry is scheduled for a fixed time. Arriving late may affect admission.',
    noDocs: 'Your travel documents will appear here.', invalidDoc: 'Link unavailable — contact your agent',
    unknown: 'To be arranged', none: 'No booking', pending: 'Pending', confirmed: 'Confirmed', cancelled: 'Cancelled',
    planned: 'Planned', not_booked: 'Not booked', requested: 'Requested',
    count: count => `${count} activities`,
    help: 'Hello, I need help with my trip',
    durationValue: value => `${value} minutes`,
    flights: 'Flights & boarding passes', hotel: 'Hotel & accommodation', tickets: 'Attraction tickets', other: 'Other documents',
    noContact: 'Your agent’s contact details will appear here.',
    today: 'Today', switchLanguage: 'החלפה לעברית',
    timezone: zone => `Itinerary times use local time at your destination · ${zone}`,
    emptyDetails: 'Your trip details will appear here when your agent adds them.',
    nextLabel: 'Up next today', soonLabel: 'Your getaway is coming', doneLabel: 'Today',
    startsTomorrow: 'Your getaway starts tomorrow', startsIn: days => `${days} days to your getaway`,
    dayDone: 'Today’s plan is complete', openItinerary: 'View itinerary',
    now: 'Now', inMinutes: minutes => `in ${minutes} min`, laterToday: count => count === 1 ? '1 more activity today' : `${count} more activities today`,
    backToDay: 'Back to daily itinerary', forDay: 'Daily plan', travelTip: 'Plan ahead', flexible: 'Suggested activity', fixed: 'Fixed entry', included: 'Booking details'
  } : {
    itinerary: 'המסלול שלכם', days: 'ימי החופשה', day: 'יום', activities: 'פעילויות',
    empty: 'המסלול שלכם יופיע כאן בהמשך.', emptyDay: 'יום בקצב שלכם. עדיין לא נוספו פעילויות.',
    legacy: 'המסלול שלכם', legacyNote: 'המסלול המקורי, כפי שהוכן על ידי הסוכן שלכם.',
    legacyUnavailable: 'המסלול יתווסף בהמשך; ניתן לפנות לסוכן לפרטים.',
    booked: 'כרטיס נרכש', recommended: 'שעה מומלצת', entry: 'שעת כניסה מחייבת', duration: 'משך הפעילות',
    minutes: 'דקות', address: 'כתובת', reservation: 'סטטוס הזמנה', directions: 'ניווט למקום', ticket: 'כרטיס / מסמך',
    skip: 'לפעילות נרכש כרטיס מראש. אפשר לבחור לדלג עליה, וייתכן אובדן של עלות הכרטיס. דילוג אינו מבטל את ההזמנה ואינו מקנה החזר אוטומטי.',
    late: 'לפעילות נקבעה שעת כניסה מחייבת. איחור עלול לפגוע באפשרות הכניסה.',
    noDocs: 'מסמכי הנסיעה שלכם יופיעו כאן.', invalidDoc: 'הקישור אינו זמין — פנו לסוכן',
    unknown: 'טרם נקבע', none: 'ללא הזמנה', pending: 'ממתינה לאישור', confirmed: 'מאושרת', cancelled: 'מבוטלת',
    planned: 'מתוכננת', not_booked: 'לא הוזמן', requested: 'התבקשה הזמנה',
    count: count => `${count} פעילויות`,
    help: 'שלום, אשמח לעזרה בקשר לחופשה שלי',
    durationValue: value => `${value} דקות`,
    flights: 'טיסות ובורדינג פס', hotel: 'מלון ולינה', tickets: 'כרטיסים לאטרקציות', other: 'מסמכים נוספים',
    noContact: 'פרטי ההתקשרות עם הסוכן יופיעו כאן.',
    today: 'היום', switchLanguage: 'Switch to English',
    timezone: zone => `שעות המסלול לפי הזמן המקומי ביעד · ${zone}`,
    emptyDetails: 'פרטי החופשה יופיעו כאן לאחר שהסוכן יוסיף אותם.',
    nextLabel: 'הבא בתור היום', soonLabel: 'החופשה מתקרבת', doneLabel: 'היום שלכם',
    startsTomorrow: 'החופשה מתחילה מחר', startsIn: days => `עוד ${days} ימים לחופשה`,
    dayDone: 'סיימתם את התוכנית של היום', openItinerary: 'לצפייה במסלול',
    now: 'עכשיו', inMinutes: minutes => `בעוד ${minutes} דק׳`, laterToday: count => count === 1 ? 'עוד פעילות אחת היום' : `עוד ${count} פעילויות היום`,
    backToDay: 'חזרה ללוח הזמנים', forDay: 'הלו״ז היומי', travelTip: 'חשוב לדעת', flexible: 'פעילות גמישה', fixed: 'שעת כניסה מחייבת', included: 'פרטי ההזמנה'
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
    const aliases = {schedule: 'itinerary', docs: 'documents', documentsSection: 'documents', 'trip-details': 'home', top: 'home'};
    return panels.includes(hash) ? hash : (Object.hasOwn(aliases, hash) ? aliases[hash] : 'home');
  }

  // Navigation keeps the existing panels mounted: drafts, saved feedback and
  // expanded activity cards survive a visit to documents or contact.
  function renderNavigation(page, tripKey, options = {}) {
    let state = navigationStates.get(page);
    if (!state) {
      state = {tripKey, active: null, scroll: new Map(), epoch: 0, preview: Boolean(options.preview)};
      navigationStates.set(page, state);
      // The browser otherwise restores the outgoing panel's document offset
      // after popstate, overriding the offset saved for the newly shown panel.
      if (!options.preview && 'scrollRestoration' in history) history.scrollRestoration = 'manual';
      // Home and Itinerary are the two navigation anchors. From any other
      // client tab, browser/Android Back returns directly to the anchor most
      // recently visited, without stepping through other utility tabs.
      // The anchor is recorded in history.state to survive reload and Forward.
      const historyMarker = '__perfectToursClientPanel';
      const anchorMarker = '__perfectToursClientAnchor';
      const isAnchor = key => key === 'home' || key === 'itinerary';
      state.anchor = isAnchor(history.state?.[anchorMarker])
        ? history.state[anchorMarker] : isAnchor(currentPanel()) ? currentPanel() : 'home';
      const markedState = (key, anchor = state.anchor) => {
        const previous = history.state;
        return {
          ...(previous && typeof previous === 'object' && !Array.isArray(previous) ? previous : {}),
          [historyMarker]: key, [anchorMarker]: anchor
        };
      };
      state.show = (key, {focus = false, initial = false} = {}) => {
        if (!panels.includes(key) || (!initial && state.active === key)) return;
        const previous = state.active;
        if (previous) state.scroll.set(previous, window.scrollY);
        // Cancel an interrupted transition before showing another panel.
        // Existing panels stay mounted, preserving drafts and expanded cards.
        state.motion?.cancel();
        state.motion = null;
        state.active = key;
        if (isAnchor(key)) state.anchor = key;
        else if (isAnchor(history.state?.[anchorMarker])) state.anchor = history.state[anchorMarker];
        page.dataset.clientActive = key;
        destinationGuides.get(page)?.setActive(key === 'destination');
        page.querySelectorAll('[data-client-panel]').forEach(panel => { panel.hidden = panel.dataset.clientPanel !== key; });
        page.querySelectorAll('[data-client-tab]').forEach(button => {
          if (button.dataset.clientTab === key) button.setAttribute('aria-current', 'page');
          else button.removeAttribute('aria-current');
        });
        // A subtle compositor-only entrance softens tab and Back transitions.
        // Never animate initial load, agent preview, a language re-render, or
        // when the system requests reduced motion.
        const reducedMotion = typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const incoming = page.querySelector(`[data-client-panel="${key}"]`);
        if (previous && previous !== key && !initial && !state.preview &&
            !reducedMotion && typeof incoming?.animate === 'function') {
          state.motion = incoming.animate([
            {opacity: 0.55, transform: 'translateY(8px)'},
            {opacity: 1, transform: 'translateY(0)'}
          ], {duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)'});
        }
        const epoch = ++state.epoch;
        requestAnimationFrame(() => {
          if (epoch !== state.epoch) return;
          const target = state.scroll.get(key) || 0;
          window.scrollTo({top: target, behavior: 'instant'});
          if (focus) page.querySelector(`[data-client-panel="${key}"] h1, [data-client-panel="${key}"] h2`)?.focus({preventScroll: true});
          // A second paint corrects late scroll anchoring when a hidden
          // panel becomes visible after a mobile tab/Back transition.
          requestAnimationFrame(() => {
            if (epoch === state.epoch) window.scrollTo({top: target, behavior: 'instant'});
          });
        });
      };
      page.addEventListener('click', event => {
        const button = event.target.closest('[data-client-tab]');
        if (!button || !page.contains(button)) return;
        const key = button.dataset.clientTab;
        if (!panels.includes(key) || state.active === key) return;
        if (!state.preview) {
          const url = new URL(location.href);
          url.hash = key;
          if (isAnchor(state.active)) {
            // Keep the current anchor immediately beneath the next tab.
            // Moving between Home and Itinerary preserves the former anchor.
            history.replaceState(markedState(state.active, state.active), '', location.href);
            history.pushState(markedState(key, isAnchor(key) ? key : state.active), '', url);
          } else if (isAnchor(key) && key === state.anchor) {
            // The preceding entry is already the requested anchor. Going back
            // avoids duplicate Home/Home or Itinerary/Itinerary history entries.
            history.back();
            return;
          } else {
            // Replace the utility tab, or promote a different anchor into its
            // slot; the preceding anchor remains available to Android Back.
            history.replaceState(markedState(key, isAnchor(key) ? key : state.anchor), '', url);
          }
        }
        state.show(key, {focus: true});
      });
      const restore = () => {
        if (state.preview || page.classList.contains('hidden')) return;
        // A Forward navigation must restore the anchor attached to that tab;
        // otherwise clicking the anchor afterward can go to the wrong screen.
        const storedAnchor = history.state?.[anchorMarker];
        if (isAnchor(storedAnchor)) state.anchor = storedAnchor;
        state.show(currentPanel(), {focus: true});
      };
      window.addEventListener('popstate', restore);
      window.addEventListener('hashchange', restore);
      // A newly opened deep link has no preceding in-app Home entry. Insert it
      // once, retaining the exact incoming URL and query string on top.
      // The marker survives reload, preventing duplicate Home entries.
      const initialPanel = currentPanel();
      // Normalize a new personal Home link to one explicit Home anchor so
      // Android/browser Back does not return to a blank hash from a utility tab.
      // Leave legacy #trip-details and explicit deep links untouched.
      if (!state.preview && initialPanel === 'home' && !location.hash &&
          history.state?.[historyMarker] !== 'home') {
        const homeUrl = new URL(location.href);
        homeUrl.hash = 'home';
        history.replaceState(markedState('home', 'home'), '', homeUrl);
      }
      if (!state.preview && initialPanel !== 'home' && history.state?.[historyMarker] !== initialPanel) {
        const enteredUrl = new URL(location.href);
        const homeUrl = new URL(enteredUrl);
        homeUrl.hash = 'home';
        history.replaceState(markedState('home', 'home'), '', homeUrl);
        history.pushState(markedState(initialPanel, isAnchor(initialPanel) ? initialPanel : 'home'), '', enteredUrl);
      }
    }
    if (state.tripKey !== tripKey || options.resetNavigation || state.preview !== Boolean(options.preview)) {
      state.tripKey = tripKey;
      state.active = null;
      state.scroll.clear();
    }
    state.preview = Boolean(options.preview);
    if (state.active) state.scroll.set(state.active, window.scrollY);
    state.show(state.active || (state.preview ? 'home' : currentPanel()), {initial: true});
  }

  function validTimezone(value) {
    if (typeof value !== 'string' || !value.trim() || value.length > 128) return '';
    const zone = value.trim();
    try { new Intl.DateTimeFormat('en', {timeZone: zone}).format(); return zone; }
    catch (_) { return ''; }
  }

  function localToday(timezone) {
    const date = new Date();
    const zone = validTimezone(timezone);
    if (zone) {
      const parts = new Intl.DateTimeFormat('en-CA', {timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(date);
      return ['year', 'month', 'day'].map(key => parts.find(part => part.type === key).value).join('-');
    }
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function renderActivity(activity, day, index, lang, groupName) {
    const w = words(lang);
    const ticket = M.paid(activity.ticket_purchased);
    const photo = M.safeUrl(activity.image_url);
    const title = esc(activity.title);
    const time = esc(activity.time || '—');
    const duration = activity.duration_minutes !== '' && Number(activity.duration_minutes) > 0
      ? w.durationValue(activity.duration_minutes) : '';
    const fixed = Boolean(activity.entry_time);
    const reservation = activity.reservation_status
      ? (Object.hasOwn(w, activity.reservation_status) && typeof w[activity.reservation_status] === 'string'
        ? w[activity.reservation_status] : activity.reservation_status) : '';
    // Each attraction's own approved image is the heading background.
    // Missing photos use a quiet gradient, never an invented or giant placeholder.
    const cover = photo ? `<img class="pt-activity-cover" src="${esc(photo)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '';
    const badge = fixed ? w.fixed : '';
    const detailFacts = [
      activity.time && [w.recommended, activity.time, 'pt-clock'],
      activity.entry_time && [w.entry, activity.entry_time, 'pt-fixed-entry'],
      duration && [w.duration, duration, 'pt-duration']
    ].filter(Boolean);
    return `<details class="pt-activity" name="${esc(groupName)}" data-activity-id="${esc(activity.activity_id || `activity-${index}`)}">
      <summary class="pt-activity-cover-heading">
        ${cover}
        <span class="pt-time" dir="ltr">${time}</span>
        <span class="pt-activity-overview">
          <span class="pt-title">${title}</span>
          ${badge ? `<span class="pt-activity-tag">${esc(badge)}</span>` : ''}
          ${ticket ? `<span class="pt-ticket" aria-label="${esc(w.booked)}">${esc(w.booked)}</span>` : ''}
        </span>
        <span class="pt-chevron" aria-hidden="true">⌄</span>
      </summary>
      <div class="pt-activity-body">
        ${detailFacts.length ? `<dl class="pt-facts">${detailFacts.map(([label, value, cls]) => `<div class="${cls}"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>` : ''}
        ${activity.address ? `<div class="pt-detail-address"><span><strong>${esc(w.address)}</strong><bdi dir="auto">${esc(activity.address)}</bdi></span>${externalLink(activity.map_url, w.directions, 'pt-map')}</div>` : ''}
        ${activity.description ? `<section class="pt-detail-description"><h5>${esc(lang === 'en' ? 'About this activity' : 'תיאור הפעילות')}</h5><p class="pt-description">${esc(activity.description)}</p></section>` : ''}
        ${ticket || reservation ? `<div class="pt-detail-booking"><strong>${esc(w.included)}</strong><span>${esc([ticket ? w.booked : '', reservation].filter(Boolean).join(' · '))}</span></div>` : ''}
        ${fixed ? `<p class="pt-entry-note"><span aria-hidden="true">◷</span>${esc(w.late)}</p>` : ''}
        ${ticket ? `<p class="pt-ticket-note">${esc(w.skip)}</p>` : ''}
        <div class="pt-activity-actions">${activity.address ? '' : externalLink(activity.map_url, w.directions, 'pt-map')}${externalLink(activity.document_url, w.ticket, 'pt-document')}</div>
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

  function bindActivityAccordion(content, state) {
    let scrollEpoch = 0;
    const keepHeadingVisible = (summary, preferredTop) => {
      if (!summary.isConnected || !summary.getClientRects().length) return;
      const page = summary.closest('#clientPage');
      const header = page?.querySelector('.client-header');
      const days = content.closest('#timeline')?.querySelector('.pt-day-nav');
      const navigation = page?.querySelector('#clientNav');
      const minimum = Math.max(header?.getBoundingClientRect().bottom || 0, days?.getBoundingClientRect().bottom || 0) + 8;
      const maximum = (navigation?.getBoundingClientRect().top || window.innerHeight) - summary.getBoundingClientRect().height - 8;
      const target = Math.max(minimum, Math.min(preferredTop, Math.max(minimum, maximum)));
      const delta = summary.getBoundingClientRect().top - target;
      if (Math.abs(delta) > 1) window.scrollBy({top: delta, behavior: 'instant'});
    };
    const refreshDetailMode = () => {
      const opened = content.querySelector('.pt-activity[open]');
      content.classList.toggle('pt-detail-mode', Boolean(opened));
    };
    content.addEventListener('click', event => {
      const summary = event.target.closest('.pt-activity > summary');
      if (!summary || !content.contains(summary) || event.defaultPrevented) return;
      const card = summary.parentElement;
      const wasOpen = card.open;
      const preferredTop = summary.getBoundingClientRect().top;
      // Native summaries provide keyboard activation and accessibility state.
      // Explicit toggling also keeps exclusive expansion on older browsers
      // which do not yet implement details[name]. Nested report disclosures
      // never match this listener and remain independent.
      event.preventDefault();
      content.querySelectorAll('.pt-activity[open]').forEach(other => { if (other !== card) other.open = false; });
      card.open = !wasOpen;
      refreshDetailMode();
      state.capture?.();
      const epoch = ++scrollEpoch;
      keepHeadingVisible(summary, preferredTop);
      requestAnimationFrame(() => {
        if (epoch === scrollEpoch && card.isConnected && card.open) keepHeadingVisible(summary, preferredTop);
      });
    });
    content.addEventListener('toggle', event => {
      const card = event.target;
      if (!card.matches('.pt-activity') || !card.open) return;
      content.querySelectorAll('.pt-activity[open]').forEach(other => { if (other !== card) other.open = false; });
      refreshDetailMode();
      state.capture?.();
    }, true);
  }

  // Display an actual street map only when the itinerary includes grounded
  // latitude/longitude. No API keys, geocoding guesses, or internal booking data.
  function dayMapMarkup(activities, lang) {
    const points = activities.map(activity => ({
      lat: Number(activity.latitude), lon: Number(activity.longitude),
      address: typeof activity.address === 'string' ? activity.address.trim() : ''
    })).filter(point =>
      Number.isFinite(point.lat) && Number.isFinite(point.lon) &&
      point.lat >= -90 && point.lat <= 90 && point.lon >= -180 && point.lon <= 180 &&
      point.address && point.lat !== 0 && point.lon !== 0);
    const addresses = activities.map(activity => typeof activity.address === 'string'
      ? activity.address.trim() : '').filter(Boolean).slice(0, 8);
    if (!points.length && !addresses.length) return '';
    const title = lang === 'en' ? 'Today’s map' : 'מפת היום';
    const routeText = lang === 'en' ? 'Open route in Maps' : 'פתיחת המסלול במפות';
    // The route link is a planning aid, not a verified travel-time estimate.
    const mapUrl = new URL('https://www.google.com/maps/dir/');
    if (addresses.length) {
      const origin = addresses[0], destination = addresses.at(-1);
      const intermediate = addresses.slice(1, -1);
      mapUrl.searchParams.set('api', '1');
      mapUrl.searchParams.set('origin', origin);
      mapUrl.searchParams.set('destination', destination);
      if (intermediate.length) mapUrl.searchParams.set('waypoints', intermediate.join('|'));
    } else {
      mapUrl.searchParams.set('api', '1');
      mapUrl.searchParams.set('query', points.map(p => p.lat + ',' + p.lon).join(' '));
    }
    if (!points.length) {
      return `<div class="pt-day-map pt-day-map-link-only"><span class="pt-day-map-heading">⌖ ${esc(title)}</span>
        <a class="pt-day-map-link" href="${esc(mapUrl.href)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${esc(routeText)} ↗</a></div>`;
    }
    const latitudes = points.map(p => p.lat), longitudes = points.map(p => p.lon);
    const latitudeMin = Math.min(...latitudes), latitudeMax = Math.max(...latitudes);
    const longitudeMin = Math.min(...longitudes), longitudeMax = Math.max(...longitudes);
    const deltaLat = Math.max(latitudeMax - latitudeMin, 0.012);
    const deltaLon = Math.max(longitudeMax - longitudeMin, 0.015);
    const centerLat = (latitudeMin + latitudeMax) / 2;
    const centerLon = (longitudeMin + longitudeMax) / 2;
    const south = Math.max(-90, centerLat - deltaLat * 0.7);
    const north = Math.min(90, centerLat + deltaLat * 0.7);
    const west = Math.max(-180, centerLon - deltaLon * 0.7);
    const east = Math.min(180, centerLon + deltaLon * 0.7);
    const osm = new URL('https://www.openstreetmap.org/export/embed.html');
    osm.searchParams.set('bbox', [west, south, east, north].map(n => n.toFixed(6)).join(','));
    osm.searchParams.set('layer', 'mapnik');
    osm.searchParams.set('marker', centerLat.toFixed(6) + ',' + centerLon.toFixed(6));
    return `<section class="pt-day-map" aria-label="${esc(title)}">
      <div class="pt-day-map-header">
        <strong>⌖ ${esc(title)}</strong>
        <a class="pt-day-map-link" href="${esc(mapUrl.href)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${esc(routeText)} ↗</a>
      </div>
      <iframe class="pt-day-map-frame" title="${esc(title)}" src="${esc(osm.href)}"
        loading="lazy" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin"
        aria-label="${esc(title)}"></iframe>
      <small class="pt-map-attribution">© OpenStreetMap contributors · ${points.length} ${esc(lang === 'en' ? 'mapped stops' : 'תחנות במפה')}</small>
    </section>`;
  }

  function renderTimeline(host, input, lang = 'he', options = {}) {
    if (!host) return;
    const w = words(lang);
    let state = timelineStates.get(host);
    state?.capture?.();
    if (!state) {
      state = {openByDay: new Map(), groupName: `pt-timeline-${++timelineSequence}`};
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
    // Owner rule: a photograph may appear on only one activity in the entire trip.
    // Normalize common Wikimedia thumbnail variants and ignore query/fragment variants.
    const usedActivityPhotos = new Set();
    const uniqueActivityPhoto = activity => {
      const url = M.safeUrl(activity.image_url);
      if (!url) return {...activity, image_url: ''};
      let key;
      try {
        const parsed = new URL(url);
        let path = decodeURIComponent(parsed.pathname);
        if (parsed.hostname === 'upload.wikimedia.org') {
          path = path.replace('/thumb/', '/').replace(/\/\d+px-[^/]+$/, '');
        }
        key = parsed.hostname.toLowerCase() + path;
      } catch (_) { key = url; }
      if (usedActivityPhotos.has(key)) return {...activity, image_url: ''};
      usedActivityPhotos.add(key);
      return activity;
    };
    const visualDays = days.map(day => M.orderedActivities(day.activities).map(uniqueActivityPhoto));

    if (!days.length) {
      host.innerHTML = `<p class="pt-empty">${esc(w.empty)}</p>`;
      return;
    }
    const savedDay = host.dataset.selectedDay;
    const today = localToday(options.timezone);
    const previousIndex = days.findIndex(day => day.id === savedDay);
    const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '');
    const withinTrip = (!validDate(options.startDate) || today >= options.startDate) && (!validDate(options.endDate) || today <= options.endDate);
    const todayIndex = withinTrip ? days.findIndex(day => day.date === today) : -1;
    let activeIndex = previousIndex >= 0 ? previousIndex : Math.max(0, todayIndex);
    host.innerHTML = `<div class="pt-itinerary-hero pt-hero-map-toggle" role="button" tabindex="0" aria-label="${lang === 'en' ? 'Route map' : 'מפת המסלול'}" aria-expanded="false" aria-controls="pt-hero-map-panel" style="cursor:pointer"></div><div id="pt-hero-map-panel" hidden></div><nav class="pt-day-nav" aria-label="${esc(w.days)}">${days.map((day, index) => `<button type="button" class="pt-day-button" data-day-index="${index}" aria-pressed="${index === activeIndex}"${day.date === today ? ' aria-current="date"' : ''}><span>${esc(day.label || `${w.day} ${index + 1}`)}</span>${day.date ? `<small>${esc(day.date === today ? `${w.today} · ` : '')}${esc(dateFormat(day.date, lang, true))}</small>` : ''}</button>`).join('')}</nav><div class="pt-day-content" aria-live="polite"></div>`;
    const content = host.querySelector('.pt-day-content');
    const mapPanel = host.querySelector('#pt-hero-map-panel');
    const mapToggle = host.querySelector('.pt-hero-map-toggle');
    const updateMap = () => {
      const day = days[activeIndex];
      const activities = M.orderedActivities(day.activities);
      const photo = activities.map(a => M.safeUrl(a.image_url)).find(Boolean);
      const swedenTitles = ['היכרות עם סטוקהולם','ארמונות ותרבות שוודית','טיסה ללפלנד','חוויות בשלג וזוהר צפוני','פרידה מלפלנד'];
      const swedenEnglish = ['Discover Stockholm','Palaces and Swedish culture','Flight to Lapland','Snow and northern lights','Farewell to Lapland'];
      const title = day.title || (String(day.id).startsWith('sweden-day-') ? (lang === 'en' ? swedenEnglish : swedenTitles)[activeIndex] : '') || activities[0]?.title || day.label || (w.day + ' ' + (activeIndex + 1));
      mapToggle.innerHTML = `${photo ? `<img src="${esc(photo)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}<div class="pt-itinerary-hero-copy"><span>${esc(title)}</span><small>${esc(dateFormat(day.date, lang))} · <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="vertical-align:middle" aria-hidden="true"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/></svg> ${state.mapOpen ? '⌃' : '⌄'}</small></div>`;
      mapPanel.hidden = !state.mapOpen;
      mapToggle.setAttribute('aria-expanded', String(Boolean(state.mapOpen)));
      mapPanel.innerHTML = state.mapOpen ? dayMapMarkup(M.orderedActivities(days[activeIndex].activities), lang) : '';
    };
    mapToggle.addEventListener('click', () => { state.mapOpen = !state.mapOpen; updateMap(); });
    mapToggle.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); mapToggle.click(); } });
    bindActivityAccordion(content, state);
    let shownDay = null;
    state.capture = () => {
      if (shownDay) {
        const open = [...content.querySelectorAll('.pt-activity[open]')].at(-1);
        state.openByDay.set(shownDay, new Set(open ? [open.dataset.activityId] : []));
      }
    };
    const show = index => {
      state.capture();
      activeIndex = index;
      const day = days[activeIndex];
      shownDay = day.id;
      host.dataset.selectedDay = day.id;
      host.querySelectorAll('.pt-day-button').forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
      const activities = M.orderedActivities(day.activities);
      updateMap();
      content.innerHTML = `${activities.length ? visualDays[activeIndex].map((activity, i) => renderActivity(activity, day, i, lang, state.groupName)).join('') : `<p class="pt-empty">${esc(w.emptyDay)}</p>`}`;
      content.querySelectorAll('.pt-activity').forEach(card => { card.open = state.openByDay.get(day.id)?.has(card.dataset.activityId) || false; });
      content.classList.toggle('pt-detail-mode', Boolean(content.querySelector('.pt-activity[open]')));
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

  // Home "up next" card: a glance at what is happening now, linking to today's itinerary.
  let upNextTimer = 0;
  // `now` is only for demo pages that simulate a time of day; real trips use the clock.
  function renderUpNext(trip, lang, now) {
    const card = document.getElementById('homeNext');
    if (!card) return;
    clearInterval(upNextTimer);
    const summary = window.TripToday?.summarize(trip, now instanceof Date ? {now} : {}) || null;
    card.hidden = !summary;
    if (!summary) return;
    const w = words(lang);
    let label = w.nextLabel, title = '', meta = [];
    if (summary.state === 'before') {
      label = w.soonLabel;
      title = summary.daysUntil === 1 ? w.startsTomorrow : w.startsIn(summary.daysUntil);
      meta = [w.openItinerary];
    } else if (summary.state === 'done') {
      label = w.doneLabel;
      title = w.dayDone;
      meta = [w.openItinerary];
    } else {
      title = summary.next.title;
      if (summary.next.time) meta.push(summary.next.time);
      if (summary.minutesUntil === 0) meta.push(w.now);
      else if (summary.minutesUntil > 0 && summary.minutesUntil < 120) meta.push(w.inMinutes(summary.minutesUntil));
      if (summary.later > 0) meta.push(w.laterToday(summary.later));
    }
    card.dataset.state = summary.state;
    text('homeNextLabel', label);
    text('homeNextTitle', title);
    text('homeNextMeta', meta.join(' · '));
    if (!card.dataset.bound) {
      card.dataset.bound = '1';
      card.addEventListener('click', () => document.getElementById('client-tab-itinerary')?.click());
    }
    if (!(now instanceof Date)) upNextTimer = setInterval(() => { if (card.isConnected) renderUpNext(trip, lang); }, 60000);
  }

  function documentCategory(doc) {
    const explicit = (typeof doc.category === 'string' ? doc.category : typeof doc.type === 'string' ? doc.type : '').toLowerCase();
    const aliases = {flight: 'flights', flights: 'flights', boarding_pass: 'flights', check_in: 'flights', hotel: 'hotel', accommodation: 'hotel', ticket: 'tickets', tickets: 'tickets', attraction: 'tickets', other: 'other'};
    if (Object.hasOwn(aliases, explicit)) return aliases[explicit];
    const name = typeof doc.name === 'string' ? doc.name : '';
    if (/מלון|לינה|hotel|accommodation/iu.test(name)) return 'hotel';
    if (/טיס|בורדינג|כרטיס עלי[יה]|boarding|flight|check[ -]?in|צ.?ק[ -]?אין/iu.test(name)) return 'flights';
    if (/אטרקצי|כניסה|כרטיס|ticket|attraction|admission/iu.test(name)) return 'tickets';
    return 'other';
  }

  function renderDocuments(host, documents, lang) {
    const counts = {flights: 0, hotel: 0, other: 0, total: 0};
    if (!host) return counts;
    const w = words(lang);
    if (typeof documents === 'string') {
      counts.other = documents.trim() ? 1 : 0;
      counts.total = counts.other;
      host.innerHTML = counts.other ? `<p class="pt-legacy-text">${esc(documents)}</p>` : '';
      return counts;
    }
    const list = Array.isArray(documents) ? documents : [];
    if (!list.length) {
      host.replaceChildren();
      return counts;
    }
    const groups = {flights: [], hotel: [], tickets: [], other: []};
    list.forEach(doc => {
      const record = doc && typeof doc === 'object' && !Array.isArray(doc);
      const label = record ? (typeof doc.name === 'string' && doc.name.trim() ? doc.name : w.ticket) : (typeof doc === 'string' ? doc : w.ticket);
      const item = (record && externalLink(doc.url, label, 'doc')) || `<div class="pt-document-unavailable"><strong>${esc(label)}</strong><small>${esc(w.invalidDoc)}</small></div>`;
      groups[record ? documentCategory(doc) : 'other'].push(item);
    });
    const markup = entries => entries.filter(([, items]) => items.length).map(([category, items]) => `<section class="pt-document-group" data-document-category="${category}"><h3>${esc(w[category])}</h3>${items.join('')}</section>`).join('');
    counts.flights = groups.flights.length;
    counts.hotel = groups.hotel.length;
    counts.other = groups.tickets.length + groups.other.length;
    counts.total = list.length;
    host.innerHTML = markup(Object.entries(groups));
    return counts;
  }

  function render(trip, settings = {}, lang = 'he', options = {}) {
    const w = words(lang);
    const page = document.getElementById('clientPage');
    if (!page) return;
    const tripKey = trip.public_id || trip.id || '';
    if (options.resetNavigation || (navigationStates.has(page) && navigationStates.get(page).tripKey !== tripKey)) {
      const timeline = document.getElementById('timeline');
      if (timeline) {
        delete timeline.dataset.selectedDay;
        timelineStates.delete(timeline);
      }
      page.querySelectorAll('.pt-trip-detail[open]').forEach(card => { card.open = false; });
    }
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
    page.querySelectorAll('[data-he][data-en]').forEach(element => { element.textContent = element.dataset[lang === 'en' ? 'en' : 'he']; });
    page.querySelectorAll('[data-he-label][data-en-label]').forEach(element => { element.setAttribute('aria-label', element.dataset[lang === 'en' ? 'enLabel' : 'heLabel']); });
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
    text('hotelText', trip.hotel_name || '');
    const hotelName = document.getElementById('hotelText');
    if (hotelName) hotelName.hidden = !trip.hotel_name;
    setLink('hotelLink', trip.hotel_map);
    const normalizePhone = value => {
      const source = String(value || '').trim();
      const digits = source.replace(/\D/g, '');
      return /^[+\d\s().-]+$/.test(source) && digits.length >= 7 && digits.length <= 15 ? digits : '';
    };
    const phone = normalizePhone(settings.whatsapp_phone) || normalizePhone(settings.contact_phone);
    const callPhone = normalizePhone(settings.contact_phone);
    const whatsapp = phone ? `https://wa.me/${phone}` : '';
    setLink('contactWa', whatsapp);
    setLink('callBtn', callPhone ? `tel:${String(settings.contact_phone).trim().startsWith('+') ? '+' : ''}${callPhone}` : '', true);
    const email = typeof settings.email === 'string' ? settings.email.trim() : '';
    const safeEmail = /^[^\s@<>?&#%:;,"\\]+@[a-z\d](?:[a-z\d.-]*[a-z\d])?\.[a-z]{2,63}$/i.test(email) ? email : '';
    setLink('contactEmail', safeEmail ? `mailto:${encodeURIComponent(safeEmail).replace('%40', '@')}` : '', true);
    const website = M.safeUrl(settings.website);
    setLink('contactWebsite', website);
    const contactEmpty = document.getElementById('contactEmpty');
    if (contactEmpty) { contactEmpty.hidden = Boolean(phone || callPhone || safeEmail || website); contactEmpty.textContent = w.noContact; }
    const timezone = validTimezone(trip.destination_timezone);
    const timezoneHint = document.getElementById('itineraryTimezone');
    if (timezoneHint) {
      timezoneHint.hidden = !timezone;
      let zoneName = timezone;
      if (timezone) {
        // A generic name remains accurate for future trips and vacations which
        // cross a daylight-saving change. Older engines retain the long-name
        // fallback rather than losing the destination time zone hint.
        try {
          zoneName = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'he-IL', {timeZone: timezone, timeZoneName: 'longGeneric', hour: 'numeric'}).formatToParts(new Date()).find(part => part.type === 'timeZoneName')?.value || timezone;
        } catch (_) {
          zoneName = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'he-IL', {timeZone: timezone, timeZoneName: 'long', hour: 'numeric'}).formatToParts(new Date()).find(part => part.type === 'timeZoneName')?.value || timezone;
        }
      }
      timezoneHint.textContent = timezone ? w.timezone(zoneName) : '';
    }
    renderTimeline(document.getElementById('timeline'), trip.itinerary, lang, {feedback: options.feedback, startDate: trip.start_date, endDate: trip.end_date, timezone, destination: trip.destination, coverImage: window.TripPresentation?.cover?.(trip)?.url || M.safeUrl(trip.cover_image_url)});
    renderUpNext(trip, lang, options.now);
    const documents = renderDocuments(document.getElementById('docs'), trip.documents, lang);
    const sections = {
      flightDetails: Boolean(trip.outbound_flight || trip.return_flight),
      hotelSection: Boolean(trip.hotel_name || M.safeUrl(trip.hotel_map)),
      documentsSection: Boolean(documents.total),
      tripExtraDetails: Boolean(trip.booking_number || welcome?.textContent)
    };
    Object.entries(sections).forEach(([id, hasContent]) => {
      const section = document.getElementById(id);
      if (section) section.hidden = !hasContent;
    });
    const homeDetails = document.getElementById('homeTripDetails');
    const hasDetails = sections.flightDetails || sections.hotelSection || sections.tripExtraDetails;
    const detailsEmpty = document.getElementById('homeTripDetailsEmpty');
    if (detailsEmpty) { detailsEmpty.hidden = hasDetails; detailsEmpty.textContent = w.emptyDetails; }
    if (homeDetails && !options.preview && location.hash === '#trip-details') homeDetails.open = true;
    const documentsEmpty = document.getElementById('documentsEmpty');
    if (documentsEmpty) { documentsEmpty.hidden = Boolean(documents.total); documentsEmpty.textContent = w.noDocs; }
    const tripFeedback = document.getElementById('tripFeedback');
    if (tripFeedback) {
      tripFeedback.replaceChildren();
      options.feedback?.mountTrip(tripFeedback);
    }

    const hero = page.querySelector('.hero');
    if (hero) {
      let image = hero.querySelector('.hero-photo');
      const decoded = M.decode(trip.itinerary);
      const cover = window.TripPresentation?.cover?.(trip) || {
        url: M.safeUrl(trip.cover_image_url) || (decoded.kind === 'structured' ? decoded.days.flatMap(day => day.activities).map(activity => M.safeUrl(activity.image_url)).find(Boolean) : ''),
        x: 50, y: 50
      };
      const photo = cover.url;
      if (photo) {
        if (!image) {
          image = document.createElement('img');
          image.className = 'hero-photo';
          image.alt = '';
          image.referrerPolicy = 'no-referrer';
          hero.prepend(image);
        }
        image.hidden = false;
        image.style.objectPosition = `${cover.x}% ${cover.y}%`;
        image.onerror = () => { image.hidden = true; hero.classList.remove('has-photo'); };
        hero.classList.add('has-photo');
        image.src = photo;
      } else {
        image?.remove();
        hero.classList.remove('has-photo');
      }
    }
    destinationGuides.get(page)?.destroy();
    const guideHost = document.getElementById('destinationGuide');
    if (guideHost && window.DestinationGuide) {
      destinationGuides.set(page, window.DestinationGuide.mount(guideHost, {trip, language: lang, active: false}));
    }
    renderNavigation(page, tripKey, options);
    window.ClientContentGuard?.setEnabled(page, !options.preview);
    window.PerfectToursInstall?.render({trip, language: lang, preview: Boolean(options.preview)});
  }

  function deactivate() {
    const page = document.getElementById('clientPage');
    if (page) destinationGuides.get(page)?.setActive(false);
  }
  window.addEventListener('pagehide', deactivate);
  window.addEventListener('pageshow', () => {
    const page = document.getElementById('clientPage');
    if (page && !page.classList.contains('hidden')) destinationGuides.get(page)?.setActive(navigationStates.get(page)?.active === 'destination');
  });
  window.ClientView = Object.freeze({render, renderTimeline, deactivate});
})();
