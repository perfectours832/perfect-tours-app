# Perfect Tours — Dictionary audit, wave 7

**Date:** 2026-11-13  
**Development branch:** `feature/dictionary-wave7-asia-no-antarctica-20261113`  
**Publishing:** FORBIDDEN without owner's explicit permission; Git-triggered Netlify build lock remains `[build] ignore = "exit 0"`.

## Scope — Antarctica deliberately excluded

The owner instructed us **to ignore Antarctica for now**. The international reference catalog still has its genuine 252 country/territory objects, including `AQ`, and this wave does **not** alter or fake an Antarctica language. For primary-language completeness, `AQ` is excluded from the denominator and the remaining backlog.

## Code and phrase improvements

65 new **approximate** Hebrew reading aids (13 items each), connected to exact native-language strings in five dictionaries:

- Bengali `bn` — **Bangladesh (BD)**: replaced incomplete price question, corrected polite apology, please and bathroom query; added a neutral greeting and the complete gratitude phrase. Six native phrase corrections.
- Nepali `ne` — **Nepal (NP)**: 11 corrections to greetings, politeness, affirmative/negative answers, an actual price question, toilet request and visitor-friendly goodbye. Source `सही` was not a natural generic yes.
- Mongolian `mn` — **Mongolia (MN)**: five corrections including replacing the non-standalone grammar suffix `-оорой` with an actual request phrase `Гуйж байна`, adding good night, thanks and a complete cost question.
- Kyrgyz `ky` — **Kyrgyzstan (KG)**: 12 travel-oriented corrections, with polite hello, morning/evening greetings, good night, strong thanks, please, apology, goodbye and full price question.
- Tajik `tg` — **Tajikistan (TJ)**: six corrections to greetings, strong thanks, apology, no and price question; night greeting is distinguished from evening greeting.

**Total: 65 Hebrew aids and 40 native-language wording corrections.** Every changed native phrase suppresses any obsolete romanization from the previous wording; no Hebrew pronunciation is guessed from spelling by a generic algorithm.

## Coverage computed from the real country catalog

| Metric | After wave 6 | After wave 7 | Difference |
|---|---:|---:|---:|
| All registered languages complete | 192 | **197** | +5 |
| Primary language complete | 227 | **232** | +5 |
| Primary language still incomplete **excluding Antarctica** | 24 | **19** | −5 |
| Primary complete but one or more secondary languages incomplete | 35 | **35** | 0 |
| Guides counted for completeness (excluding `AQ`) | 251 | 251 | unchanged |
| Underlying catalog total | 252 | 252 | unchanged |

The five newly fully complete destination records: **Bangladesh, Nepal, Mongolia, Kyrgyzstan and Tajikistan**.

The **19 remaining primary-language backlog entries** are: Afghanistan, Bhutan, Eritrea, Ethiopia, Faroe Islands, Greenland, Ireland, Israel, Cambodia, Laos, Sri Lanka, Myanmar, Maldives, Rwanda, Somalia, Turkmenistan, Vanuatu, Samoa, South Africa. Antarctica is deliberately omitted.

These are **data-coverage metrics only**. A destination counts as full when its registered language(s) have all 13 native expressions and an aligned Hebrew aid. **This is not a native-speaker-approved linguistic-quality rating**, a guarantee of correct tone, accent, dialect or politeness in every situation, or a guarantee of audio availability on the end user's phone.

## Editorial and cultural limitations

- Hebrew reading guides are **approximate editorial aids, not reviewed by a certified native speaker**. Bengali nasal vowels, Nepali aspiration, the front vowels in Mongolian and Kyrgyz, and Tajik dialect differences cannot be reliably conveyed using Hebrew vowels alone.
- Bengali `হ্যালো` is a neutral borrowed hello, rather than a religious greeting. The ordinary `বিদায়` is a formal farewell; conversational `আসি` is also encountered. Not all Bengali speakers use the same regional expressions.
- Nepali `शुभ बिहान`, `शुभ साँझ` and `शुभ रात्री` are literal greetings; everyday interactions may instead use `नमस्ते` regardless of time of day. The phrasebook is not a sociolinguistic validator.
- Mongolian `Гуйж байна` expresses asking/begging; politeness is often conveyed with a verb form rather than an interchangeable stand-alone please. Do not claim exact one-to-one translation for all contexts.
- Kyrgyz and Tajik readings are **not Russian**, despite Russian being an additional registered language for both destinations. Only a matching in-device voice may be offered for playback; no generic English or Russian audio substitution.
- No actual client data, Supabase records, credentials, payment details or production artifacts were edited.

## Reviewed lexical references

- Bengali greeting, shopping prices and everyday politeness: https://foreigndly.app/india/bn/
- Bengali dictionary / source cross-check: https://www.english-bangla.com/pages/translator
- Bengali travel phrasebook: https://en.wikivoyage.org/wiki/Bengali_phrasebook
- Nepali greeting norms and travel questions: https://wikitravel.org/en/Nepali_phrasebook
- Nepali native-script examples: https://omniglot.com/language/phrases/nepali.php
- Nepali tourist greetings: https://nepalitraveller.com/easy-nepali-phrases/
- Mongolian greetings and formal expressions: https://www.omniglot.com/language/phrases/mongolian.php
- Mongolian traveler phrasebook: https://en.wikivoyage.org/wiki/Mongolian_phrasebook
- Kyrgyz words with native-speaker example audio (source only, **not** a downloaded or embedded audio source): https://learn.kg/razgovornik/en
- Kyrgyz traveler greetings: https://visitkyrgyzstan.org/language/
- Kyrgyz phrase alternatives: https://www.omniglot.com/language/phrases/kyrgyz.php
- Tajik practical expressions: https://www.omniglot.com/language/phrases/tajik.htm

Lexical sources substantiate chosen native-language expressions. They **do not validate the original Hebrew phonetic approximations**. Underlying dictionary data copyright/attribution remains in [dictionary-attribution.md](dictionary-attribution.md).

## Tests and integration

- New file: `test/dictionary-language-wave7.test.js` — **8** focused regression tests for 65 exact pairs, travel context, no old romanization leaks, explicit Antarctica exclusion (251 denominator / 19 remaining), Hebrew-right/audio-left layout, all prior language minimums and preserved Netlify publishing lock.
- **42 / 42 dictionary regression tests across waves 1–7 passed in an isolated JS runtime**; this is not the real Playwright/browser integration run.
- Full GitHub Actions unit and Playwright regression run must complete successfully before merging to `main`.
- Keep Netlify Git-triggered deploy lock unchanged. Skip Netlify in PR title and merge commit. **Do not** deploy or publish production.

## Next candidates

Khmer in Cambodia has 13 native strings but phonetics require careful source comparison; Irish and Afrikaans also have partial native expression sets. Israel already has all 13 native Hebrew phrases but needs a special usability approach rather than artificially duplicating Hebrew content as pronunciation.
