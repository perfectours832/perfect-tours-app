/* Publish the correct install entry before the browser can fetch a manifest. */
(() => {
  'use strict';

  const link = document.getElementById('appManifest');
  if (!link) return;
  const trip = new URLSearchParams(window.location.search).get('trip');
  const manifests = window.PerfectToursManifest;
  // If the helper failed to load, leave a personal page unadvertised rather
  // than accidentally offering an app which launches the agent entry.
  if (trip !== null && typeof manifests?.validTrip !== 'function') return;
  const language = document.documentElement.lang === 'en' ? 'en' : 'he';
  const query = new URLSearchParams({trip: trip || '', lang: language});
  const href = manifests?.validTrip(trip) ? `/.netlify/functions/app-manifest?${query}` : '/app.webmanifest';
  link.setAttribute('href', href);
  // The initial HTML deliberately omits rel. Assigning it last prevents the
  // preload scanner from fetching a default manifest for a personal holiday.
  link.setAttribute('rel', 'manifest');
})();
