/* New Zealand travel journal — standalone, read-only demo.
 * Synthetic data only: no Supabase, account, booking or feedback service. */
(() => {
  'use strict';
  const {trip, days, dayDates, places} = window.NZ_DEMO;
  const TZ = trip.destination_timezone;
  const acts = trip.itinerary;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const $ = (sel, root = document) => root.querySelector(sel);

  /* ---------- Illustrated scenes (inline SVG, no external images) ---------- */
  const palettes = {
    lake:    {sky: ['#8fb8cc', '#e9f0ea'], m: ['#9bb3bb', '#6d8a95', '#3f5c68'], water: '#4d7d8c', snow: true},
    mirror:  {sky: ['#a9c6d3', '#eef3ee'], m: ['#a7bcc0', '#77939b', '#47646d'], water: '#6f97a3', snow: true, mirror: true},
    fiord:   {sky: ['#7f99a6', '#d5e0df'], m: ['#7d939a', '#4a6269', '#23393f'], water: '#21404a', steep: true, fall: true},
    forest:  {sky: ['#b8d2c3', '#eef3e9'], m: ['#9fbfa7', '#6f9a7a', '#4b7a5d'], water: '#5c8c86', trees: true},
    dusk:    {sky: ['#3b3a63', '#f0b27a'], m: ['#6b5b7d', '#4a4163', '#2c2944'], water: '#433d5e', sun: '#ffd59a'},
    road:    {sky: ['#9cc0d0', '#f0f2e6'], m: ['#a3b7b5', '#7b9693', '#55716c'], ground: '#c9c29a', road: true, snow: true},
    town:    {sky: ['#a6c4d4', '#f3efe4'], m: ['#b2bfb3', '#899c8c', '#5f7766'], ground: '#d9c79a', town: true},
    air:     {sky: ['#6fa3c4', '#e6f0f2'], m: ['#b6c6cb', '#8aa1a8', '#5f7b85'], ground: '#8fa98f', plane: true, snow: true},
    gondola: {sky: ['#7fb0c9', '#eaf2ef'], m: ['#9fb4b9', '#6a8892', '#3d5a66'], water: '#4b7a8a', cable: true, snow: true}
  };
  let uid = 0;
  const rand = seed => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const ridge = (r, base, amp, peaks, w, steep) => {
    const pts = [[0, 240], [0, base]];
    const n = peaks * 2;
    for (let i = 1; i <= n; i++) {
      const x = (w / n) * i + (r() - .5) * (w / n) * .5;
      const up = i % 2 === 1;
      const y = up ? base - amp * (.55 + r() * .45) * (steep ? 1.35 : 1) : base - amp * r() * .25;
      pts.push([Math.round(x), Math.round(y)]);
    }
    pts.push([w, base], [w, 240]);
    return pts;
  };
  const poly = pts => pts.map(p => p.join(',')).join(' ');
  function scene(kind, seed = 7, {cover = false} = {}) {
    const p = palettes[kind] || palettes.lake;
    const r = rand(seed * 9973 + 11);
    const id = 'nzs' + (++uid);
    const W = 400, H = 240;
    const horizon = p.water ? 168 : 190;
    const layers = [
      ridge(r, horizon - 20, 70, 3, W, p.steep),
      ridge(r, horizon - 6, 58, 4, W, p.steep),
      ridge(r, horizon + 4, 42, 5, W, p.steep)
    ];
    let s = `<svg class="nzj-scene" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.sky[0]}"/><stop offset="1" stop-color="${p.sky[1]}"/></linearGradient>
      <linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.water || p.ground || '#888'}" stop-opacity=".85"/><stop offset="1" stop-color="${p.water || p.ground || '#888'}"/></linearGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#${id}s)"/>`;
    if (p.sun) s += `<circle cx="${120 + r() * 160}" cy="${horizon - 52}" r="${cover ? 26 : 22}" fill="${p.sun}" opacity=".95"/>`;
    else s += `<circle cx="${60 + r() * 280}" cy="${40 + r() * 20}" r="16" fill="#fff" opacity=".55"/>`;
    // soft clouds
    for (let i = 0; i < 3; i++) {
      const cx = r() * W, cy = 30 + r() * 50, cw = 40 + r() * 50;
      s += `<g class="drift" opacity=".55" fill="#fff"><ellipse cx="${cx}" cy="${cy}" rx="${cw}" ry="7"/><ellipse cx="${cx + cw * .3}" cy="${cy - 5}" rx="${cw * .45}" ry="8"/></g>`;
    }
    layers.forEach((pts, i) => {
      s += `<polygon points="${poly(pts)}" fill="${p.m[i]}"/>`;
      if (p.snow && i === 0) {
        const caps = pts.filter(([, y], k) => k > 1 && y < horizon - 60);
        caps.forEach(([x, y]) => { s += `<polygon points="${x - 11},${y + 14} ${x},${y} ${x + 11},${y + 14} ${x + 4},${y + 11} ${x - 3},${y + 15}" fill="#f7fafb" opacity=".92"/>`; });
      }
    });
    if (p.fall) s += `<rect x="${250 + r() * 40}" y="${horizon - 70}" width="3" height="66" fill="#e9f3f4" opacity=".8"/><rect x="${110 + r() * 30}" y="${horizon - 52}" width="2" height="48" fill="#e9f3f4" opacity=".65"/>`;
    if (p.trees) {
      for (let i = 0; i < 26; i++) {
        const x = r() * W, y = horizon + 2 + r() * 40, h = 18 + r() * 22;
        s += `<polygon points="${x - h * .28},${y} ${x},${y - h} ${x + h * .28},${y}" fill="${i % 3 ? '#2f6b4f' : '#24563f'}"/>`;
      }
    }
    if (p.water) {
      s += `<rect y="${horizon}" width="${W}" height="${H - horizon}" fill="url(#${id}w)"/>`;
      if (p.mirror) {
        const ref = layers[2].map(([x, y]) => [x, horizon + (horizon - y) * .6]);
        s += `<polygon points="${poly(ref.filter(([, y]) => y >= horizon).concat([[W, horizon], [0, horizon]]))}" fill="${p.m[2]}" opacity=".35"/>`;
      }
      for (let i = 0; i < 6; i++) s += `<rect x="${r() * W}" y="${horizon + 8 + r() * 50}" width="${20 + r() * 50}" height="1.5" rx="1" fill="#fff" opacity=".35"/>`;
      if (kind === 'fiord') s += `<path d="M150 ${horizon + 36} l46 0 l-6 7 l-36 0 z" fill="#f4f1ea"/><rect x="164" y="${horizon + 27}" width="16" height="9" fill="#f4f1ea"/>`;
    } else {
      s += `<rect y="${horizon}" width="${W}" height="${H - horizon}" fill="${p.ground}"/>`;
    }
    if (p.road) s += `<path d="M200 ${H} C 190 ${H - 20}, 250 ${horizon + 30}, 220 ${horizon + 6} S 200 ${horizon}, 206 ${horizon}" stroke="#5d6469" stroke-width="14" fill="none" opacity=".75"/><path d="M200 ${H} C 190 ${H - 20}, 250 ${horizon + 30}, 220 ${horizon + 6} S 200 ${horizon}, 206 ${horizon}" stroke="#f1e6c6" stroke-width="1.5" stroke-dasharray="6 6" fill="none"/>`;
    if (p.town) {
      for (let i = 0; i < 7; i++) {
        const x = 40 + i * 48 + r() * 10, w = 30 + r() * 10, h = 18 + r() * 14, y = horizon + 26;
        const c = ['#f4efe4', '#e8d9b8', '#d5e1df', '#efe2d0'][i % 4];
        s += `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" fill="${c}"/><polygon points="${x - 3},${y - h} ${x + w / 2},${y - h - 12} ${x + w + 3},${y - h}" fill="#8c4f3a"/><rect x="${x + w / 2 - 4}" y="${y - 10}" width="8" height="10" fill="#5b4a3a"/>`;
      }
      s += `<rect y="${horizon + 26}" width="${W}" height="${H}" fill="#cdb98a"/>`;
    }
    if (p.plane) s += `<g transform="translate(${230 + r() * 60} ${50 + r() * 20}) rotate(-12)" fill="#fff"><rect x="-26" y="-3" width="52" height="6" rx="3"/><polygon points="-4,-2 10,-2 -6,-20 -12,-20"/><polygon points="-4,2 10,2 -6,20 -12,20"/><polygon points="-26,-2 -20,-2 -26,-11 -30,-11"/></g><path d="M40 120 Q 160 60 ${230} 70" stroke="#fff" stroke-width="1.2" stroke-dasharray="3 5" fill="none" opacity=".8"/>`;
    if (p.cable) s += `<line x1="0" y1="${horizon - 10}" x2="${W}" y2="40" stroke="#2b3b41" stroke-width="1.4"/><g transform="translate(250 ${horizon - 10 - (horizon - 50) * .62})"><line x1="0" y1="-8" x2="0" y2="0" stroke="#2b3b41" stroke-width="1.5"/><rect x="-11" y="0" width="22" height="17" rx="4" fill="#c49a4a"/><rect x="-7" y="4" width="14" height="6" rx="1.5" fill="#f3e7cc"/></g>`;
    return s + '</svg>';
  }

  /* ---------- Dates and times ---------- */
  const tzParts = (date, tz) => Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'}).formatToParts(date).map(p => [p.type, p.value]));
  const offsetMinutes = (date, tz) => { const p = tzParts(date, tz); return Math.round((Date.UTC(+p.year, p.month - 1, +p.day, +p.hour % 24, +p.minute) - date.getTime()) / 60000); };
  const localNow = () => { const p = tzParts(new Date(), TZ); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; };
  const parseDay = iso => new Date(iso + 'T12:00:00Z');
  const fmtDay = (iso, opts) => new Intl.DateTimeFormat('he-IL', {timeZone: 'UTC', ...opts}).format(parseDay(iso));
  const dayNumber = iso => dayDates.indexOf(iso) + 1;
  const durationLabel = min => {
    if (!min) return '';
    const h = Math.floor(min / 60), m = min % 60;
    if (!h) return `${m} דק׳`;
    const hours = h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : `${h} שעות`;
    return m ? `${hours} ו־${m} דק׳` : hours;
  };
  const daysUntilStart = () => {
    const p = tzParts(new Date(), TZ);
    const today = Date.UTC(+p.year, p.month - 1, +p.day);
    const start = Date.UTC(...dayDates[0].split('-').map((v, i) => i === 1 ? v - 1 : +v));
    return Math.round((start - today) / 86400000);
  };
  function nextActivity() {
    const now = localNow();
    const upcoming = acts.find(a => `${a.day_date}T${a.time}` >= now);
    return {activity: upcoming || acts[acts.length - 1], finished: !upcoming};
  }

  /* ---------- Route sketch ---------- */
  const dayColors = ['#c49a4a', '#1d4456', '#2f6b4f', '#a8582a'];
  const placeNames = {queenstown: 'קווינסטאון', teanau: 'טה אנאו', milford: 'מילפורד סאונד', glenorchy: 'גלנורקי', arrowtown: 'אַרוֹוטאון', mirror: 'Mirror Lakes'};
  function routeMap(dayFilter) {
    const W = 400, H = 260, pad = 34;
    const list = Object.values(places);
    const lats = list.map(p => p[0]), lons = list.map(p => p[1]);
    const k = Math.cos(45 * Math.PI / 180);
    const minX = Math.min(...lons) * k, maxX = Math.max(...lons) * k, minY = Math.min(...lats), maxY = Math.max(...lats);
    const scale = Math.min((W - pad * 2) / (maxX - minX), (H - pad * 2) / (maxY - minY));
    const offX = (W - (maxX - minX) * scale) / 2, offY = (H - (maxY - minY) * scale) / 2;
    const xy = key => { const [lat, lon] = places[key]; return [offX + (lon * k - minX) * scale, offY + (maxY - lat) * scale]; };
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="שרטוט מסלול החופשה">`;
    for (let i = 1; i < 6; i++) s += `<ellipse cx="${W * .55}" cy="${H * .55}" rx="${i * 42}" ry="${i * 26}" fill="none" stroke="#fff" stroke-opacity=".5"/>`;
    const shown = dayFilter ? [dayFilter] : [1, 2, 3, 4];
    shown.forEach(d => {
      const stops = ['queenstown'];
      acts.filter(a => dayNumber(a.day_date) === d && a.demo_place).forEach(a => { if (stops[stops.length - 1] !== a.demo_place) stops.push(a.demo_place); });
      const path = stops.map(xy);
      const dpath = path.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join(' ');
      s += `<path d="${dpath}" fill="none" stroke="${dayColors[d - 1]}" stroke-width="${dayFilter ? 4 : 3}" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>`;
      path.forEach(([x, y]) => { s += `<circle cx="${x}" cy="${y}" r="${dayFilter ? 5 : 4}" fill="#fff" stroke="${dayColors[d - 1]}" stroke-width="2.5"/>`; });
    });
    const labelled = dayFilter
      ? [...new Set(['queenstown', ...acts.filter(a => dayNumber(a.day_date) === dayFilter).map(a => a.demo_place)])].filter(kk => placeNames[kk])
      : ['queenstown', 'teanau', 'milford', 'glenorchy', 'arrowtown'];
    labelled.forEach(key => {
      const [x, y] = xy(key);
      const dx = key === 'arrowtown' ? -8 : key === 'mirror' ? -8 : 8;
      const anchor = dx > 0 ? 'start' : 'end';
      s += `<text x="${x + dx}" y="${y + (key === 'queenstown' ? 16 : -8)}" font-size="13" font-weight="600" fill="#142630" text-anchor="${anchor}" paint-order="stroke" stroke="#eaf1ef" stroke-width="4" font-family="Heebo, system-ui, sans-serif">${placeNames[key]}</text>`;
    });
    return `<figure class="nzj-map">${s}</svg><figcaption>שרטוט לפי מיקומים משוערים · לא לניווט</figcaption></figure>`;
  }

  const icon = {
    car: '<svg viewBox="0 0 24 24"><path d="M5 16V11l2-5h10l2 5v5M3 16h18M7 19v-3M17 19v-3"/></svg>',
    walk: '<svg viewBox="0 0 24 24"><circle cx="13" cy="4" r="2"/><path d="M11 21l2-6-3-3 1-5 4 4h3M8 12l-2 3"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>',
    arrow: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
    chev: '<svg class="chev" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>'
  };

  /* ---------- Home ---------- */
  function renderHome() {
    const until = daysUntilStart();
    const countdown = until > 1 ? `בעוד <strong>${until}</strong> ימים` : until === 1 ? 'יוצאים <strong>מחר</strong>' : until > -4 ? '<strong>החופשה מתקיימת עכשיו</strong>' : 'החופשה הסתיימה';
    const {activity: next, finished} = nextActivity();
    const nextLabel = finished ? 'הפעילות האחרונה' : until > 0 ? 'הפעילות הראשונה' : 'הפעילות הבאה';
    const range = `${fmtDay(dayDates[0], {day: 'numeric'})}–${fmtDay(dayDates[3], {day: 'numeric', month: 'long', year: 'numeric'})}`;
    $('#view-home').innerHTML = `
      <div class="nzj-cover">${scene('dusk', 3, {cover: true})}
        <div class="nzj-cover-inner nzj-col">
          <div class="nzj-eyebrow">הצעת מסלול · האי הדרומי</div>
          <h1>ניו זילנד</h1>
          <p class="nzj-cover-sub">קווינסטאון, פיורדלנד וגלנורקי</p>
          <div class="nzj-chips">
            <span class="nzj-chip-glass">${esc(range)}</span>
            <span class="nzj-chip-glass">${countdown}</span>
          </div>
        </div>
      </div>
      <div class="nzj-col">
        <button type="button" class="nzj-next" data-goto="${esc(next.activity_id)}">
          <span class="nzj-thumb" style="border-radius:16px;overflow:hidden">${scene(next.demo_scene, 5)}</span>
          <span><small>${nextLabel}</small><b>${esc(next.title)}</b>
          <span class="when">${esc(fmtDay(next.day_date, {weekday: 'long', day: 'numeric', month: 'short'}))} · ${esc(next.time)}</span></span>
          <span class="arrow">${icon.arrow}</span>
        </button>

        <section class="nzj-section">
          <p class="nzj-welcome">${esc(trip.welcome_message)}</p>
          <div class="nzj-facts">
            <div><b>4</b><span>ימים</span></div>
            <div><b>${acts.length}</b><span>עצירות</span></div>
            <div><b>3</b><span>אזורים</span></div>
          </div>
        </section>

        <section class="nzj-section">
          <h2>המסלול על המפה</h2>
          <p class="lead">כל יום בצבע משלו, יוצאים וחוזרים לקווינסטאון.</p>
          ${routeMap()}
          <div class="nzj-legend">${days.map((d, i) => `<span><i style="background:${dayColors[i]}"></i>יום ${i + 1} · ${esc(d.short)}</span>`).join('')}</div>
        </section>

        <section class="nzj-section">
          <h2>ארבעה ימים במבט אחד</h2>
          <p class="lead">החליקו לצדדים והקישו על יום כדי לפתוח אותו.</p>
          <div class="nzj-days">${days.map((d, i) => {
            const first = acts.find(a => dayNumber(a.day_date) === i + 1);
            const count = acts.filter(a => dayNumber(a.day_date) === i + 1).length;
            const art = ['lake', 'fiord', 'mirror', 'gondola'][i];
            return `<button type="button" class="nzj-day-card" data-day="${i + 1}">
              <div class="art">${scene(art, 20 + i)}<span>${esc(fmtDay(dayDates[i], {weekday: 'short', day: 'numeric', month: 'short'}))}</span></div>
              <div class="txt"><b>${esc(d.short)}</b><small>${esc(d.theme)} · ${count} עצירות · יציאה <bdi>${esc(first.time)}</bdi></small></div>
            </button>`;
          }).join('')}</div>
        </section>

        <p class="nzj-notice">חופשת הדגמה עם נתונים סינתטיים. השעות ומשכי הנסיעה משוערים, והשייט, הרכבל, הלינה וההעברות טרם הוזמנו.</p>
      </div>`;
  }

  /* ---------- Itinerary ---------- */
  let currentDay = 1;
  function renderItinerary() {
    const list = acts.filter(a => dayNumber(a.day_date) === currentDay);
    const total = list.reduce((sum, a) => sum + (a.demo_travel?.minutes || 0) + (a.duration_minutes || 0), 0);
    const d = days[currentDay - 1];
    $('#view-itinerary').innerHTML = `
      <div class="nzj-pills-wrap"><div class="nzj-col"><div class="nzj-pills" role="tablist" aria-label="ימי החופשה">
        ${dayDates.map((iso, i) => `<button type="button" role="tab" class="nzj-pill" data-day="${i + 1}" aria-selected="${i + 1 === currentDay}">
          <small>${esc(fmtDay(iso, {weekday: 'short'}))}</small><b>${esc(fmtDay(iso, {day: 'numeric'}))}</b></button>`).join('')}
      </div></div></div>
      <div class="nzj-col">
        <header class="nzj-dayhead">
          <div class="kicker">יום ${currentDay} מתוך 4 · ${esc(fmtDay(dayDates[currentDay - 1], {weekday: 'long', day: 'numeric', month: 'long'}))}</div>
          <h2>${esc(d.short)}</h2>
          <p>${esc(d.theme)} · ${list.length} עצירות · כ־${esc(durationLabel(Math.round(total / 30) * 30))} של פעילות ונסיעה</p>
          <div class="nzj-daymap">${routeMap(currentDay)}</div>
        </header>
        <ol class="nzj-timeline">
          ${list.map(a => {
            const leg = a.demo_travel ? `<li class="nzj-leg" aria-label="מעבר"><div class="rail"><span></span></div><div class="info">${icon[a.demo_travel.mode] || icon.car}<span>${esc(durationLabel(a.demo_travel.minutes))} · ${esc(a.demo_travel.label)}</span></div></li>` : '';
            const desc = a.demo_note ? a.description.slice(0, a.description.length - a.demo_note.length).trim() : a.description;
            return leg + `<li class="nzj-stop" id="${esc(a.activity_id)}">
              <div class="rail"><span class="dot"></span><time>${esc(a.time)}</time></div>
              <article class="nzj-card">
                <button type="button" aria-expanded="false" aria-controls="${esc(a.activity_id)}-body">
                  <span class="nzj-thumb">${scene(a.demo_scene, a.activity_id.length * 3 + a.time.charCodeAt(1))}</span>
                  <span><h3>${esc(a.title)}</h3><span class="nzj-tags">
                    <span class="nzj-tag">${esc(durationLabel(a.duration_minutes))}</span>
                    ${a.reservation_status === 'not_booked' ? '<span class="nzj-tag warn">טרם הוזמן</span>' : ''}
                  </span></span>
                  ${icon.chev}
                </button>
                <div class="nzj-body" id="${esc(a.activity_id)}-body" hidden>
                  <p>${esc(desc)}</p>
                  ${a.demo_note ? `<div class="nzj-callout">${esc(a.demo_note)}</div>` : ''}
                  <div class="nzj-addr">${esc(a.address)}</div>
                  <div class="nzj-actions">
                    <a class="nzj-btn primary" href="${esc(a.map_url)}" target="_blank" rel="noopener noreferrer">${icon.pin}ניווט</a>
                    <button type="button" class="nzj-btn" data-request-toggle>בקשת שינוי</button>
                  </div>
                  <form class="nzj-request" hidden>
                    <label for="${esc(a.activity_id)}-req">מה תרצו לשנות?</label>
                    <textarea id="${esc(a.activity_id)}-req" placeholder="למשל: נעדיף להתחיל מאוחר יותר"></textarea>
                    <button type="submit" class="nzj-btn">הדגמת שליחה</button>
                    <output aria-live="polite"></output>
                  </form>
                </div>
              </article>
            </li>`;
          }).join('')}
        </ol>
        <p class="nzj-notice">כל השעות משוערות ומוצגות לפי שעון ניו זילנד. בקשות שינוי בדף הזה מודגמות על המסך בלבד ולא נשלחות לסוכן.</p>
      </div>`;
  }

  /* ---------- Destination ---------- */
  let guide = null;
  function renderDestination() {
    const now = new Date();
    const time = new Intl.DateTimeFormat('he-IL', {timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(now);
    const weekday = new Intl.DateTimeFormat('he-IL', {timeZone: TZ, weekday: 'long'}).format(now);
    const diff = Math.round((offsetMinutes(now, TZ) - offsetMinutes(now, 'Asia/Jerusalem')) / 60);
    $('#view-destination').innerHTML = `<div class="nzj-col">
      <header class="nzj-dest-head"><h2>ניו זילנד</h2><p>Aotearoa · האי הדרומי</p></header>
      <div class="nzj-bento">
        <div class="nzj-tile dark wide"><small>השעה עכשיו בקווינסטאון</small><b class="big" data-clock>${esc(time)}</b>
          <p>${esc(weekday)} · ${diff >= 0 ? `${diff} שעות לפני ישראל` : `${-diff} שעות אחרי ישראל`}</p></div>
        <div class="nzj-tile"><small>מטבע</small><b>דולר ניו זילנדי</b><p>NZD</p></div>
        <div class="nzj-tile"><small>עונה בדצמבר</small><b>קיץ</b><p>ימים ארוכים, השקיעה מאוחרת בערב</p></div>
        <div class="nzj-tile"><small>שפות רשמיות</small><b>אנגלית ומאורית</b><p>וגם שפת הסימנים של ניו זילנד</p></div>
        <div class="nzj-tile"><small>נהיגה</small><b>בצד שמאל</b><p>הגה בצד ימין של הרכב</p></div>
        <div class="nzj-tile"><small>חירום</small><b>111</b><p>משטרה, אמבולנס וכיבוי</p></div>
        <div class="nzj-tile"><small>חשמל</small><b>שקע Type I</b><p>230V · נדרש מתאם</p></div>
        <div class="nzj-tile wide"><small>עיר הבירה</small><b>ולינגטון</b><p>באי הצפוני. המסלול הזה מתרכז באי הדרומי.</p></div>
      </div>
      <p class="nzj-source">מידע כללי לנוחות בלבד. יש לאמת דרישות כניסה, ויזה ומצב דרכים מול המקורות הרשמיים לפני הנסיעה.</p>
      <button type="button" class="nzj-btn nzj-guide-toggle" data-guide-toggle aria-expanded="false">המדריך המלא ו״מדברים מקומית״</button>
      <div class="nzj-guide" id="nzjGuide" hidden></div>
    </div>`;
    guide?.destroy?.();
    guide = null;
  }

  /* ---------- Shell ---------- */
  const views = {home: renderHome, itinerary: renderItinerary, destination: renderDestination};
  let clock = null;
  function show(name, {scroll = true} = {}) {
    if (!views[name]) name = 'home';
    document.querySelectorAll('.nzj-view').forEach(v => { v.hidden = v.dataset.view !== name; });
    document.querySelectorAll('.nzj-nav button').forEach(b => {
      if (b.dataset.tab === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $('#nzj').dataset.view = name;
    views[name]();
    clearInterval(clock);
    if (name === 'destination') clock = setInterval(() => {
      const el = $('[data-clock]');
      if (el) el.textContent = new Intl.DateTimeFormat('he-IL', {timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(new Date());
    }, 30000);
    if (scroll) window.scrollTo({top: 0});
    if (location.hash.slice(1) !== name) history.replaceState(null, '', '#' + name);
  }
  function openActivity(id) {
    const act = acts.find(a => a.activity_id === id);
    if (!act) return;
    currentDay = dayNumber(act.day_date);
    show('itinerary');
    const stop = document.getElementById(id);
    stop?.querySelector('.nzj-card > button')?.click();
    stop?.scrollIntoView({block: 'center'});
  }

  document.addEventListener('click', event => {
    const t = event.target;
    const tab = t.closest('.nzj-nav button');
    if (tab) return show(tab.dataset.tab);
    const go = t.closest('[data-goto]');
    if (go) return openActivity(go.dataset.goto);
    const dayBtn = t.closest('[data-day]');
    if (dayBtn) { currentDay = +dayBtn.dataset.day; return show('itinerary', {scroll: !dayBtn.classList.contains('nzj-pill')}); }
    const head = t.closest('.nzj-card > button');
    if (head) {
      const card = head.parentElement, body = card.querySelector('.nzj-body');
      const open = body.hidden;
      body.hidden = !open;
      card.classList.toggle('open', open);
      head.setAttribute('aria-expanded', String(open));
      return;
    }
    const req = t.closest('[data-request-toggle]');
    if (req) { const form = req.closest('.nzj-body').querySelector('.nzj-request'); form.hidden = !form.hidden; if (!form.hidden) form.querySelector('textarea').focus(); return; }
    const gt = t.closest('[data-guide-toggle]');
    if (gt) {
      const host = $('#nzjGuide');
      const open = host.hidden;
      host.hidden = !open;
      gt.setAttribute('aria-expanded', String(open));
      if (open && !guide && window.DestinationGuide) guide = window.DestinationGuide.mount(host, {trip, language: 'he', active: true});
      guide?.setActive?.(open);
      if (open) host.scrollIntoView({behavior: 'smooth', block: 'start'});
    }
  });
  document.addEventListener('submit', event => {
    const form = event.target.closest('.nzj-request');
    if (!form) return;
    event.preventDefault();
    const value = form.querySelector('textarea').value.trim();
    form.querySelector('output').textContent = value ? 'הבקשה הודגמה על המסך בלבד. לא נשלח מידע לסוכן.' : 'כתבו מה תרצו לשנות לפני השליחה.';
  });
  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (views[h] && $('#nzj').dataset.view !== h) show(h); });

  show(views[location.hash.slice(1)] ? location.hash.slice(1) : 'home', {scroll: false});
})();
