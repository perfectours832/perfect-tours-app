# Universal country guides

The `DestinationGuide` UI is unchanged. The catalog now loads:
1. Editorial guides from `destination-guides-data.js` (currently Georgia).
2. A worldwide fallback from `destination-country-reference.js`.

The fallback contains approximately 250 ISO territories/countries, names in Hebrew and English, capitals, currencies, languages, flags, and where unambiguous IANA time zones. Supported city aliases include Athens, Rhodes, Santorini, Crete, Rome, Paris, Phuket, etc. The country is resolved from the saved `trip.destination` string without changing existing trip records.

## Scope
- Greece includes richer content: Greek phrasebook, facts, city aliases, and links for traveller services.
- Every fallback guide provides the same six-card layout, useful traveller links, helpful notes, and an optional translation phrase list. Directories for embassies, Chabad and kosher food are **search tools**, not verified local business listings.
- Population is fetched non-blockingly from the World Bank public API. If unavailable, the card displays an unavailable state with a source link rather than an invented figure or year. Data sources and observation dates appear when the API responds.
- A country with multiple time zones shows a local clock only when the selected city has an explicit IANA time zone. Unknown cities default to a documented capital if known, and ambiguous country matches are not assigned.
- For countries without their own edited guide, there is no claim of curated attractions, verified emergency services, restaurants, accommodations, or exhaustive Hebrew phonetics. Use editorial modules to deepen guides later.
- No customer identifiers, document links or itinerary fields are sent to the external World Bank API; only the selected ISO country code is used.
- The original Georgia guide and all existing customer data remain unchanged.

## Attribution
- Country name, capital, language and currency reference: [annexare/Countries](https://github.com/annexare/Countries), MIT.
- Country timezone reference: [ramazancetinkaya/global-timezone-tracker](https://github.com/ramazancetinkaya/global-timezone-tracker), MIT.
- Population data (when available): [World Bank SP.POP.TOTL](https://data.worldbank.org/indicator/SP.POP.TOTL).
- Greece curated facts/phrases: links to UNESCO, Visit Greece and Wikivoyage in the guide itself.

## QA before production
1. Enter `יוון`, `אתונה`, `רודוס`, `איטליה`, `פוקט` in a TEST ONLY trip and open the client's Destination tab.
2. Confirm Greece shows six tiles, the travel panel, local phrasebook, and collapsed facts/tips.
3. Confirm Georgia's existing curated content is identical and country names remain correct in English.
4. Verify population data and its date/source when available, or a clear unavailable state with a link.
5. Check `יוון ואיטליה` and `טיול ליוון ולאיטליה` do not silently show either country as a single destination.
6. Check Android physical device, invalid links, large text, and RTL; do not change real clients for tests.
7. Merge/publish only with the owner's explicit release approval.
