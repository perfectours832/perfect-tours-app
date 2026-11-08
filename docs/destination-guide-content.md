# Destination guide content

`destination-guides-data.js` contains shared destination content, separate from customer trips and Supabase. It exports the same deeply frozen `{version: 1, guides: [...]}` object through `DestinationGuideData` in the browser and CommonJS in Node. Georgia (`GE`) is the first content entry, not the application's default destination. The catalog resolves an existing trip's destination through country and city names/aliases; unmatched or ambiguous destinations should show the guide's empty state. US state references (including Atlanta and United States) are explicitly excluded from the Georgia country guide.

## Adding a country

Add another object to `guides`, with a unique ISO country code and bilingual `names`, `summary`, and image `alt`. Country and city `aliases` help resolve existing destination text without rewriting stored customer data. Include `excludedAliases` where country names collide with unrelated places. Give each city its actual IANA `timezone` and a `weatherQuery`; include a capital for the clearly labelled fallback when no particular city is known. Multiple time zones require city-specific entries rather than a single country's assumed time.

Use language codes and exact speech locales in `languages`; `currency.code` is an ISO currency code, not an exchange rate. Link to external up-to-date conversion and weather pages. `population` must have a value, observation date (`asOf`) and source ID. Each factual text or service entry links to `sources` through `sourceId`, and each source has an editorial `checkedAt` date. This is the date content was checked, not a promise that external information remains current.

`facts`, `tips`, `transport` and `customs` contain bilingual `text`. Optional `embassy`, `chabad` and `kosher` arrays contain bilingual `name` and `text`, an official `url`, and only verified `phone`/`address` strings. Leave fields absent when not verified. Do not fill missing service information with demonstration data. Country guides must not include customer documents, private links, credentials or invented operational actions.

Each phrase has a stable `id`, Hebrew `he`, English `en`, original-script `native`, approximate `pronunciationHe`, romanised `pronunciationEn`, a `sourceId`, and nullable `audioUrl`. Future recorded audio can populate `audioUrl` without changing phrase identity. Hebrew phonetic spelling cannot reproduce every Georgian sound and is explicitly labelled approximate; a native speaker review would improve it. Browser speech must use the phrase's native text with an installed voice matching the guide language; a default voice in another language is not a valid fallback.

## Georgia verification record — 8 November 2026

| Content | Source and editorial notes |
| --- | --- |
| Population | [Geostat population table](https://www.geostat.ge/en/modules/categories/41/population): **3,941.1 thousand as of 1 January 2026**, stored as 3,941,100. The official table rounds to one decimal place in thousands. This is a dated statistic, not a live counter. Older pre-census figures differ; do not substitute an old 2025 press release. |
| Capital | [Georgia Travel — Tbilisi](https://georgia.travel/cities-towns/tbilisi), official tourism source. |
| Language | [Georgia Travel — Communication in Georgia](https://georgia.travel/coming-to-georgia/communication-in-georgia). The included practical language is Georgian (`ka`, `ka-GE`). |
| Currency | [National Bank of Georgia — Georgian lari](https://nbg.gov.ge/en/georgian-money/georgian-lari) and [official tourism currency information](https://georgia.travel/coming-to-georgia/currency). Currency is GEL; no exchange rate is stored or labelled a representative rate. |
| Local time | IANA zone `Asia/Tbilisi`, evaluated by the runtime's `Intl` time-zone database. Israel comparison should use `Asia/Jerusalem` at the same instant; do not hard-code a difference or daylight-saving calendar. |
| Three facts | [UNESCO's Georgia inventory](https://ich.unesco.org/en/state/georgia-GE?cp=GE&info=elements-on-the-lists&topic=en-state): qvevri winemaking, the living culture of three Georgian writing systems, and Georgian polyphonic singing. Summaries are paraphrased. |
| Emergency number | [Georgian Ministry of Internal Affairs — 112](https://mia.police.ge/en/lepl/lepl112): unified emergency contact for police, ambulance and fire. No unverified alternate numbers are included. |
| Israeli embassy | [Embassy of Israel — Contacts](https://embassies.gov.il/georgia/en/contacts): 154 Davit Aghmashenebeli Ave, Tbilisi; published main/operator contact **+995 32 2556500**. Hours and appointment rules are deliberately left to the official page. |
| Chabad House | [Chabad Tbilisi's own visitor page](https://chabadtbilisi.ge/en/chabad-house/): 7 Bambis Rigi Street; published office phone **+995 32 2429770**; published WhatsApp **+995 551 009655**. The house and the separate synagogue have different addresses; do not merge them. |
| Kosher food | [Dairy kitchen at Chabad House](https://chabadtbilisi.ge/en/food/762/), the operator's own listing at 7 Bambis Rigi Street. No opening hours, prices or promises of current availability are stored. |
| Transport | [Tbilisi Transport Company — About us](https://ttc.com.ge/en/about-us) confirms metro and municipal bus operations. The user link goes to the [official TTC site](https://ttc.com.ge/en). No fares or schedules are copied into the guide. |
| Customs and practical advice | [Georgia Travel's Tbilisi tips](https://georgia.travel/travel-tips-for-exploring-tbilisi), [useful phrases](https://georgia.travel/coming-to-georgia/useful-phrases), currency and language pages. Tips are editorial recommendations, not quoted regulations or guarantees. |
| Pocket phrases | Original spelling and romanisation cross-checked against [Omniglot's Georgian phrases](https://www.omniglot.com/language/phrases/georgian.php), with the polite “please” form from the [Wikivoyage Georgian phrasebook](https://en.wikivoyage.org/wiki/Georgian_phrasebook); greetings also match Georgia Travel. Hebrew phonetics are editorial approximations. |
| Photo | [Gergeti Trinity Church and Mt. Kazbeg 03](https://commons.wikimedia.org/wiki/File:Gergeti_Trinity_Church_and_Mt._Kazbeg_03.jpg), Braveheart, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Local display asset: `assets/destinations/georgia.jpg`; photograph credit and licence are retained in the data. |

The one short phrase sourced from Wikivoyage is attributed to Wikivoyage contributors above; the source page and [CC BY-SA 4.0 licence](https://creativecommons.org/licenses/by-sa/4.0/) remain linked. Common short phrases and factual summaries are not presented as an original language course. No medical, visa, entry-requirement or legal advice is included. Contacts and food availability should always be checked on the linked operator's page before travel.

## Deliberately absent

Live exchange-rate numbers, cached forecasts, service opening hours, unsupported destination content, claims of automatic translation, and prerecorded phrase audio are not included. No Supabase schema changes, paid services or API keys are needed for this content module. Future content management can replace the catalog data source while keeping the same guide schema.
