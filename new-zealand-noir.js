/* New Zealand — dark luxury concept. Standalone, read-only demo.
 * Synthetic data only: no Supabase, account, booking or feedback service. */
(() => {
  'use strict';
  const {trip, days, dayDates, places} = window.NZ_DEMO;
  const TZ = trip.destination_timezone;
  const acts = trip.itinerary;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

  /* Light fields: three blurred colour masses per mood, in place of photos. */
  const moods = {
    dusk:   ['#7a4a2c', '#3a2b4a', '#c08a52'],
    lake:   ['#1f4a5c', '#2b3d52', '#5a7f8a'],
    fiord:  ['#14382f', '#1c2f3d', '#3f6b63'],
    mirror: ['#2c4656', '#3c4a5a', '#7d93a0'],
    forest: ['#1e3a2a', '#2c3b2a', '#55704a'],
    road:   ['#2d3a40', '#3a3a34', '#66706a'],
    town:   ['#4a3522', '#3a2c26', '#8a6a44'],
    air:    ['#24384a', '#2e3442', '#6b8296'],
    gondola:['#203c50', '#2a2f40', '#5e7c90']
  };
  const light = (mood, {fade = true, live = false} = {}) => {
    const c = moods[mood] || moods.lake;
    const spots = [[62, 18, 90], [12, 52, 80], [70, 70, 60]];
    return `<div class="nz-light${fade ? ' fade' : ''}${live ? ' live' : ''}" aria-hidden="true">${spots.map(([x, y, s], i) =>
      `<i style="left:${x - s / 2}%;top:${y - s / 2}%;width:${s}%;height:${s * 1.1}%;background:${c[i]}"></i>`).join('')}</div>`;
  };

  /* Dates */
  const tzParts = (d, tz) => Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'}).formatToParts(d).map(p => [p.type, p.value]));
  const offset = (d, tz) => { const p = tzParts(d, tz); return Math.round((Date.UTC(+p.year, p.month - 1, +p.day, +p.hour % 24, +p.minute) - d.getTime()) / 60000); };
  const localNow = () => { const p = tzParts(new Date(), TZ); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; };
  const fmt = (iso, o) => new Intl.DateTimeFormat('he-IL', {timeZone: 'UTC', ...o}).format(new Date(iso + 'T12:00:00Z'));
  const dayNo = iso => dayDates.indexOf(iso) + 1;
  const dur = m => { if (!m) return ''; const h = Math.floor(m / 60), r = m % 60; if (!h) return `${r} דק׳`; const hs = h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : `${h} שעות`; return r ? `${hs} ו־${r} דק׳` : hs; };
  const until = () => { const p = tzParts(new Date(), TZ); const [y, m, d] = dayDates[0].split('-').map(Number); return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(+p.year, p.month - 1, +p.day)) / 86400000); };
  const clock = () => new Intl.DateTimeFormat('en-GB', {timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(new Date());
  const arrow = '<svg class="nz-go-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 6l-6 6 6 6"/></svg>';
  const pin = '<svg class="nz-go-icon" viewBox="0 0 24 24" aria-hidden="true" style="stroke:currentColor"><path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.4"/></svg>';

  /* Route sketch: hairline champagne paths on black. */
  const names = {queenstown: 'קווינסטאון', teanau: 'טה אנאו', milford: 'מילפורד סאונד', glenorchy: 'גלנורקי', arrowtown: 'אַרוֹוטאון', mirror: 'Mirror Lakes'};
  function map(only) {
    const W = 400, H = 280, pad = 40, k = Math.cos(45 * Math.PI / 180);
    const all = Object.values(places);
    const xs = all.map(p => p[1] * k), ys = all.map(p => p[0]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const sc = Math.min((W - pad * 2) / (x1 - x0), (H - pad * 2) / (y1 - y0));
    const ox = (W - (x1 - x0) * sc) / 2, oy = (H - (y1 - y0) * sc) / 2;
    const xy = key => [ox + (places[key][1] * k - x0) * sc, oy + (y1 - places[key][0]) * sc];
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="שרטוט מסלול">`;
    for (let i = 1; i <= 7; i++) s += `<circle cx="${W * .58}" cy="${H * .52}" r="${i * 26}" fill="none" stroke="#ede9e1" stroke-opacity=".035"/>`;
    const list = only ? [only] : [1, 2, 3, 4];
    for (const d of [1, 2, 3, 4]) {
      const stops = ['queenstown'];
      acts.filter(a => dayNo(a.day_date) === d && a.demo_place).forEach(a => { if (stops.at(-1) !== a.demo_place) stops.push(a.demo_place); });
      const pts = stops.map(xy);
      const on = list.includes(d);
      s += `<path d="${pts.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join(' ')}" fill="none" stroke="${on ? '#d4b98a' : '#ede9e1'}" stroke-opacity="${on ? (only ? 1 : .75) : .08}" stroke-width="${on && only ? 1.6 : 1}" ${on && !only && d % 2 === 0 ? 'stroke-dasharray="3 4"' : ''}/>`;
      if (on) pts.forEach(([x, y]) => { s += `<circle cx="${x}" cy="${y}" r="2.6" fill="#0b0c0e" stroke="#d4b98a" stroke-width="1.2"/>`; });
    }
    const labels = only ? [...new Set(['queenstown', ...acts.filter(a => dayNo(a.day_date) === only).map(a => a.demo_place)])].filter(n => names[n]) : ['queenstown', 'teanau', 'milford', 'glenorchy', 'arrowtown'];
    labels.forEach(n => { const [x, y] = xy(n); const left = n === 'arrowtown' || n === 'mirror'; s += `<text x="${x + (left ? -9 : 9)}" y="${y + (n === 'queenstown' ? 15 : -7)}" text-anchor="${left ? 'end' : 'start'}" font-size="11" letter-spacing="1" fill="#ede9e1" fill-opacity=".8" font-family="Heebo, system-ui, sans-serif" font-weight="300">${names[n]}</text>`; });
    return `<figure class="nz-map">${s}</svg><figcaption>מיקומים משוערים · לא לניווט</figcaption></figure>`;
  }

  /* Home */
  function home() {
    const u = until();
    const countLabel = u > 0 ? 'ימים ליציאה' : u > -4 ? 'בחופשה עכשיו' : 'החופשה הסתיימה';
    const now = localNow();
    const next = acts.find(a => `${a.day_date}T${a.time}` >= now) || acts.at(-1);
    const nextLabel = u > 0 ? 'הפעילות הראשונה' : 'הפעילות הבאה';
    $('.nz-view[data-view="home"]').innerHTML = `
      <div class="nz-hero">${light('dusk', {live: true})}
        <div class="nz-hero-inner nz-col">
          <div class="nz-kicker nz-rise">האי הדרומי · הצעת מסלול</div>
          <h1 class="nz-rise">ניו זילנד</h1>
          <p class="nz-hero-sub">קווינסטאון, פיורדלנד וגלנורקי</p>
          <div class="nz-hero-meta">
            <div class="nz-count">${u > 0 ? `<b>${u}</b>` : ''}<span>${countLabel}</span></div>
            <div class="dates">14 — 17 . 12 . 2026</div>
          </div>
        </div>
      </div>
      <div class="nz-col">
        <button type="button" class="nz-next" data-goto="${esc(next.activity_id)}">
          <span class="go">${arrow}</span>
          <small>${nextLabel}</small>
          <b>${esc(next.title)}</b>
          <span>${esc(fmt(next.day_date, {weekday: 'long', day: 'numeric', month: 'long'}))} · ${esc(next.time)}</span>
        </button>

        <section class="nz-block">
          <p class="nz-label">על המסע</p>
          <p class="nz-quote">ארבעה ימים בין אגם וואקטיפו, הפיורדים של מילפורד סאונד והרי גלנורקי, בקצב שמשאיר מקום לנוף.</p>
          <p>השעות הן הצעה לתכנון בלבד ולא אישור להזמנות.</p>
        </section>

        <section class="nz-block">
          <p class="nz-label">ארבעה פרקים</p>
          <ol class="nz-chapters">${days.map((d, i) => `<li><button type="button" data-day="${i + 1}">
            <span class="num">0${i + 1}</span>
            <span><span class="t">${esc(d.short)}</span><span class="s">${esc(d.theme)}</span></span>
            <span class="d">${esc(fmt(dayDates[i], {day: 'numeric', month: 'short'}))}</span>
          </button></li>`).join('')}</ol>
        </section>

        <section class="nz-block">
          <p class="nz-label">המסלול</p>
          ${map()}
        </section>

        <p class="nz-foot">חופשת הדגמה עם נתונים סינתטיים. השעות ומשכי הנסיעה משוערים; השייט, הרכבל, הלינה וההעברות טרם הוזמנו.</p>
      </div>`;
  }

  /* Itinerary */
  let day = 1;
  function itinerary() {
    const list = acts.filter(a => dayNo(a.day_date) === day);
    const d = days[day - 1];
    const mood = ['lake', 'fiord', 'mirror', 'gondola'][day - 1];
    $('.nz-view[data-view="itinerary"]').innerHTML = `
      <div class="nz-days"><div class="nz-col"><div class="nz-days-row" role="tablist" aria-label="ימי החופשה">
        ${dayDates.map((iso, i) => `<button type="button" role="tab" data-day="${i + 1}" aria-selected="${i + 1 === day}"><small>${esc(fmt(iso, {weekday: 'short'}))}</small><b>${esc(fmt(iso, {day: 'numeric'}))}</b></button>`).join('')}
      </div></div></div>
      <header class="nz-dayhero">${light(mood)}
        <div class="nz-col">
          <div class="k">פרק 0${day} · ${esc(fmt(dayDates[day - 1], {weekday: 'long', day: 'numeric', month: 'long'}))}</div>
          <h2>${esc(d.short)}</h2>
          <p>${esc(d.theme)} · ${list.length} עצירות</p>
        </div>
      </header>
      <div class="nz-col">
        ${map(day)}
        <ol class="nz-tl">${list.map(a => {
          const desc = a.demo_note ? a.description.slice(0, -a.demo_note.length).trim() : a.description;
          const leg = a.demo_travel ? `<li class="nz-leg">${esc(dur(a.demo_travel.minutes))} · ${esc(a.demo_travel.label)}</li>` : '';
          return leg + `<li class="nz-stop" id="${esc(a.activity_id)}">
            <button type="button" aria-expanded="false" aria-controls="${esc(a.activity_id)}-d">
              <time>${esc(a.time)}</time>
              <span><h3>${esc(a.title)}</h3><span class="nz-meta"><span>${esc(dur(a.duration_minutes))}</span>${a.reservation_status === 'not_booked' ? '<span class="pending">טרם הוזמן</span>' : ''}</span></span>
              <span class="nz-plus" aria-hidden="true"></span>
            </button>
            <div class="nz-detail" id="${esc(a.activity_id)}-d"><div>
              <p>${esc(desc)}</p>
              ${a.demo_note ? `<div class="nz-note">${esc(a.demo_note)}</div>` : ''}
              <div class="nz-addr">${esc(a.address)}</div>
              <div class="nz-actions">
                <a class="nz-btn solid" href="${esc(a.map_url)}" target="_blank" rel="noopener noreferrer">${pin}ניווט</a>
                <button type="button" class="nz-btn" data-req>בקשת שינוי</button>
              </div>
              <form class="nz-req" hidden>
                <label for="${esc(a.activity_id)}-r">מה תרצו לשנות?</label>
                <textarea id="${esc(a.activity_id)}-r" placeholder="למשל: נעדיף להתחיל מאוחר יותר"></textarea>
                <button type="submit" class="nz-btn">הדגמת שליחה</button>
                <output aria-live="polite"></output>
              </form>
            </div></div>
          </li>`;
        }).join('')}</ol>
        <p class="nz-foot">השעות לפי שעון ניו זילנד ומשוערות. בקשות שינוי בדף הזה מודגמות על המסך בלבד ולא נשלחות לסוכן.</p>
      </div>`;
    $('.nz-view[data-view="itinerary"]').querySelectorAll('.nz-detail').forEach(el => { el.inert = true; });
  }

  /* Destination */
  let guide = null;
  function destination() {
    const now = new Date();
    const diff = Math.round((offset(now, TZ) - offset(now, 'Asia/Jerusalem')) / 60);
    const weekday = new Intl.DateTimeFormat('he-IL', {timeZone: TZ, weekday: 'long'}).format(now);
    $('.nz-view[data-view="destination"]').innerHTML = `
      <header class="nz-dest-hero">${light('fiord')}
        <div class="nz-col"><div class="nz-kicker">היעד</div><h2>ניו זילנד</h2><div class="alt">AOTEAROA</div></div>
      </header>
      <div class="nz-col">
        <div class="nz-clock"><span><em>קווינסטאון, עכשיו</em>${esc(weekday)} · ${diff >= 0 ? `${diff} שעות לפני ישראל` : `${-diff} שעות אחרי ישראל`}</span><b data-clock>${clock()}</b></div>
        <dl class="nz-facts">
          <div><dt>מטבע</dt><dd>דולר ניו זילנדי<small>NZD</small></dd></div>
          <div><dt>עונה בדצמבר</dt><dd>קיץ<small>ימים ארוכים ושקיעה מאוחרת</small></dd></div>
          <div><dt>שפות</dt><dd>אנגלית ומאורית<small>וגם שפת הסימנים של ניו זילנד</small></dd></div>
          <div><dt>נהיגה</dt><dd>בצד שמאל<small>הגה בצד ימין</small></dd></div>
          <div><dt>חירום</dt><dd>111<small>משטרה, אמבולנס וכיבוי</small></dd></div>
          <div><dt>חשמל</dt><dd>Type I<small>230V · נדרש מתאם</small></dd></div>
        </dl>
        <button type="button" class="nz-btn nz-guide-btn" data-guide aria-expanded="false">המדריך המלא ו״מדברים מקומית״ <span>+</span></button>
        <div class="nz-guide" id="nzGuide" hidden></div>
        <p class="nz-foot">מידע כללי לנוחות בלבד. יש לאמת דרישות כניסה, ויזה ומצב דרכים מול המקורות הרשמיים לפני הנסיעה.</p>
      </div>`;
    guide?.destroy?.();
    guide = null;
  }

  /* Shell */
  const views = {home, itinerary, destination};
  let tick = null;
  function show(name, {scroll = true} = {}) {
    if (!views[name]) name = 'home';
    document.querySelectorAll('.nz-view').forEach(v => { v.hidden = v.dataset.view !== name; });
    document.querySelectorAll('.nz-nav button').forEach(b => { if (b.dataset.tab === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $('#nz').dataset.view = name;
    views[name]();
    clearInterval(tick);
    if (name === 'destination') tick = setInterval(() => { const el = $('[data-clock]'); if (el) el.textContent = clock(); }, 20000);
    if (scroll) window.scrollTo({top: 0});
    if (location.hash.slice(1) !== name) history.replaceState(null, '', '#' + name);
  }
  const toggleStop = (stop, open = !stop.classList.contains('open')) => {
    stop.classList.toggle('open', open);
    stop.querySelector(':scope > button').setAttribute('aria-expanded', String(open));
    stop.querySelector('.nz-detail').inert = !open;
  };

  document.addEventListener('click', e => {
    const t = e.target;
    const tab = t.closest('.nz-nav button'); if (tab) return show(tab.dataset.tab);
    const go = t.closest('[data-goto]');
    if (go) {
      const a = acts.find(x => x.activity_id === go.dataset.goto); if (!a) return;
      day = dayNo(a.day_date); show('itinerary');
      const stop = document.getElementById(a.activity_id); if (stop) { toggleStop(stop, true); stop.scrollIntoView({block: 'center'}); }
      return;
    }
    const db = t.closest('[data-day]');
    if (db) { const inTabs = !!db.closest('.nz-days'); day = +db.dataset.day; show('itinerary', {scroll: !inTabs}); if (inTabs) $('.nz-days [aria-selected="true"]')?.focus(); return; }
    const head = t.closest('.nz-stop > button'); if (head) return toggleStop(head.parentElement);
    const rq = t.closest('[data-req]');
    if (rq) { const f = rq.closest('.nz-detail').querySelector('.nz-req'); f.hidden = !f.hidden; if (!f.hidden) f.querySelector('textarea').focus(); return; }
    const g = t.closest('[data-guide]');
    if (g) {
      const host = $('#nzGuide'), open = host.hidden;
      host.hidden = !open; g.setAttribute('aria-expanded', String(open)); g.querySelector('span').textContent = open ? '−' : '+';
      if (open && !guide && window.DestinationGuide) guide = window.DestinationGuide.mount(host, {trip, language: 'he', active: true});
      guide?.setActive?.(open);
    }
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest('.nz-req'); if (!f) return;
    e.preventDefault();
    f.querySelector('output').textContent = f.querySelector('textarea').value.trim() ? 'הבקשה הודגמה על המסך בלבד. לא נשלח מידע לסוכן.' : 'כתבו מה תרצו לשנות לפני השליחה.';
  });
  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (views[h] && $('#nz').dataset.view !== h) show(h); });
  show(views[location.hash.slice(1)] ? location.hash.slice(1) : 'home', {scroll: false});
})();
