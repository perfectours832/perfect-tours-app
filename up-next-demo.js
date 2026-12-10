/* Preview-only demo of the home "up next" card. Synthetic trip, no Supabase, no customer data. */
(() => {
  'use strict';

  const ZONE = 'Europe/Athens';
  const pad = n => String(n).padStart(2, '0');
  const clock = () => window.TripToday.clock(new Date(), ZONE);
  const shift = (date, days) => {
    const [y, m, d] = date.split('-').map(Number);
    const value = new Date(Date.UTC(y, m - 1, d + days));
    return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
  };
  // Times relative to "now" in Athens, rounded to 5 minutes and kept inside the day.
  const at = (minutes, offset) => {
    const value = Math.max(0, Math.min(23 * 60 + 55, Math.round((minutes + offset) / 5) * 5));
    return `${pad(Math.floor(value / 60))}:${pad(value % 60)}`;
  };
  const maps = place => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

  function buildTrip(mode) {
    const {date: today, minutes} = clock();
    const start = mode === 'before' ? shift(today, 5) : shift(today, -1);
    const day = n => shift(start, n - 1);
    const row = (n, id, time, title, description, place) => ({
      activity_id: `demo-${id}`, day_id: `demo-day-${n}`, day: `יום ${n}`, day_date: day(n),
      time, title, description, duration_minutes: '', address: place || '',
      map_url: place ? maps(place) : '', image_url: '', document_url: '',
      ticket_purchased: false, entry_time: '', reservation_status: ''
    });
    const todayTimes = mode === 'done'
      ? [at(minutes, -300), at(minutes, -180), at(minutes, -60)]
      : mode === 'before' ? ['09:00', '10:00', '13:30']
      : [at(minutes, -90), at(minutes, 40), at(minutes, 200)];
    return {
      id: 'up-next-demo', public_id: 'up-next-demo-preview', status: 'active', language: 'he',
      destination: 'יוון · אתונה (טיול לדוגמה)', destination_timezone: ZONE,
      start_date: start, end_date: day(4),
      client_name: 'משפחה לדוגמה', partner_name: '',
      hotel_name: 'מלון לדוגמה במרכז אתונה', hotel_map: maps('Syntagma Square, Athens'),
      outbound_flight: '', return_flight: '', booking_number: '',
      welcome_message: 'טיול סינתטי להדגמה בלבד. אין כאן הזמנות אמיתיות.',
      documents: [],
      itinerary: [
        row(1, 'arrive', '15:00', 'נחיתה והעברה למלון', 'התארגנות ומנוחה.', 'Athens International Airport'),
        row(1, 'psiri', '20:00', 'ארוחת ערב בפסירי', 'הליכה קצרה מהמלון.', 'Psiri, Athens'),
        row(2, 'pickup', todayTimes[0], 'איסוף מהמלון', 'הנהג ימתין בלובי.', 'Syntagma Square, Athens'),
        row(2, 'acropolis', todayTimes[1], 'סיור מודרך באקרופוליס', 'נעליים נוחות ומים.', 'Acropolis, Athens'),
        row(2, 'plaka', todayTimes[2], 'ארוחה בפלאקה', 'זמן חופשי בסמטאות.', 'Plaka, Athens'),
        row(3, 'museum', '10:00', 'מוזיאון האקרופוליס', '', 'Acropolis Museum, Athens'),
        row(3, 'sunset', '18:30', 'שקיעה בליקאביטוס', 'עלייה ברכבל.', 'Lycabettus Hill, Athens'),
        row(4, 'flight', '12:00', 'העברה לשדה התעופה', 'הגיעו שלוש שעות לפני הטיסה.', 'Athens International Airport')
      ]
    };
  }

  const settings = {business_name: 'Perfect Tours', contact_phone: '', whatsapp_phone: '', logo_data: '', email: '', website: ''};
  let mode = 'today';
  let lang = 'he';
  const render = reset => window.ClientView.render(buildTrip(mode), settings, lang, {resetNavigation: reset});

  document.querySelectorAll('[data-demo-mode]').forEach(button => button.addEventListener('click', () => {
    mode = button.dataset.demoMode;
    document.querySelectorAll('[data-demo-mode]').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
    render(true);
  }));
  document.getElementById('langBtn')?.addEventListener('click', () => {
    lang = lang === 'he' ? 'en' : 'he';
    render(false);
  });
  // The demo bar sits above the app header; shrink the hero by its height so the card stays above the fold.
  const fitDemoBar = () => {
    const bar = document.querySelector('.pt-demo-bar');
    const page = document.getElementById('clientPage');
    if (bar && page) page.style.setProperty('--client-header-height', `${63 + bar.offsetHeight}px`);
  };
  window.addEventListener('resize', fitDemoBar);
  fitDemoBar();
  render(true);
})();
