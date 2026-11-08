# Perfect Tours — installation and release

This is a **PWA**, not yet a Play Store or App Store listing. Merge only after the existing RELEASE-CHECKLIST has passed, especially physical Android validation and private document links. No customer data is prefetched or cached by the service worker.

## How it works
- The web manifest launches `/app.html`, never the agent login by default.
- Visitors with a personal `?trip=...` link can opt in through **Contact → Save trip & install**.
- Opt-in saves only the public trip token in same-origin localStorage. This token is a bearer link: anyone using an unlocked shared phone/browser profile may access that trip.
- The installed app opens `/app.html`, which finds the saved link or shows a screen for pasting the personal trip link. iOS standalone storage may be separate; in that case the traveller pastes the link on first launch.
- A **Remove saved trip** button lets the traveller forget the local token, but it does not revoke the original link. True revocation requires server-side token rotation.
- HTTPS and correct icon files are mandatory for install prompts. Test on a real Android device, not just desktop emulation.
- The existing service worker never caches trips, HTML, API responses or documents. Offline trip access is intentionally not promised.

## Release prerequisites
1. Make the GitHub repository **private** through GitHub Settings → General → Danger Zone → Change repository visibility. Ensure Netlify's GitHub integration still has access; public forks and older clones cannot be recalled.
2. Verify Netlify is building from the intended branch and serves `manifest.webmanifest` with `application/manifest+json`.
3. Verify external URLs and document storage enforce private sharing where required. A random trip token is not user authentication.
4. Inspect Supabase Security Advisor findings **case by case**; public RPCs for approved token-based client links may be intentional. Never revoke them wholesale.
5. Check `_headers` on the actual Netlify deployment: noindex, anti-framing, referrer policy, and HTML no-store.
6. Test real Android and iPhone installation, saved-link opening, switching language, invalid trip URL, and forgetting a trip. Verify regular client links and agent dashboard still work.
7. Use the live HTTPS domain for sharing; only then consider store listings. Google Play packaging and Apple App Store review are separate projects.

## Limits of anti-copy measures
Keeping GitHub private hides repository history, but browser-delivered HTML/CSS/JS remain visible and designs can be recreated from screenshots. Protect proprietary business logic on a server; enforce RLS; use branding and contracts where appropriate. Disabling right-click does not prevent copying and harms accessibility.
