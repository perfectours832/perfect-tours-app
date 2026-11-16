# Public phrase recordings and offline dictionary

This first increment uses source-transcript-verified recordings, not an assertion of native-speaker linguistic QA. It does not promise recorded coverage for every phrase or language. Device speech remains a separate fallback in the online destination guide. The standalone offline dictionary exposes speakers only for recorded clips downloaded in the selected pack.

## Public boundary

`destination-audio-packs.js` downloads an allowlisted public dictionary shell and recordings matched by exact native text, language, locale and dialect guards. It stores only country/language codes, file paths, content hashes, phrase count and a save date. It never stores trip names, personal links, customer data, documents, authentication tokens or Supabase responses.

The worker at `/offline-dictionary/sw.js` owns only `/offline-dictionary/`. The existing root worker's request handling and personal PWA manifest are preserved. Its comment changes so an installed worker refreshes `offline.html`, which now links to a saved public dictionary when pack metadata exists. Review this small overlap with parallel PR #39 before merging. A new offline page can be opened after closing the main app. It has no authenticated API dependencies and does not read a trip token from its URL.

Caches:

- `perfect-tours-phrase-shell-v1`: exact static public paths in `offline-dictionary/config.js`.
- `perfect-tours-phrase-audio-v1`: verified recording bytes, shared by packs that need the same clip.
- `perfect-tours-phrase-packs-v1`: sanitized public pack metadata, committed after all required resources pass checks.

Downloads omit credentials and referrers, reject redirects and incorrect MIME types, and verify each recording's length and SHA-256. A missing file, offline failure, abort, storage error or corrupt audio leaves an incomplete state and permits retry. Status rechecks the files before promising readiness. Removing a pack retains clips used by another saved pack. Change the config version when changing the public shell and preserve cache-family boundaries.

## Scope and limitations

- The initial library has **8 original recordings**: Georgian “No”; US English “Hello”, “Good morning”, “Goodbye”, “Please”, “Yes”, “No”; Russian “No”. They use explicit exact-text bindings, including the two source-checked capitalization variants `Нет` and `нет` sharing one file. Each language/locale must match; an American recording is not presented as a British voice.
- Georgian `არა` is spoken by Jana / recorded by Guilhelma, Lingua Libre / Wikimedia Commons, CC BY-SA 4.0. English recordings are by Dvortygirl (one public-domain recording and five CC BY-SA 3.0). Russian `нет` is by Pogrebnoj-Alexandroff (CC BY 3.0). Full source paths, licences and hashes are in `destination-recordings.js` and `docs/phrase-audio-sources.json`. Original media bytes are unchanged.
- Attribution and source links remain accessible offline. The original recordings retain their licences; no copy restrictions are applied to the public dictionary or audio assets. These freely licensed clips are not exclusive Perfect Tours intellectual property. Share-alike conditions apply to any adaptations of the relevant recordings, not automatically to the surrounding application code.
- A phrase count such as `1 / 13` means **one recorded phrase** is saved; it does not mean all 13 have recorded audio.
- Browser storage can be cleared or evicted. The UI checks readiness, and download can be repeated.
- A real phone audio check is still useful. Browser media-event tests verify file decoding and lifecycle; synthetic voice tests do not certify native pronunciation.
- This does not provide offline access to holiday details, bookings or private documents.
- No paid generation provider, billing change, database migration or production release is part of this increment.

## Checks before release

1. Download an available dictionary with an internet connection; confirm the recorded/total count.
2. Open `/offline-dictionary/`, close it, disable the network, and reopen it. Read the dictionary and play its recorded phrase.
3. Check Hebrew RTL and English on a small Android screen, including speaker-above-native positioning.
4. Remove the pack, verify it is no longer promised ready, then download again.
5. Check source attribution and licence links. External pages naturally need a connection.
6. Verify personal-trip login, itinerary, documents and the original PWA installation still work online.

Development only: do not publish production or change the Netlify budget gate without the owner's release instruction.

## Implemented files and verification

- Shared source registry and player: `destination-recordings.js`, `destination-recorded-speech.js`, eight original files under `assets/audio/`.
- Download, readiness and main-guide controls: `destination-audio-packs.js`, `destination-audio-controls.js`, additive integration in `destination-guide.js`, `destination-guide.css`, `index.html`.
- Public offline entry: `offline-dictionary/`, public fallback link in `offline.html`, comment-only refresh of the root `sw.js`.
- Build/headers/version: `scripts/build-public-site.js`, `_headers`, synchronized `index.html` / `release.json` marker `2026.11.15.1`; 66 public output files.
- Verification completed 2026-11-16: full `npm test` **329 passed, 0 failed, 0 skipped**; focused integration 49 passed. Three browser cases use actual Chromium audio decoding/playback events and offline restart, not mocked playback. Hebrew mobile 393×851 and English desktop 1280×900 were checked. Physical-phone audio and native-speaker review remain pending.

No production deployment was performed.
