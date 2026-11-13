# Perfect Tours — Dictionary audit, wave 4 (development only)

**Date:** 2026-11-13  ·  **Branch:** `feature/dictionary-wave4-balkan-nordic-20261113`  ·  **Production deployment:** prohibited until the owner authorizes it.

## Code changed

- 117 manually curated **approximate** Hebrew reading aids (13 each in 9 written-language variants): Serbian Cyrillic `sr`, Bosnian `bs`, Croatian `hr`, Albanian `sq`, Norwegian `no` (Bokmål-oriented), Norwegian Nynorsk `nn`, Swedish `sv`, Malay `ms`, Swahili `sw`.
- 37 travel-context phrase corrections. Key examples: Croatian `dobra večer`, `oprostite`, `gdje je toalet?`; Serbian `хвала пуно`, `колико то кошта?`; Albanian `ju lutem`, `sa kushton kjo?`; Swedish `hur mycket kostar det?`; Malay `tumpang tanya`, `berapa harga ini?`; Swahili `samahani`, `hii ni bei gani?`.
- **Bokmål/Nynorsk are distinct**: `no`/`nb` show `god morgen`, `vær så snill` and `hvor mye koster det?`; `nn` shows `god morgon`, `ver så snill` and `kor mykje kostar det?`. Do not present Norwegian standard `no` as a substitute for Nynorsk `nn`.
- Audio: use an actual installed `nb` device voice for `no` when available; do **not** borrow `nb` for `nn`. An English voice must never play these phrases. The in-app speaker stays above the native spelling in the left column; the Hebrew meaning and pronunciation stay in the right column.
- Strict code-level phrase matching: an edited native string never inherits Hebrew phonetics for the old spelling.

## Computed coverage from actual destination objects

| Metric | Wave 3 | Wave 4 | Change |
|---|---:|---:|---:|
| All registered guide languages complete | 154 | **170** | **+16** |
| Primary guide language complete | 191 | **205** | **+14** |
| Primary language incomplete or missing | 61 | **47** | **−14** |
| Primary complete but secondary language(s) incomplete | 37 | **35** | **−2** |
| Country / territory objects | 252 | **252** | unchanged |

**16 newly all-language complete guides:** Albania, Åland Islands, Bosnia and Herzegovina, Brunei, Bouvet Island, Croatia, Kenya, Montenegro, Malaysia, Norway, Serbia, Sweden, Svalbard and Jan Mayen, Tanzania, Uganda, Kosovo.

**Important:** Antarctica has no primary language configured; no generic local-language phrases should be fabricated for it. Of the 47 primary-incomplete destinations, 1 is Antarctica and 46 have genuine language-coverage gaps.

## Editorial honesty and remaining risk

1. **Pronunciation is approximate, not native-speaker certified.** Hebrew lacks some native phonemes and stress, especially in Albanian, Scandinavian languages, and Swahili. These are reading aids, not perfect pronunciation guarantees.
2. **'Complete' means only 13/13 native phrases with aligned Hebrew phonetics,** for every registered language. It is not independent linguistic quality approval, a proof of a real mobile device speech voice, or confirmation that all regional dialects are covered.
3. Swedish `snälla` is a *pleading* 'please', not an interchangeable politeness suffix. Malay `tolong` asks for help; `sila` invites or instructs politely. Albanian `ju lutem` is formal; previous `të lutem` was informal. Croatian, Bosnian, and Serbian share grammar and vocabulary, but their spellings, scripts and everyday norms must not be silently interchanged.
4. Nynorsk changes reflect written standards; regional Norwegian accents still vary and speech requires a true `nn` voice when supported. An unavailable Nynorsk voice must not trigger Bokmål audio.
5. Swahili vocabulary spans multiple East African dialects; the provided phrases lean toward widely understood standard Swahili. No local dialect is inferred automatically.
6. The Netlify `[build] ignore = "exit 0"` lock from prior rounds remains in force. **No production release or manual deploy** is authorized; Netlify build hooks or manual deploys may bypass this lock.

## Source and editorial review pointers

- [University of Montenegro — international student survival kit](https://www.test5.ucg.ac.me/skladiste/blog_1023/objava_151313/fajlovi/International%20Students_%20Survival%20Kit_University%20of%20Montenegro.pdf)
- [Croatian phrase introduction — gymnasium resource](https://gimnazija.ziger.hr/uploads/croatian%20language.pdf)
- [Albanian travel phrases and phonetic notes — AlbaniaVisit](https://albaniavisit.com/travel-guide/albanian-words-phrases-for-tourists/)
- [Norwegian phrases — ESN Norway](https://esn.no/content/vocabulary)
- [Norwegian Nynorsk dictionary — Ordbøkene](https://ordbokene.no/eng/search?dict=nn&q=snill&scope=eif)
- [Swedish travel phrases](https://www.stockholmtourism.org/swedish-phrases-tourists/)
- [Malay travel phrases — Malaysia](https://www.routecrate.com/en-us/travel-phrases/malaysia)
- [Swahili phrase reference — George Mason University](https://mason.gmu.edu/~alaemmer/kenya/swahili-phrases.pdf)
- Base lexical data attribution and license remain in [dictionary-attribution.md](dictionary-attribution.md).

Sources help verify expressions and language-specific choices; the Hebrew transliterations are original editorial *approximations*, not copied or certified transcriptions.

## Quality gates

- Wave 4 tests: `test/dictionary-language-wave4.test.js` (117 exact mappings, corrections, alias separation, inherited coverage, 252 destination counts, UI layout).
- Speech tests: `test/destination-speech.test.js` includes Bokmål voice interoperability and safeguards against Nynorsk using Bokmål or English voices.
- Full project regression remains required before merging to `main`.
- Ongoing work: remaining 46 destinations with missing primary-language data and 35 with missing secondary-language data, and actual Android voice/visual accessibility checks.

## Git / deployment state

Code and tests are intended to be merged to `main` once CI passes. **No production deployment** is part of this wave.
