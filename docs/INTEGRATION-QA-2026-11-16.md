# Unified owner Preview — 2026-11-16

## Baseline

Development branch: `integration/owner-unified-preview-20261116`.
Parent: #41 commit `1046ed0d28bd7130055f097c3c1ab68cd302a2d6` (includes the Nov 16 Greek audio correction).
Relevant source heads: #39 `4ff25c31445a7d84a38dfbdc9c20abdd5fd3ab90`; #34 `00abc5ced550dc57b685a3fa53ceb8925aae7f1c`.

## Integration scope

- Audio and separate public offline dictionary from #41 are preserved, including Greek replacement recordings, catalog and cache controls.
- New discreet beige/cream installation row and modal from #39: `pwa-install.js` / `pwa-install.css`.
- Home / Itinerary history anchors and Android Back handling from #34, including regression tests, merged with #41's updated unrecorded-language test.
- #39 WhatsApp deep link opens the blank chat rather than adding a prefilled greeting; its contact tests are merged.

## Owner clarification — airplane itinerary reading (2026-11-17)

The owner clarified that the customer **must be able to study the published itinerary on a flight**. It was incorrect to exclude the entire itinerary from offline mode.

- **Automatic save after an online visit:** approved public destination knowledge plus the client's published route with day/activity labels, timing, descriptions and addresses. No special preparation button.
- **At rest:** store an AES-GCM-encrypted, allowlisted/redacted route snapshot in device-local IndexedDB. Key derives from the personal trip-link token, which is not written into the local store. This does **not** protect an already compromised link.
- **Exclude:** passports, client/partner names, invoices, tickets, check-in codes, PNR/booking identifiers, personal documents, private links, contact details, private RPC responses and unapproved/draft routes. Free-text detection is best-effort; no personal secrets should be written in activity descriptions.
- **In airplane mode:** route is read-only, no feedback/updates/documents, and no network dependency for the local app shell. Root worker caches **only explicit static public assets**, never personal trip URLs. The separate phrase dictionary worker retains its public audio cache.
- **Legacy exclusion:** do not import the old password-based flight-trip module or offline change-request queue.

## Verification and release

The original #34 PR had a failed GitHub test run. This integration requires a **fresh complete test run and browser QA**: installation UI, tab switching, Android Back, existing unsaved drafts, Greek 13/13 audio with offline restart, and no private documents/booking data in offline storage; verify encrypted route-only snapshot.

Draft PR / Deploy Preview only. No merge to `main`, no production deployment, no user data or Supabase writes. An AI agent must use this integration branch as its starting development base rather than older `main` until the owner signs off.

## Silent offline phrasebook and deployment refresh (2026-11-18)

The owner rejected the inline offline audio download/status/management card. **Zero visible offline UI belongs inside the inline dictionary**: no ready badge, no save button, no remove button, no settings accordion. The existing public recordings should be silently saved and verified after opening a trip; all 13 Georgian/Greek/US pilot clips must still play offline. Audio licensing remains accessible via the standalone offline dictionary's credits.

The root service worker previously served version 9 static app JavaScript and CSS cache-first, causing old UI to persist even after updating Netlify's Preview. Bump the shell to v10 in both `sw.js` and `auto-offline.js`, use network-first for **allowlisted public static files**, and retain cached public shell fallback in airplane mode. Personal trip navigations, documents, query strings and API responses must remain uncached. Never force-reload the UI during an unsaved agent edit.

Browser regressions should verify the offline pack is saved from Home without opening Destination, that there is **no offline management DOM**, and that the separate offline dictionary can still play Georgian and Greek clips with network disabled.
