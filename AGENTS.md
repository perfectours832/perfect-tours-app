# Perfect Tours — instructions for Codex and other coding agents

These instructions apply to the **whole repository**. This project is edited by more than one AI coding assistant and by the owner. The primary goal is **never to erase another contributor's work**.

## Current parallel-development coordination (owner instruction, 2026-11-27)

**Active canonical development and owner-acceptance branch:** `preview/owner-unified-foundations-20261123` ([draft PR #48](https://github.com/perfectours832/perfect-tours-app/pull/48)). At the 2026-11-27 checkpoint the branch head was `5bd0d326b13b6a10ec0ebb16cc0fe81cfa9235f8`, including merged PR #49; **fetch and confirm the latest head before any new work**. This is a moving base, not a pinned revision.

**Shared parallel work board:** [GitHub issue #50](https://github.com/perfectours832/perfect-tours-app/issues/50). Codex owns destination dictionaries, pronunciation, recorded audio and content source QA. ChatGPT owns agent/customer app, authorization/security, itinerary/offline regression QA and device acceptance. Both post branch/SHA/test handoffs on #50, inspect other open PR file changes and coordinate shared files before edits. There is **no automatic conversation-state sync between assistants**.

This current paragraph **supersedes historical branch-base instructions below only**: old references to `integration/owner-unified-preview-20261116` describe the earlier November integration, and are **not** instructions for new branches now. All other privacy, consent, licensing, no-data-loss, no-production-deploy and test requirements below remain active.

**Workflow:** create a narrow feature branch from a freshly fetched canonical preview head and a draft PR targeting this preview branch (not `main`). Do not change Production, merge to `main`, publish, start paid generation, or mutate customer data without explicit owner authorization. Before integration check the full combined regression plus build and isolated database tests.

## Source of truth and branch discipline

1. **Active integration exception (owner-approved 2026-11-16):** Until the consolidated changes are reviewed/merged, the current working development base is `origin/integration/owner-unified-preview-20261116`, **not stale `origin/main` or the separate #34/#39/#41 previews**. Fetch this integration branch and inspect its latest commit before every follow-up. `main` remains the protected production target and must not be deployed or modified without owner approval.
2. Before modifying anything, run `git fetch origin`, inspect `git status`, the current branch and the latest `origin/main`. If the worktree contains unrelated changes, preserve them; never reset, clean, or overwrite them.
3. For ongoing client UI/audio work, start a **new task branch from fresh `origin/integration/owner-unified-preview-20261116`**, or propose changes against that integration branch. Keep changes as separate PRs targeting that integration base, rather than recreating old UI from `main`. Never write directly to `main`, and do not overwrite another agent's work.
4. Before merging a branch, fetch `origin/main` again and merge/rebase it into the task branch. Inspect each conflict in context and preserve **both** sets of behavior. Never resolve conflicts by blindly taking `--ours`, `--theirs`, `git checkout -- <file>`, or by copying an older entire file over the newer one.
5. Look for other **open PRs that modify the same paths** before beginning and immediately before merging; explain the overlap in the PR and coordinate via an integration branch where necessary. An open draft PR must not be mistaken for already-published code.
6. A PR merge does **not** prove that Netlify's **Production** deployment succeeded. Preview URLs are not production URLs. Do not trigger an extra production deployment or change the Netlify plan/billing without explicit owner approval; deployment credits have been a constraint.


### Temporary owner-approved unified development base — 2026-11-16

- **Integration branch:** `integration/owner-unified-preview-20261116`. This merges the latest Greek corrected phrase audio in #41, the newer cream-colored PWA installation row/dialog from #39, and Android/Browser Back navigation from #34. The #39 WhatsApp no-prefill fix is included.
- **Owner clarification (2026-11-17):** Clients MUST be able to read their published day-by-day itinerary on a plane. Automatically save a redacted allowlist of activities, times, descriptions and addresses in **AES-GCM encrypted IndexedDB**; the private trip-link token is the decryption secret, with no separate flight password. Offline itinerary is **read-only**. Never store client names, booking/check-in codes, boarding passes, passports, personal documents, ticket numbers, authentication or private API responses. The root worker pre-caches only the static public app shell; it must never cache a trip URL or personalized response. Preserve independent public dictionary audio. Do NOT reintroduce the old password/queued-request system. Free-text redaction is best effort: keep private details out of itinerary descriptions.
- Keep the non-blue installation UI in `pwa-install.{js,css}`, the two-anchor Home/Itinerary back behavior in `client-view.js`, and Greek corrected Supertonic audio. **No resetting to older branches**; review and merge both sides of each conflict. Re-run tests and include a single integrated Deploy Preview for owner QA.
- The older open PRs are sources of reviewed changes, not separate canonical previews. Coordinate follow-up commits to the integration branch; link to this branch/PR in any Codex task. Do not merge to `main`, trigger Production, touch customer data, or change Netlify billing without separate owner authorization.

## Preserve these existing behaviors

- **Installable PWA:** Preserve the personal-trip manifest selection (`pwa-entry.js`, `pwa-manifest.js`), PWA install UX, service worker and client copy-deterrence feature. Do not overwrite their `index.html` tags, `client-view.js` wiring, or relevant configuration. The service worker must not cache private trip data, documents or bearer tokens.
- **Destination search:** Preserve the country/city autocomplete and exact-country disambiguation. Selected destinations must map to the correct country (including ambiguous names and cities).
- **“מדברים מקומית” phrasebooks:** The dictionary is **inline**, matching the Greek guide: localized meaning, native phrase, approximate pronunciation **only if sourced**, and a round **in-app speaker** if a matching device voice exists. **Never replace a dictionary row with an external Google Translate link.** If a translation or voice is not available, indicate that honestly; never fabricate pronunciation or play speech in the wrong language. Respect multilingual destinations. A separate general language/translation shortcut elsewhere in the destination guide is not part of the dictionary and may remain.
  - **Mandatory phrase layout:** two columns in a fixed RTL row. **Right:** Hebrew meaning, with Hebrew phonetic pronunciation directly beneath it. **Left:** in-app speaker button ABOVE the actual local-language translation. Do not move the audio next to the Hebrew heading, or put phonetics below the foreign text. Do not replace Hebrew phonetics with Latin romanization; show a clearly marked unavailable state where necessary. Preserve this layout across both curated and generic dictionaries and on small mobile screens.
- **Customer/agent boundaries:** Only the owning agent edits a trip. Preserve public link behavior, client feedback and RLS boundaries. Never modify actual customer trips, credentials or the production Supabase schema just to test a PR.
- **Silent phrasebook offline UX (owner requirement 2026-11-18):** Absolutely **no visible download/management/status card** inside the destination dictionary. When the customer's trip loads, public phrasebooks and verified audio should save silently in the background and be available offline without any tap. Preserve the visible phrase rows and round playback buttons. Handle retry on a later visit or reconnection; never claim audio is saved unless cache verification succeeds. The separate offline dictionary contains the required audio licence credits. The root service worker must refresh allowlisted public JS/CSS while online (do not serve a stale deployment forever) and fall back to its versioned public shell offline. **Never cache private responses or trip-link URLs.**
- **Recorded phrase audio:** The owner authorized sourced recordings and offline playback, without asking the owner to upload audio. Preserve `DestinationRecordedSpeech` and the exact-text/locale recording registry; a verified recording may enable its speaker even without an installed device voice. The public dictionary worker has its own `/offline-dictionary/` scope. Cache only its allowlisted public files and recordings, never personal trip URLs or documents. Preserve the separate encrypted read-only client-itinerary copy in IndexedDB. Preserve source licences/attribution and honest recorded/total counts. Source verification is not native-speaker quality approval. Do not start paid generation or publish as part of an audio data addition.
- **i18n/mobile:** Both Hebrew RTL and English must keep working on small Android screens; do not break the bottom navigation or client/agent separation.
- **Licensing:** Retain attribution and CC BY-SA notices for the sourced multilingual dictionary in `docs/dictionary-attribution.md`.

## Files commonly modified by several assistants

- `index.html`: shared entry point for PWA, dictionary, editor, scripts and release marker. **Merge additions; do not overwrite the full document with a stale version.**
- `destination-country-reference.js`: preserve aliases and city data added by any PR.
- `destination-guide.js`, `destination-guide.css`, `destination-phrase-library.js`: inline dictionary, speaker and source data.
- `test/destination-dictionary.test.js`: include both prior and new cases. Do not replace checks with weaker assertions.
- `app.js`: agent UI/auth/client-link operations, all protected by existing owner permissions.

## Tests and evidence before merging

1. Run `npm test` (requires Node and project dependencies). When browser tests cannot run locally, say so; do not claim they passed.
2. In addition, check the destination dictionary tests, city/country picker tests, Spanish phrasebook tests, PWA install/manifest/service-worker tests, and feedback tests when related code changes.
3. Validate `index.html` references actual files, the release version in `index.html` matches `release.json`, and the PWA entry/install scripts remain present.
4. Use synthetic customer trips and device/browser mocks; test the full client experience before updating production.
5. In PR descriptions report: base commit, other open PRs reviewed, overlapping files, results of tests **actually run**, deployment/preview status, risks and any unverified behavior.

## Release coordination

### Owner authorization when AI usage credits run low (2026-11-16)

The owner instructed: “כשאתה רואה שהקרדיטים נמוכים מיד תמזג בgithub שנוכל להמשיך בערוצים אחרים”. This authorizes merging completed, tested work through its PR when an actual ChatGPT/Codex quota warning appears, without asking the owner for the same merge permission again. Preserve the existing checks and concurrent contributors' work; do not merge broken work or overwrite conflicts to meet a quota deadline.

Keep meaningful progress pushed and update `docs/HANDOFF.md` with the branch/PR, verified commit, actual checks, remaining gaps and deployment state so another channel can continue. If the remaining quota or a merge blocker prevents safe completion, immediately push the work and record the precise blocker rather than losing it. There is no live usage-credit meter available to this agent; act on an observable warning, not an invented balance. This instruction concerns AI-session continuity, and does not authorize Netlify publication, deployment credits or billing changes.

Batch related changes into reviewed PRs and only deploy production when the owner requests it and the Netlify deployment budget allows. Never promise a live deployment based only on a GitHub merge. If a concurrent PR lands while you work, **recheck `origin/main` and reconcile again before merging**.

When instructions and implementation disagree, investigate the live code and ask the owner about product behavior instead of discarding a newer feature. Keep changes small, additive, and reviewable.
