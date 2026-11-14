/* Regenerate an existing trip's public link without touching the itinerary or drafts.
   Database RLS still enforces that only the owning agent may update the trip. */
(function(root,factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TripLinkService = api;
})(typeof globalThis === 'object' ? globalThis : this, function() {
  'use strict';
  function newToken(cryptoSource) {
    const values = new Uint8Array(16);
    if (!cryptoSource || typeof cryptoSource.getRandomValues !== 'function') {
      throw new Error('לא ניתן ליצור קישור בטוח בדפדפן הזה.');
    }
    cryptoSource.getRandomValues(values);
    return Array.from(values, b => b.toString(16).padStart(2, '0')).join('');
  }
  async function rotate(db, trip, ownerId, cryptoSource) {
    if (!db?.from || !trip || !ownerId || !trip.id ||
        typeof trip.public_id !== 'string' || !trip.public_id.trim() ||
        trip.status === 'draft') throw new Error('ניתן להחליף קישור רק בחופשה שפורסמה.');
    const previous = trip.public_id;
    const replacement = newToken(cryptoSource);
    if (replacement === previous) throw new Error('לא נוצר קישור חדש. נסו שוב.');
    // Compare the old value: if another session has already replaced this link,
    // a stale dashboard cannot accidentally invalidate the newer share.
    const {data, error} = await db.from('trips')
      .update({public_id: replacement})
      .eq('id', trip.id)
      .eq('owner_id', ownerId)
      .eq('public_id', previous)
      .select('id,public_id')
      .maybeSingle();
    if (error) throw new Error('החלפת הקישור נכשלה: ' + error.message);
    if (!data || data.id !== trip.id || data.public_id !== replacement) {
      throw new Error('הקישור כבר שונה או שאין הרשאה לעדכן אותו. רעננו את רשימת החופשות.');
    }
    return Object.freeze({public_id:replacement,previous_public_id:previous});
  }
  return Object.freeze({newToken,rotate});
});
