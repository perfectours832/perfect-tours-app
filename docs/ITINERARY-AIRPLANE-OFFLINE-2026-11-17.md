## Corrected offline requirement

**Owner clarification 2026-11-17:** A published **itinerary itself** is needed on airplanes. Offline is not limited to generic country knowledge.
Save daily schedule/activities/timing/description/address automatically after the trip loads online. Encrypt a sanitized route snapshot in IndexedDB using the client's private link token (no extra password). Never cache private documents, booking/check-in codes, passenger names, or RPC responses. Airplane mode is read-only; new changes/reports need internet.

The generic public app shell (not personalized data) is cached by the root SW. A separate public dictionary worker continues to own phrase audio cache. Test that a cold offline launch opens the itinerary, old blue install UI stays gone, and Android Back works. This instruction supersedes the earlier blanket exclusion of itinerary from offline mode. No production deploy or merge to main.
