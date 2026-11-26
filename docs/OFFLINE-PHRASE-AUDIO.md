# Offline phrase audio

The destination guide uses reusable audio files matched to the exact native phrase, language and voice variant. Complete generated packs use one consistent voice; original Commons recordings remain fallback sources. A matching audio file plays without an installed device voice. Existing correctly matched device speech still serves phrases without an audio file.

## Customer behavior

- Opening a supported destination online automatically saves its public dictionary and available audio. It does not download every country's audio.
- The guide displays the actual saved/total count. Failed downloads retain a retry control and cannot report ready.
- The offline dictionary opens after closing/reopening the app. The main app's public connection notice links to saved dictionaries.
- Hebrew/English and the last public country/language selection are preserved. Meaning and Hebrew pronunciation remain on the right, speaker above native text on the left.
- Removing a download pauses automatic saving of that public pack; a manual download re-enables it. Deleted/evicted files are not falsely reported ready.

Only public language content is stored. Holiday details, personal trip URLs, documents, authentication and Supabase responses remain outside these caches. This feature does not provide offline private holiday documents or bookings.

## Implementation

- `destination-recordings.js`: exact-text registry and voice selection, including `destination-recordings-generated.js`.
- `destination-recorded-speech.js`: recording playback, verified cached bytes, cancellation and existing device-speech fallback.
- `destination-audio-packs.js`: worker activation, validated download, readiness, retry and shared-file removal.
- `destination-audio-controls.js`: automatic saving, public opt-out preferences, source information and readiness UI.
- `offline-dictionary/`: independent public page and worker scoped to `/offline-dictionary/`. Root worker request handling and personal PWA manifests remain intact.
- `scripts/import-phrase-audio.js`: imports completed generation manifests after corpus, hash, size, format and provenance checks; no synthesis, paid service call or deployment.
- `scripts/audit-phrase-audio.js`: exact coverage across country/language/phrase combinations. Current counts and gaps: [PHRASE-AUDIO-COVERAGE.md](PHRASE-AUDIO-COVERAGE.md) and its JSON companion.

## Cache and update boundaries

The shell is allowlisted in `offline-dictionary/config.js`. Its worker imports the generated catalogue before the registry, so its recording allowlist includes generated files. Personal links, private documents and unknown URLs are never cached.

- `perfect-tours-phrase-shell-v1`: public static dictionary files only.
- `perfect-tours-phrase-audio-v1`: verified shared audio bytes.
- `perfect-tours-phrase-packs-v1`: sanitized public country/language identifiers, paths, hashes, counts and save dates.

Downloads omit credentials/referrers, reject redirects and wrong file types, and verify SHA-256 and size. Readiness checks the whole shell and audio. An old active worker cannot stand in for a pending update. Content-hashed filenames prevent silent replacement. Update the shell version when changing its files.

## Sources and licensing

Original Commons recordings retain their public-domain / CC BY / CC BY-SA terms, attribution and source links. Their metadata is in `docs/phrase-audio-sources.json`. These assets are not exclusive Perfect Tours property; the public dictionary imposes no copy restriction on them.

Generated audio is produced locally using permitted model releases and their provided voices; no customer recording, customer voice clone, paid inference or API key is required. Model licences are distinguished from generated-output rights in the UI and manifest. Full model hashes, source links and generation provenance: `docs/phrase-audio-generated-sources.json`. Do not substitute noncommercial or unknown model terms merely because its code is permissively licensed.

Source/text, licence, decoding and signal checks do not constitute independent native-speaker review. Exact text and locale guards stay in force even when they leave a gap. Regional Arabic, Cantonese and Spanish restrictions must not be bypassed to inflate coverage. Missing translations are not invented.

## Development and release

`npm run audio:coverage` reports current coverage. Export the current corpus with `node scripts/audit-phrase-audio.js --check --export-corpus /tmp/phrase-corpus.json`; import completed manifests with `npm run audio:import -- --corpus /tmp/phrase-corpus.json --manifest provider=/path/to/manifest.json`. Supported provider names and optional model preferences are defined in the importer. Customers do not need to supply audio or run these developer commands.

Run the full tests and public build after integration. Browser cases use actual media events and offline restart with synthetic trips; no customer database writes.

Production release is separate. Preserve Netlify's budget gate and parallel PRs #38–#40; do not merge or publish without release authorization.

## Current library

- 643 integrity-checked audio files: 631 locally generated files and 12 original source recordings.
- 44 generated languages; 211 of 251 destinations have all 13 recordings in their primary language.
- 271 of 366 country/language dictionaries have all 13 recorded phrases; 3,529 phrase positions resolve to recorded audio. Four additional dictionaries have honest partial human-source coverage: Bengali 1/13, Icelandic 1/13, and Urdu 2/13 in each of its two country bindings.
- 40 primary-country dictionaries still lack a complete permitted source. Other language choices and device voices remain usable when available. The coverage report identifies those gaps explicitly; 58 pre-existing missing translations were not invented or changed.
- Public build: 703 runtime files on the unified foundation. Source models, scripts, customer documents, withheld synthetic candidates and developer reports are not part of that output.

Five real-browser cases verify automatic saving, all 13 Georgian/English phrases, offline restart, removal/opt-out, language changes, media decoding, byte ranges and public-cache boundaries. Source voice variants remain explicitly labelled when shared across countries.

Historical verification of the original audio checkpoint: `npm test` passed all **340 tests**, with zero failures or skips; its build contained 698 files. Follow-up content checks and the 26 November human-source addition are described in `AUDIO-CONTENT-FOLLOWUP-2026-11-26.md`. No production deployment was performed by the audio follow-up.

## Owner Preview QA — 16 Nov 2026

This draft PR is being tested by the owner in a Netlify Deploy Preview only. Confirm Georgian 13/13 playback, the language switch, automatic public audio saving, relaunch in airplane mode, and removal/retry. CI and human audio pronunciation review are independent acceptance steps. **No production publishing, merge, customer data, or Supabase writes are authorized.**

Owner continuity exception: the quota-warning instruction recorded in `AGENTS.md` authorizes merging completed, tested work upon an actual AI quota warning. That specific authorization supersedes the preview-only no-merge restriction above when its condition is met. It does not authorize production publication or customer/database writes.
