# Greek audio content correction

The earlier Greek Piper recordings were technically playable and matched the declared phrase IDs, but content checks found unrelated speech. Playback/codec/hash checks alone did not detect this defect.

## Evidence and replacement

All 13 Greece phrases had valid files and decoded. Several short words had unexpectedly long speech: “Ευχαριστώ” 3.27s, “Ευχαριστώ πολύ” 4.28s and “Παρακαλώ” 4.13s, while the longer toilet question lasted only 1.12s. Silence did not explain the difference.

The same local Greek speech recognizer returned unrelated multiword sentences for these and other old recordings, while human recordings of the same greetings/words were recognized correctly. This comparison established a content concern beyond mere recognition uncertainty.

The replacement is the permitted, pinned Supertonic 3 model with its built-in F1 voice and explicit Greek language setting. All 26 Greek files were replaced, covering the exact curated Greece and generic/Cyprus forms. All 13 Greece phrases were checked with the same recognition procedure; results were the expected text or plausible Greek spelling variants, without the unrelated sentences. “Ναι” is too short for reliable standalone tiny-model recognition; repeating the unchanged candidate and human control produced the same short-vowel recognition ambiguity. This diagnostic did not modify the shipped recording.

Examples:

| Expected | New recognized speech |
|---|---|
| Ευχαριστώ | ευχαριστώ |
| Ευχαριστώ πολύ | Ευχαριστώ πολύ. |
| Παρακαλώ | Παρακαλώ. |
| Πού είναι η τουαλέτα; | Πού είναι η Τουαλέτα. |

These are automated comparative content checks, not an independent native-speaker accent certification. Raw before/after/control results are in `docs/qa/greek-audio-content-check.json`.

## Regression protection

- The failed `el_GR-rapunzelina-medium` model and SHA-256 `3ca9fb3092215ee92edfc019b43feb0115ff4dfe638eb34474833ab1de840952` are quarantined by the importer and excluded from the generator voice list.
- Previously generated bad Greek assets are retired through the existing ownership/hash-checked import process; original source recordings and customer data are untouched.
- A dedicated real-browser case plays all 13 Greek phrases online and again after closing and reopening offline. It tests playback independently of content recognition.
- Future model acceptance should compare at least a greeting, thanks and a longer question with language-specific recognition and suitable controls. Successful decoding alone must not be reported as evidence of correct spoken words.

## Verification for version 2026.11.16.2

- Focused permanent Chromium test: all 13 Greece phrases played online and all 13 played again after an offline restart; one test passed, zero failed/skipped. Native media events were observed, without mocking playback or relying on an installed device voice.
- Import tests: 3 passed, including rejection of the quarantined model; coverage tests: 5 passed; recording asset tests: 2 passed; release-version test: 1 passed. No failures or skips.
- Public build: 698 runtime files. `git diff --check` passed.
- The earlier full 340-test run predates this correction; it is not presented as a new full-suite run. The focused checks above validate this follow-up.

The preview previously served the old Greek catalogue. The main production site did not yet contain this generated-audio feature. This correction is submitted through PR #41 for the already-authorized Deploy Preview; no production release or merge is performed.
