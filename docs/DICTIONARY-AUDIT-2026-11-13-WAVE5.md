# Perfect Tours | Dictionary audit — Wave 5

**Date:** 2026-11-13. **Release stage:** development only. **Production publishing:** disabled; no manual deployment authorized.

## Source-code work completed

This wave extends the previous 13-expression travel phrasebook with 221 **approximate Hebrew pronunciation reading aids** in 17 native languages / writing codes (13 each):

- Central and Eastern Europe: Bulgarian `bg`, Czech `cs`, Slovak `sk`, Slovenian `sl`, Macedonian `mk`, Hungarian `hu`.
- Northern Europe / Baltics: Danish `da`, Estonian `et`, Finnish `fi`, Icelandic `is`, Latvian `lv`, Belarusian `be`.
- Eastern Mediterranean and Asia: Greek `el`, Armenian `hy`, Azerbaijani `az`, Persian `fa`, Vietnamese `vi`.

33 curated travel wording overrides: questions about prices now ask a complete question (Bulgarian, Danish, Estonian, Icelandic, Latvian, Armenian and Persian); the Czech toilet question now says `kde je záchod?` instead of the mixed-orthography source phrase `kde je zachód?`; the Macedonian good-night phrase uses `ќ` (`лека ноќ`), not `к`; Slovak everyday farewell is `dovidenia`; Slovenian excess stress marks in native spellings are removed; Finnish natural gratitude is `kiitos paljon`; Vietnamese forms use `cảm ơn` / `làm ơn` / `vâng`; Armenian polite request uses `խնդրում եմ`; Azerbaijani polite forms and toilet question were updated; Greek questions include Greek question marks.

For all the overrides, any obsolete Latin romanization is removed. A Hebrew reading aid is returned **only when it matches the precise native source phrase and phrase ID**, not guessed by a general transliterator.

## Verified static coverage of destination catalog data

| Criterion | End of wave 4 | End of wave 5 | Change |
|---|---:|---:|---:|
| Full in all registered destination languages | 170 | **187** | **+17** |
| Primary local language complete | 205 | **222** | **+17** |
| Primary language still incomplete or missing | 47 | **30** | **−17** |
| Primary complete but another registered language incomplete | 35 | **35** | 0 |
| Countries / territories represented | 252 | 252 | 0 |

**Newly fully complete data guides**: Bulgaria, Czechia, Slovakia, Slovenia, North Macedonia, Hungary, Denmark, Estonia, Finland, Iceland, Latvia, Vietnam, Belarus, Cyprus, Armenia, Azerbaijan and Iran.

There are 30 destinations without a complete primary language, including Antarctica (which does not have a local official language), so **29 genuine primary local-language gaps** remain. An additional 35 destinations have a complete primary language but one or more incomplete additional language dictionaries. See `DestinationCatalog.list()` combined with `DestinationPhraseLibrary.lookup(language.code,country.code)` for exact audit calculation.

**Definition of 'complete':** 13 native phrase strings, each with a matching Hebrew reading aid. This is a measurable *data-coverage criterion*, not a certification of linguistic quality, dialect suitability, device audio availability or native-speaker pronunciation.

## Important limitations and safeguards

1. Hebrew transcriptions are editorial **approximations** and have **not** undergone review by verified native speakers. In Danish, Icelandic, Estonian, Hungarian and other languages, several sounds cannot be represented exactly by Hebrew spelling.
2. Vietnamese is a tonal language. **Hebrew reading aids do not encode all Vietnamese tones** and cannot guarantee intelligible spoken pronunciation. The native spelling and, when available, the device voice are important; independent language review is still needed.
3. Formality levels differ, especially in Azerbaijani and Armenian. Phrases should be checked in context rather than assumed interchangeable word-for-word translations.
4. Persian colloquial price `این چنده؟` is intended for everyday shopping. Other formal and regional variants are not automatically represented.
5. A matching device text-to-speech voice may not be installed for any given language. The existing in-app speaker control must not fall back to a different language.
6. Security: no private trip data, authentication, API secrets or Supabase records were modified. Netlify's Git-triggered `[build] ignore = "exit 0"` remains in `main` and in the development branch. This prevents Git-triggered builds but does not prevent separate manual/API deploys.
7. Content source is derived from the existing shared Wiktionary-adapted multilingual phrase list under CC BY-SA, with editorial corrections; see [dictionary-attribution.md](dictionary-attribution.md). These are not native-speaker-vetted phrasebooks.

## Editorial reference links

- Czech: https://en.wikivoyage.org/wiki/Czech_phrasebook
- Bulgarian: https://www.fsi-language-courses.org/fsi-bulgarian-basic-course/1-getting-around-greetings-and-general-phrases/
- Slovenian: https://www.zlus.si/wp-content/uploads/2019/11/Prva-enota-DOBRODOSLI.pdf
- Danish: https://www.govinfo.gov/content/pkg/GOVPUB-W-a1a495aa83b4e1ab38414260c286b9d9/pdf/GOVPUB-W-a1a495aa83b4e1ab38414260c286b9d9.pdf
- Icelandic: https://www.dsgn.is/pages/icelandic-phrases/is
- Finnish: https://uusikielemme.fi/finnish-grammar/syntax/constructions/how-to-be-polite-in-finnish
- Armenian: https://www.tourismarmenia.org/tours/English-ArmenianTalkingTravelPhrasebook.pdf
- Azerbaijani (official tourism vocabulary): https://azerbaijan.travel/useful-vocabulary
- Azerbaijani polite usage: https://azerbaijani.edu.az/pages/sociolinguistically-speaking
- Persian travel phrasebook: https://en.wikivoyage.org/wiki/Persian_phrasebook
- Persian travel price question: https://kahibaro.com/course/49-persian/3616-shopping-and-prices
- Vietnamese formal vs informal politeness: https://citeseerx.ist.psu.edu/document?doi=43ebd5987715f9b653b1c49cb805b5f530e18c27&repid=rep1&type=pdf

These references support selected translations and editorial choices, **not** independent confirmation of every Hebrew transcription.

## Testing and release rule

- `test/dictionary-language-wave5.test.js`: 17 × 13 exact Hebrew/native pairs, anti-fabrication guard, specific phrase corrections, all earlier language minimums, 252-country metrics and RTL dictionary column layout.
- **27 dictionary tests from waves 1–5 passed in an isolated V8 model run**, without external services. Full repository unit + Playwright tests are still required before merge.
- Merge only after green CI, preserving the no-publish lock. **Do not publish or change Netlify build/billing settings without owner authorization.**

## Next set

Remaining language work includes Catalan (Andorra and Spain), Bangla, Amharic, Lithuanian, Khmer, Kazakh, Nepali, Uzbek and multiple smaller-language destinations. Prioritize accurate native data sources and independent language review, not generic transliteration of missing phrases.
