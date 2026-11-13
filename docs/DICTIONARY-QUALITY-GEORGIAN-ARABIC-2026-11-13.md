# Perfect Tours — Georgian and Arabic phrasebook quality correction

**Date:** 2026-11-13  
**Scope:** dictionary content, honest pronunciation/audio and two-column UI. No production deployment.

## What was wrong

The previous audits counted only **13 native phrases and 13 Hebrew phonetic aids** as "full"; this is NOT evidence that the phrases are idiomatic, regionally appropriate or phonologically faithful.

### Georgian (Georgia)

The manually curated Georgia guide had 13 phrases and Hebrew reading aids, while the generic `ka` dictionary had the same phrase IDs but **zero** Hebrew reading aids and diverging content. Some generic entries were actually wrong in traveler context:

- "No" was `არ` — a preverbal negator, **not** the free-standing answer `არა`.
- "Good night" `ღამე ნებისა` was not the recommended standard phrase for a general farewell; `ღამე მშვიდობისა` is the ordinary general choice.
- The price query `რა ღირს` lacked punctuation and a clear question form.
- "Excuse me" was `ბოდიში` (sorry), whereas `უკაცრავად` is the useful "excuse me" for gaining attention.
- The two sources disagreed on thank-you and on the word order of the toilet question.

**Fixed:** the 13 generic `ka` rows now have aligned, approximate Hebrew reading aids, and the curated Georgia guide shares **exactly the same 13 native strings and Hebrew aids**. The curated source IDs and two-column design remain intact. Native Georgian sources show that alternative expressions, including `ძილი ნებისა` ("sleep well"), are also valid in their proper contexts; this change chooses a consistent **general-use** phrase.

## Arabic (several countries)

The old dictionary served the same Modern Standard Arabic strings in Egypt, the Levant, Morocco and the Gulf without a dialect label, despite spoken forms differing sharply. Some expressions were overly textbook or had incomplete meaning:

- `بكم` was presented alone for "How much does it cost?". Standard Arabic now asks `بكم هذا؟`.
- `أين المرحاض؟` is grammatical but overly formal for common travel use; the standard fallback now asks `أين الحمام؟`.
- The everyday traveler "Excuse me" is now `عفوًا` instead of `اعذرني`, which more directly asks forgiveness.
- `من فضلك` without vowel marks is typically pronounced `min faḍlak` when addressing a man; its previous Hebrew aid was misleading. The UI now labels relevant Arabic expressions as directed to a man.

**Source-checked spoken profiles** are selected by destination for key everyday expressions, retaining standard Arabic for phrases without a separately reviewed regional form:

| Destination scope | Variant | Example price question | Example toilet question |
|---|---|---|---|
| Egypt (`EG`) | Egyptian Arabic `ar-EG` | `بكام ده؟` | `فين الحمام؟` |
| Israel, Jordan, Lebanon, Palestine, Syria (`IL/JO/LB/PS/SY`) | Broad Levantine `ar-LEV` | `قديش هادا؟` | `وين الحمام؟` |
| Morocco (`MA`) | Moroccan Darija `ar-MA` | `بشحال هادا؟` | `فين الحمام؟` |
| Other Arabic-speaking destinations | Modern Standard Arabic `ar` | `بكم هذا؟` | `أين الحمام؟` |

These are **partial regional overlays, NOT certified full spoken-dialect dictionaries**. Each region has its own source-aligned Hebrew phonetic entries; no inappropriate old romanization or cross-dialect aid is inherited.

### Explicit dialect and audio safeguards

- The dictionary now says **"ערבית מצרית מדוברת"**, **"ערבית לבנטינית מדוברת"**, **"ערבית מרוקאית מדוברת (דאריג׳ה)"**, or **"ערבית תקנית/ספרותית — לא בהכרח הניב המקומי"**.
- If the client switches from Hebrew to Arabic in a multilingual country such as Israel, the dialect note updates with the selected dictionary.
- The Arabic "please" and "good night" phrases whose form addresses **a man** are explicitly labeled. A woman being addressed may need a different ending; the app does not fabricate a female voice variant.
- For **dialectal** phrases, a device only exposes the playback button if a matching regional voice is installed. Egyptian requires `ar-EG`, Moroccan `ar-MA`, and Levantine one of `ar-IL/ar-JO/ar-LB/ar-PS/ar-SY`. A generic Saudi/Modern Standard voice cannot masquerade as Egyptian or Darija audio. Standard Arabic retains current broader Arabic matching.
- The mandatory phrase row layout is unchanged: **right Hebrew meaning and Hebrew reading aid, left button ABOVE native text**. If speech is unsupported, the UI shows the existing unavailability message rather than a wrong-language voice.

## Evidence, scope and outstanding review

Source materials used for targeted phrasing (not blanket approval of all entries):

- Georgian learner and university guide: https://cu.edu.ge/files/Docs/2026/INT-DEP/erasmus/Guide.pdf.pdf
- Georgian everyday tourist phrases: https://www.omniglot.com/language/phrases/georgian.php
- Georgian travel phrasebook, spelling and night variants: https://en.wikivoyage.org/wiki/Georgian_phrasebook
- Georgian grammar/stylistics reference on night wishes: https://iverieli.nplg.gov.ge/bitstream/1234/405760/1/Qartuli_Enis_Praqtikuli_Stilistika.pdf
- Saudi Arabic Academy (standard shopping questions): https://library.ksaa.gov.sa/links/epubs/ksaa_book_100.pdf
- Egyptian price, politeness and toilet questions: https://iegypttravels.com/blog/learn-some-egyptian-arabic-words-before-you-travel-to-egypt
- Jordanian/Palestinian speech and questions: https://hob-learning.com/blog/17/100-must-know-jordanian-and-palestinian-arabic-phrases
- Levantine usage and regional variants: https://studylevantinearabic.com/common-jordanian-arabic-phrases/
- Moroccan Darija by a Moroccan-language teacher: https://www.dailydarija.com/blog/thank-you-in-moroccan-arabic
- Moroccan questions and polite usage: https://darija.io/how-to-say/where-is-the-bathroom ; https://clevertourists.com/resources/basic-moroccan-arabic-darija-phrases-for-tourists

**Important:** Hebrew pronunciation aids are editorial approximations and cannot represent Georgian velar sounds or all Arabic gutturals and regional vowels exactly. Native-speaker quality review and real device voice/audio checks are still pending. The app must not claim "perfect" or "native-certified" on this basis.

## QA and integration

- New `test/dictionary-georgian-arabic-quality.test.js`: 9 focused checks for canonical/curated consistency, corrected Georgian no/prices/toilet/greetings, Arabic standard vs country variants, exact phonetic matching and no stale pronunciation, regional voice restrictions, explicit dialect and gender warnings, Hebrew-right/audio-left layout, and production-deployment gate.
- **62 / 62 focused dictionary checks across waves 1–8 plus this quality suite passed in isolated JS execution**, not real Playwright.
- Full GitHub Actions `npm test` (unit + browser) must pass before integration to `main`.
- No production deployment: `netlify.toml` still lets only 0-deploy-credit Netlify Deploy Previews build; Production remains skipped, and any preview page viewing can consume general usage credits.
- Existing unrelated draft PR #20 (safe `dist` builder), open PR #3 (PWA), and #9 (trip link rotation) were not edited or merged.

**Recommended next work:** Native-speaker review of the two dictionaries, especially Georgian sounds `ღ/ხ/ყ`, Moroccan dialect spoken TTS (which may be absent on many devices), non-Levantine Arabic regional variants not yet modeled, and identification of other legacy dictionaries with numeric completeness but poor real traveler phrasing.
