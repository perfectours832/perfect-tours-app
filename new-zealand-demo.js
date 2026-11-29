/* Preview-only, read-only New Zealand demo itinerary (Queenstown & Fiordland).
 * Synthetic data: no customer, reservation, payment or Supabase access. */
(() => {
  'use strict';
  const {trip, settings} = window.NZ_DEMO;

  // Everything stays on this page: no Supabase client, feedback service,
  // booking service or payment provider is initialised.
  const localFeedback = {
    mountActivity(host) {
      const section = document.createElement('div');
      section.className = 'nz-demo-feedback';
      section.innerHTML = `<details class="cf-details"><summary>בקשת שינוי</summary>
        <div class="cf-disclosure-body"><label>מה תרצו לשנות?
        <textarea data-demo-request rows="3" placeholder="למשל: נעדיף להתחיל מאוחר יותר"></textarea></label>
        <button type="button" class="cf-button" data-demo-send>הדגמת שליחת בקשה</button>
        <p class="nz-demo-result" aria-live="polite"></p></div></details>`;
      section.addEventListener('click', event => {
        const button = event.target.closest('[data-demo-send]');
        if (!button) return;
        const parent = button.closest('details');
        const value = parent.querySelector('[data-demo-request]').value.trim();
        parent.querySelector('.nz-demo-result').textContent = value
          ? 'הפעולה הודגמה על המסך בלבד — לא נשלח מידע לסוכן.'
          : 'מלאו את השדה לפני הדגמת הפעולה.';
      });
      host.append(section);
    },
    mountDay() {},
    mountTrip() {}
  };

  let lang = 'he';
  const render = (reset = false) => window.ClientView.render(trip, settings, lang, {
    preview: true,
    resetNavigation: reset,
    feedback: localFeedback
  });

  const start = () => {
    document.getElementById('loading')?.classList.add('hidden');
    document.getElementById('adminPage')?.classList.add('hidden');
    document.getElementById('clientPage')?.classList.remove('hidden');
    const notice = document.createElement('p');
    notice.className = 'nz-demo-notice';
    notice.textContent = 'חופשת הדגמה · נתונים סינתטיים · שעות משוערות · שייט, רכבל ולינה טרם הוזמנו';
    document.querySelector('#client-itinerary .client-panel-content')?.prepend(notice);
    render(true);
    document.querySelector('[data-client-tab="itinerary"]')?.click();
    document.getElementById('langBtn')?.addEventListener('click', () => {
      lang = lang === 'he' ? 'en' : 'he';
      render();
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true});
  else start();
})();
