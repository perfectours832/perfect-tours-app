# Perfect Tours — Dictionary wave 6 (development only)

**Audit date:** 2026-11-13
**Branch:** `feature/dictionary-wave6-grounded-20261113`
**Release policy:** No production publishing, no manual deploy, no deployment/billing changes.

## Changes

Five additional language dictionaries now have 13 travel expressions with approximate Hebrew reading aids:

| Language code | Destination(s) affected | Newly aligned Hebrew readings |
|---|---|---:|
| `ca` Catalan | Andorra; Catalan as an additional language of Spain | 13 |
| `lt` Lithuanian | Lithuania | 13 |
| `mt` Maltese | Malta (alongside English) | 13 |
| `kk` Kazakh | Kazakhstan (alongside Russian) | 13 |
| `uz` Uzbek | Uzbekistan (alongside Russian); Uzbek as an additional language of Afghanistan | 13 |
| **Total** | | **65** |

**22 source-phrase wording corrections**, replacing literal, incomplete or misleading travel expressions. The largest improvements:

- Catalan: `perdoni`, `quant costa això?`, `on és el lavabo?`
- Lithuanian: `labas rytas`, `labanakt`, `labai ačiū`, `atsiprašau`, `kiek tai kainuoja?`
- Maltese: `kemm jiswa dan?`, `fejn hu t-tojlit?`
- Kazakh: polite `Сәлеметсіз бе?`, `Рақмет`, `Көп рақмет`, `Өтінемін`, `Сау болыңыз`, `Бұл қанша тұрады?`, `Дәретхана қайда?`
- Uzbek: `katta rahmat`, `iltimos`, `kechirasiz`, `bu qancha turadi?`, `hojatxona qayerda?`

The dictionary source is an existing shared CC BY-SA multilingual phrase dataset with documented localized overrides. Its existing attribution remains in [dictionary-attribution.md](dictionary-attribution.md).

Hebrew phonetics are keyed to exact language + phrase ID + normalized native spelling. Corrections discard obsolete Latin romanizations rather than displaying unrelated pronunciations.

## Coverage: computed from all 252 real guide records

| Category | Previous wave 5 | Wave 6 | Gain |
|---|---:|---:|---:|
| Fully complete in all registered languages | 187 | **192** | **+5** |
| Primary local language complete | 222 | **227** | **+5** |
| Primary language missing or incomplete | 30 | **25** | **−5** |
| Primary complete, but additional language incomplete | 35 | **35** | 0 |
| Country/territory records | 252 | 252 | unchanged |

**Newly fully complete:** Andorra, Lithuania, Malta, Kazakhstan, Uzbekistan. Spanish Catalan-language coverage and Afghanistan's additional Uzbek-language coverage also improve, but **those country entries remain incomplete** due to other registered languages.

Remaining 25 destinations without complete primary language include Antarctica, which has no configured native-language dictionary, and 24 countries/territories with genuine gaps.

**What "complete" means:** all 13 travel expressions have an actual native phrase and matching Hebrew phonetic aid. This is a *data completeness* measure, **not** native-speaker approval, guaranteed pronunciation, language-learning certification or actual sound support on each device.

## Editorial source references

- Catalan phrasebook (exact travel questions): https://courses.easycatalan.org/lli%C3%A7%C3%B3/les-expressions-basiques/
- Catalan common phrases and pronunciation: https://en.wiktionary.org/wiki/Appendix:Catalan_phrasebook
- Lithuanian visitor phrases (official Vilnius tourism): https://www.govilnius.lt/visit-vilnius/latest-tips/essential-lithuanian-words-and-phrases
- Lithuanian variants: https://www.omniglot.com/language/phrases/lithuanian.php
- Maltese phrasebook and practical questions (UK FCDO): https://www.gov.uk/government/publications/malta-prisoner-pack/malta-legal-and-prison-systems
- Maltese greetings, including good-night: https://www.omniglot.com/language/phrases/maltese.php
- Kazakh travel phrases: https://www.kazakhstantourism.org/language-in-kazakhstan/
- Kazakh phrasebook (Kazakhstan tourism): https://www.kazakh.travel/en/blog/kazakh-greetings-phrases
- Uzbek travel phrasebook: https://exploreuzbekistan.uz/en/travel/phrasebook/
- Uzbek phrasebook (university educational text, including thanks and excuse-me): https://tsuull.uz/sites/default/files/phrase_book_final_23_feb_2022_word_0.pdf

These references support the chosen native expressions. **The Hebrew pronunciation guidance remains editorial approximation without native-speaker certification**. Catalan pronunciation varies by region; Maltese contains sounds and letter combinations hard to model in Hebrew; Kazakh `ә`, `ң`, `ө`, `қ` are not represented perfectly; Uzbek `q`, `x`, `oʻ` are approximated. For important interactions, show the native text to locals or use a verified in-device speech voice.

## Testing

- Added `test/dictionary-language-wave6.test.js` with **7 deterministic tests**: 65 exact-match pairs, 22 corrections, legacy language regression, full-catalog coverage, fixed RTL two-column layout (Hebrew meaning and phonetic on the right; audio above native phrase on the left), and deploy lock.
- The release-lock test prevents accidentally removing `[build] ignore = "exit 0"` from `netlify.toml` without CI failure.
- **7/7 focused wave-6 tests passed in isolated JS execution.** GitHub Actions browser regression must pass before merging to `main`.
- Do **not** publish to production. A Netlify `ignore` command skips Git-triggered builds but does **not** block manual/API deploys or necessarily prevent preview status entries. No backend or customer records were touched.

## Next targeted improvements

Prioritize Bengali, Nepali, Khmer, Kyrgyz, Tajik and source validation of smaller country languages. Israel's Hebrew-language phrasebook needs a separate usability decision: native Hebrew phrases already read in Hebrew, so duplication of phonetic text should not be fabricated solely to increase numeric completion.
