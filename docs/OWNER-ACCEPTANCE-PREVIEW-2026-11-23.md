# Perfect Tours — unified owner acceptance preview (2026-11-23)

This is a **preview-only candidate** created from the exact unified development SHA `6e0e9802a9ef2ab56cd506555cf4c2f2fbb2fc1d` (the code underlying draft QA PR #47). The addition of this markdown file is for owner acceptance tracking; it does not change runtime files.

## Evidence from the unified test branch

- GitHub Actions: https://github.com/perfectours832/perfect-tours-app/actions/runs/45092049162
- 367 / 367 unit/browser checks passed; 0 failed/skipped.
- `npm run build` succeeded, output 699 public runtime files.
- `npm run test:database` succeeded against disposable synthetic, network-isolated PostgreSQL.

## Owner validation before declaring Hebrew foundations ready

- Verify the **actual Netlify Deploy Preview** resolves to this candidate commit (or this documentation-only child commit), not an earlier #44 preview.
- Open a synthetic trip online, test silent dictionary/audio cache, enable airplane mode, restart and read the itinerary and phrasebook without private documents, then re-connect.
- Confirm Contact tab displays valid agency phone, WhatsApp, email and website offline, and no personal check-in data or booking IDs are cached.
- Check Android browser back, iOS Safari install instructions, language changes, and no visible offline download card.
- Repeat with second agent account / unrelated trip token using only synthetic accounts and no real customer records.
- Audit missing translations/audio and human-reviewed pronunciation before declaring Hebrew Complete.

**Release limits:** Preview only. No merge into main, no Production deployment, no Supabase writes or migrations, no account billing changes and no paid Codex. Do not claim device or real-service tests have passed until actually exercised.
