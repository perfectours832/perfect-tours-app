# Audio content follow-up — 26 November 2026

Development base: unified owner acceptance preview #48, exact head `826b41828807ac03ae398147962021d3a25bf937`, descending from integration #44. Branch: `codex/audio-completion-20261126`. Preserve the encrypted airplane itinerary, silent public audio saving, Contact details, install UI, Back behavior and the corrected Greek recordings. No old standalone audio branch is being released independently.

## Runtime addition

Four unchanged human Lingua Libre recordings are now registered with exact source transcripts, file sizes, SHA-256, attribution and source licences:

| Language | Existing phrase | Available recorded phrases |
|---|---|---:|
| Bengali | Thank you | 1 / 13 |
| Icelandic | Thank you | 1 / 13 |
| Urdu | Good morning; Thank you | 2 / 13 |

The Urdu source transcripts omit optional vowel marks; explicit bindings retain the existing marked phrasebook text and the same spoken words. Source language stays generic `bn`, `is` or `ur`; explicit target-country aliases do not claim an independently verified regional accent. Missing phrases remain unavailable without a matching device voice. All 13 phrase rows remain readable.

Current coverage: **643 audio files**, comprising 631 generated and 12 original recordings; **211/251** complete primary destination dictionaries; **271/366** complete country/language dictionaries; four partial dictionaries; 3,529 recorded phrase positions; 1,171 missing recording positions; 58 existing missing translations. No new translation was invented. Native-speaker certification remains separate from source verification.

## Content checker and evidence

The new developer-only checker verifies the actual bytes before unprompted, explicit-language local ASR and fingerprints the audio, source catalogue and recognizer. It never modifies recordings or calls an inference service. Protected input paths cannot be overwritten by a report; report writes use unique atomic temporary files. Twelve standard-library regressions exercise these safeguards without pretending stub transcripts verify speech. See `PHRASE-AUDIO-CONTENT-QA.md` for commands and exit codes.

The initial Tiny baseline sampled three distinct phrase IDs per language/source voice: **138 recordings**, not all 631 generated files. It returned 43 exact normalized machine matches, 65 mismatches and 30 inconclusive results. These original classifications predate the later accent-only refinement; the archived report is not silently reclassified. A mismatch is a request for investigation, not automatic proof of faulty audio or permission to replace it.

Three licensed Piper models produced 39 candidate clips. Small ASR returned two machine matches, eight inconclusive and 29 mismatches. A second Urdu rendering used model length scale 1.8 and 100ms edge silence because the default pack was unusually rushed; its 13 clips still returned two matches, four inconclusive and seven mismatches. Neither candidate batch is accepted into runtime.

Six genuine human controls were compared with the same recognizer. Even the three human Bengali controls were returned in Devanagari rather than Bengali script; these machine results cannot establish that the Bengali candidate is wrong. The Icelandic human `takk` and Urdu human thanks were recognized correctly, while candidate results remained concerning. The single short Icelandic control does not establish the quality of a whole model. Overall evidence was insufficient to accept any of the three full synthetic packs.

Evidence is in `docs/qa/`: the Tiny baseline, Small candidate checks, slower Urdu checks and human controls. Every new source recording retains its original rights metadata. Immutable model cards and source decisions are archived under `docs/audio-sources/`. No noncommercial Thai, Hebrew or Serbian model was accepted.

The 52 synthetic candidates are retained in `docs/audio-candidates/2026-11-26/piper-review-only.zip` solely to make continuation reviewable without regenerating everything. They carry `contentReviewStatus: "withheld"`; the importer rejects explicitly unaccepted statuses before writing any assets or catalogue. This does not reject legacy `nativeReview: false` source recordings or equate internal acceptance with native certification. The public builder excludes this ZIP, developer reports, cards and models. The product uses only the four separately sourced human additions.

## Regression and release

The three new browser cases verify partial counts, unavailable markers, exact playback buttons, actual media events online and after an offline restart, mobile overflow and public/private cache boundaries. Existing complete packs still require all 13 recordings. CI now runs on PRs targeting integration/preview branches as well as main, and runs the Python checker safeguards without downloading speech models.

Final local checks at code commit `a4b23c0d374fba7cb0de6d940e7b9416a27675b1`: **370/370 Node/browser tests passed**, zero failures/skips; **12/12 Python safeguards passed**; public build **703 files**; focused import and diff checks passed. The Home geometry regression now awaits the real panel entrance animation instead of measuring its intermediate transform; limits are unchanged. GitHub Actions run [45890431051](https://github.com/perfectours832/perfect-tours-app/actions/runs/45890431051) also completed successfully, including disposable PostgreSQL migration/ownership checks. Draft PR #49 targets unified preview #48. See `docs/HANDOFF.md` for the exact code and documentation-only checkpoint. Main, production, billing, database schema and customer data remain untouched. Physical Android/iPhone and independent native-speaker review remain release gates; a successful automated run does not complete them.
