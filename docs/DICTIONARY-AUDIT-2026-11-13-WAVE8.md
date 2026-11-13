# Perfect Tours — Dictionary audit, wave 8

**Audit date:** 2026-11-13  
**Branch:** `feature/dictionary-wave8-ireland-cambodia-laos-20261113`  
**Release rule:** Development and integration to `main` ONLY; no production publishing, manual Netlify builds or API-triggered deploys.

## Changes implemented

Four additional native languages have 13 expressions with **original, approximate Hebrew reading aids**:

| Language | Destinations benefited | New Hebrew readings |
|---|---|---:|
| Irish `ga` | Ireland, primary | 13 |
| Afrikaans `af` | Namibia, additional; South Africa, primary | 13 |
| Khmer `km` | Cambodia, primary | 13 |
| Lao `lo` | Laos, primary | 13 |
| **Total** | | **52** |

There are **21 native-source phrase corrections** replacing incomplete/inaccurate travel vocabulary:

- Irish: `slán` for goodbye, `'Sea` and `Ní hea` as *limited copular responses*, and `Cé mhéad é seo?` as the shopping price question.
- Afrikaans: separate `goeienaand` / `goeienag`, ordinary `goeiemôre`, respectful excuse-me `verskoon my`, full `hoeveel kos dit?` price question.
- Khmer: repaired morning `អរុណសួស្តី` and evening `សាយ័ណ្ហសួស្តី`, common thank-you-very-much `អរគុណច្រើន`, an actual price question `ថ្លៃប៉ុន្មាន?`, and toilet question `តើបង្គន់នៅឯណា?`.
- Lao: time-specific greetings, common night-wish `ຝັນດີ`, complete thanks `ຂອບໃຈຫຼາຍ`, conventional farewell `ລາກ່ອນ`, and full price/toilet questions `ລາຄາເທົ່າໃດ?` and `ຫ້ອງນ້ຳຢູ່ໃສ?`.

Strict mapping: a Hebrew reading aid is matched to its phrase ID and exact normalized native spelling. If the native phrase changes, an old pronunciation/romanization is not silently reused.

## Truthful linguistic caveats in the actual UI

- **Ireland:** Irish does not have single universal standalone yes/no answers for all kinds of questions. `'Sea` / `Ní hea` are context-limited copular forms; the visible Hebrew row says **"תלוי בשאלה"**, not an unqualified general answer.
- **Cambodia:** `ច៎ា` is the affirmative often spoken by women; male speakers commonly use `បាទ`. The corresponding Hebrew label now says **"צורה לנשים"**. **This does not yet offer a choice of gender-specific audio.**
- **Israel:** native Hebrew `he` phrases are not missing Hebrew phonetics; they are already written in Hebrew. The interface now shows **"הביטוי כבר כתוב בעברית"** and does not attach a misleading missing-pronunciation warning. The 13 native Hebrew expressions are left unchanged; no fake duplicate phonetic data was created. The metric below is still the *strict* phonetic-data measure and **does not count Israel as complete**; a separate Hebrew-native-exemption criterion may be considered later.
- **Tonal Lao:** the Hebrew reading aids cannot represent all lexical tones accurately; rely on native script and a matching verified speech voice if available. Khmer has register/vowel distinctions that cannot always be rendered by Hebrew. Gaelic and Afrikaans accent and dialect variation remains.

**None of the Hebrew pronunciation aids are native-speaker certified.** Completeness is a data-presence measure only; a visitor may still need to show the local phrase on their phone to a local speaker. Audio plays only if the device has a voice of the requested language.

## Data coverage audit (Antarctica deliberately excluded from backlog)

| Metric | After wave 7 | After wave 8 | Difference |
|---|---:|---:|---:|
| Complete in all registered languages | 197 | **201** | +4 |
| Primary registered language complete | 232 | **236** | +4 |
| Primary incomplete, not counting Antarctica | 19 | **15** | −4 |
| Primary complete, but secondary incomplete | 35 | **35** | unchanged |
| Reference catalog entries | 252 | 252 | unchanged |

**Newly complete:** Ireland (`IE`), Cambodia (`KH`), Laos (`LA`), Namibia (`NA`). South Africa (`ZA`) gets a complete primary Afrikaans dictionary but **remains incomplete overall** due to Ndebele and Sesotho secondary-language gaps.

The **15 primary-language pending, excluding Antarctica** are: Afghanistan, Bhutan, Eritrea, Ethiopia, Faroe Islands, Greenland, Israel (special Hebrew-native display case), Sri Lanka, Myanmar, Maldives, Rwanda, Somalia, Turkmenistan, Vanuatu, Samoa.

**Definition of data-complete:** 13 distinct native phrases with 13 *aligned Hebrew phonetics* for the selected language. These are not guaranteed to be linguistically error-free or audible on a user's device.

## Editorial references (native phrases, not Hebrew sound-guide certification)

- Irish grammar and tourist expressions: https://en.wikivoyage.org/wiki/Irish_phrasebook
- Irish tourist question and variants: https://www.omniglot.com/language/phrases/irish.php
- Irish shopping prices: https://www.theintrepidguide.com/irish-gaelic-phrases-and-words/
- Afrikaans greetings and travel questions: https://www.omniglot.com/language/phrases/afrikaans.php
- Khmer spelling and spoken gender variations: https://en.wikivoyage.org/wiki/Khmer_phrasebook
- Khmer greetings and everyday travel: https://koilingua.com/en/khmer-phrasebook/greetings-en-khmer
- Khmer pronunciation and practical phrases: https://www.tourismcambodia.com/tripplanner/general-travel-information/learn-khmer.htm
- Lao greetings, gratitude, register: https://preply.com/en/blog/lao-travel-phrases/
- Lao shopping price and bathroom questions: https://koilingua.com/en/lao-phrasebook/basic-questions-kham-tham-phuen-than-lao-phrasebook
- Lao grammar reference: https://www.omniglot.com/language/phrases/lao.php
- Underlying shared multilingual phrase data license and attribution: [dictionary-attribution.md](dictionary-attribution.md)

These sources support *selected original-language phrases*. Hebrew transcriptions are editorial approximations and must still be reviewed by appropriate native speakers.

## Tests and rollout

- `test/dictionary-language-wave8.test.js` verifies all 52 native/phonetic pairings, phrase corrections, Gaelic and Khmer on-screen warning labels, truthful Hebrew-native UI, fixed RTL two-column dictionary layout, previous completed languages, 251-country audit excluding Antarctica, and Netlify Git-deploy lock.
- Offline dictionary test suites 1–8 must pass before PR creation; full unit and Playwright browser tests in GitHub Actions must pass before merge.
- Preserve `netlify.toml` `[build] ignore = "exit 0"` and add `[skip netlify]` at PR opening and merge; this does not guarantee manual/API releases are blocked. No publication is authorized.

## Next quality priorities

Source-backed completion of primary languages for Sri Lanka, Ethiopia, Myanmar and Turkmenistan; special handling for Hebrew-native Israel is now user-friendly, but its data coverage remains deliberately strict. Improve additional secondary languages before claiming complete 251-country multilingual coverage.
