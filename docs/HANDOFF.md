# Latest continuation — audio content follow-up, 2026-11-26

- Work branch: `codex/audio-completion-20261126`.
- PR: https://github.com/perfectours832/perfect-tours-app/pull/49 (draft, targets `preview/owner-unified-foundations-20261123`; no main merge).
- Verified code commit: `a4b23c0d374fba7cb0de6d940e7b9416a27675b1`. The final documentation checkpoint follows it without runtime changes.
- Working base: unified owner acceptance #48, `826b41828807ac03ae398147962021d3a25bf937`, descending from #44. Main remains `2234053`; do not independently release old audio #41.
- Version: `2026.11.26.1`. Four unchanged human recordings are active: Bengali thanks, Icelandic thanks, Urdu morning/thanks. Total 643 integrity-checked files, 631 generated unchanged, 211 complete primary destinations. New coverage is deliberately partial 1/13, 1/13, 2/13; Urdu is a secondary choice in Pakistan and also has an explicit Fiji binding.
- New local-only content QA checks actual file/catalogue/model hashes and protects input paths. Explicitly withheld content cannot be imported. Fifty-two synthetic trials remain developer-only in the excluded review ZIP; no model weights or customer data are committed. See `docs/AUDIO-CONTENT-FOLLOWUP-2026-11-26.md`.
- Final local checks: **370/370 Node/browser tests passed, zero failures/skips**; **12/12 Python safeguards passed**; 703-file public build passed with no developer/archive/model leakage; focused importer checks and diff checks passed. The new three partial-source cases verify real playback online and after an offline restart. A separate Home geometry race was fixed in the test by awaiting the actual entrance animation; layout limits were not weakened and runtime navigation is unchanged.
- GitHub Actions run: https://github.com/perfectours832/perfect-tours-app/actions/runs/45890431051 . **Completed successfully** for the verified code commit, including all Node/browser checks, Python safeguards, the public build and disposable PostgreSQL migration/ownership checks. No live customer writes. The final documentation-only commit skips redundant CI; this exact code SHA remains the tested source.
- Main, production, Supabase/customer data and billing untouched. Commits use `[skip netlify]`. The latest owner Preview #48 remains unchanged until this draft follow-up is reviewed/integrated; there is no independently published new audio preview. Physical Android/iPhone and independent native-speaker review remain outstanding.

The historical checkpoints below are preserved for context; they do not override this current development base.

# Continuation checkpoint — 2026-11-16

Repository: `perfectours832/perfect-tours-app`.

- Work branch: `codex/offline-phrase-audio`.
- PR: https://github.com/perfectours832/perfect-tours-app/pull/41 (check its current review state before continuing).
- Verified audio-code commit: `e9a5adf5ccc827e0b160bcca097aef42c25d8eec`; later documentation commits follow it, including parallel preview-review documentation `7c0c01d`.
- Last checked `origin/main`: `2234053`. The audio PR has **not been merged or published to production** at this checkpoint. Parallel documentation commit `7c0c01d` enabled owner review through a PR Deploy Preview; its deployment completion is not verified in this checkpoint. Fetch current refs before continuing; do not assume this snapshot is still the latest main branch.

## Implemented and verified

639 audio files, including 631 generated files, across 44 generated languages. All 13 primary-language phrases are recorded for 211 of 251 destinations; 271 of 366 country/language dictionaries are complete. Forty primary-country dictionaries remain without a full permitted recording pack. The 58 existing missing translations were not invented.

The destination dictionary and audio save automatically while online and reopen offline. Public country/language preferences, removal/opt-out, retries, exact native-text/locale guards and consistent pack voices are implemented. Only public dictionary assets are cached; no customer trip data, personal links, authentication or documents are included.

Final checks actually run: `npm test` — **340 passed, zero failed/skipped**; public build — **698 runtime files**. Five browser cases exercise actual playback events and offline restart. Independent native-speaker pronunciation review and physical speaker hardware are not claimed.

Details and reproducible coverage: `docs/OFFLINE-PHRASE-AUDIO.md`, `docs/PHRASE-AUDIO-COVERAGE.md`, and their JSON/source-provenance companions. Generation/import tooling is under `scripts/audio-generators/`, `scripts/import-phrase-audio.js` and `scripts/audit-phrase-audio.js`. The app plays committed files and does not need those models or a paid synthesis service at runtime.

## Merge and release coordination

The owner authorized merging completed, tested work when an actual AI quota warning appears, without another permission request. See the exact instruction in `AGENTS.md`. Always fetch main, preserve overlapping changes and use the PR. If merge is blocked, push a clear checkpoint instead of forcing it.

Open parallel work reviewed during development: #38 (recorded speech), #39 (offline client), #40 (Castilian voice safety), plus #20 (public build). Preserve their behavior when integrating shared files. No other draft is implicitly merged here.

The existing Netlify production budget gate remains unchanged. GitHub merge and website publication are separate actions. No production publication, manual build hook, plan change or customer/database write was performed.

Update this checkpoint after the next meaningful change or merge.

## Greek audio follow-up — version 2026.11.16.2

The Greek Piper files were playable but comparative Greek speech recognition found unrelated spoken content. All 26 generated Greek forms (Greece and generic/Cyprus) were replaced with pinned Supertonic 3/F1 output using explicit Greek. The failed Piper model name/hash is quarantined at import and removed from the generator list. Other languages and customer data are unchanged. See `docs/GREEK-AUDIO-QUALITY-2026-11-16.md` and its raw QA evidence.

Checks actually run for this follow-up: one permanent Chromium test with 13/13 online and 13/13 offline-restart playback, 3 import tests, 5 coverage tests, 2 audio-asset tests, 1 release-version test, the 698-file public build and `git diff --check`; all passed. The full 340-test result above belongs to the earlier audio-code commit. Automated content recognition is not native-speaker accent certification; standalone recognition of the very short “Ναι” remains inconclusive in both candidate and human-control diagnostics.

The correction stays on PR #41. Its next normal push may refresh the owner-authorized Deploy Preview; the production/branch-deploy skip gate is unchanged. Verify the preview's `release.json` and Greek catalogue before claiming it is updated. No production publication or merge is authorized by this check alone.

## Foundation pass — 2026-11-23: offline public agency contact

**New task branch (from integration PR #44 at `77bd5ea6`):** `fix/offline-business-contact-20261123`. Do not start from older `main`.

**Bug confirmed by code inspection:** `auto-offline.js` passed `settings.contact_phone`, `whatsapp_phone`, `email` and `website` through `publicText`. That sanitizer intentionally deletes phone numbers, email addresses, and URLs in customer itinerary free text; consequently the public agency contact section became empty on airplane-mode reopen.

**Fix:** preserve only explicitly allowed public agency contact properties after strict field-specific validation (7–15 digit telephone; client-compatible email; http(s)-only site with no URL credentials). Keep the existing free-text redactor for itinerary prose and the agency name. All preserved contact values remain within the encrypted IndexedDB itinerary payload, not a public cache. Do not copy logo data, client private notes, booking codes or documents. Add regressions for valid values, invalid/injected values, encrypted storage and airplane re-entry.

**Status:** PR is development-only and targets `integration/owner-unified-preview-20261116`, with no merge and no Netlify production deployment. Test outcome must be recorded after running it; do not inherit PR #44's 362/362 result as proof of this new change. The existing `.github/workflows/regression.yml` only auto-runs on PRs targeting `main`, so CI may not auto-run for the narrow integration-targeted PR.

**Remaining release gates unchanged:** physical Android/iPhone offline entry, native-speaker phrase audio checks, actual agent/client RLS testing on synthetic data, private document access review, destination information completion, final owner's pilot acceptance. Do not declare Hebrew Complete, touch live Supabase customer records or publish production.

### Read-only Supabase foundation audit — 2026-11-23

Checked the connected **production project** metadata only; **no SQL writes, migrations, customer-row reads, token retrieval or permission changes**.

- All seven tables in the public schema have RLS enabled.
- Advisor flags five RLS-enabled feedback/draft tables with no direct policies. These may be intentionally RPC-only; do not create permissive direct table policies to silence the notice.
- Advisor also flags public execution of SECURITY DEFINER functions (8 callable by `anon`, 14 by `authenticated`). Many are part of the intentional private-link client access flow. **Warnings alone do not prove an exploitable issue.**
- Reviewed function definitions: `get_public_trip` restricts to published active/done trips and exact private link ID; `_pt_feedback_public_trip` checks token length (16–256), active/done status and a non-null owner; `pt_feedback_resolve_request` verifies `auth.uid()` owns the associated trip. The client generates 16 cryptographically random bytes (32 hex characters) for a public link.
- **Remaining security release gate:** test revoked/wrong links and cross-owner reads/writes, feedback RPC access and document access in a disposable dataset. Review callable functions, service grants and auth/session edge cases before marking security complete. Never test with customer rows or alter live SQL without owner authorization.
- Relevant advisor references: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy ; https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable ; https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable .

### Focused smoke check (2026-11-23)
Executed the actual updated `auto-offline.js` module in an isolated V8 project-only harness: **10/10 projection/sanitizer assertions passed** (valid agency contact, invalid agency inputs, private booking-text redaction, exclusion of private settings). Encoder/URL were mocked for the harness. **This is not `npm test`, CI or real-device proof**; the committed Node/browser test suite must still run before integration approval.
