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

## Intentional privacy exclusion

The additional #39 code for automatic IndexedDB storage of a published client itinerary was **not** copied. `auto-offline.js`, `offline-trip.js`, its private itinerary data, and its root worker precache were **not** integrated. Saving activity names/dates in device-local unencrypted storage may violate the owner's public-knowledge-only offline rule. The existing *public phrase dictionary* offline feature from #41 remains available. Do not silently re-add personal offline storage.

## Verification and release

The original #34 PR had a failed GitHub test run. This integration requires a **fresh complete test run and browser QA**: installation UI, tab switching, Android Back, existing unsaved drafts, Greek 13/13 audio with offline restart, and no personal-data offline cache.

Draft PR / Deploy Preview only. No merge to `main`, no production deployment, no user data or Supabase writes. An AI agent must use this integration branch as its starting development base rather than older `main` until the owner signs off.
