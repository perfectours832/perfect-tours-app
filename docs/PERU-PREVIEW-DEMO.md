# Peru 3-day mobile itinerary — owner visual QA

Preview-only interactive itinerary in the real Perfect Tours client app. Dates: 18–20 May 2027. Synthetic schedule only; no flights, real client, tickets, reservations, personal documents or paid APIs.

Day 1: Cusco acclimatization, Plaza de Armas, lunch, San Blas, viewpoint, overnight in Cusco (6 entries).
Day 2: Chinchero, Moray, Urubamba lunch, Ollantaytambo, train to Aguas Calientes, overnight (7 entries).
Day 3: bus to Machu Picchu, site visit (pending booking), bus back, lunch, train to Ollantaytambo, car to Cusco (6 entries).

Operational checks BEFORE any actual customer use: altitude, current opening hours, approved Machu Picchu circuit and entrance time, exact rail ticket/station, bus from Machu Picchu Pueblo/Aguas Calientes, weather, dietary preferences and transport. Nothing is confirmed or booked. https://www.perurail.com/faq/ ; https://visitaareasnaturales.sernanp.gob.pe/en/anps/historic-sanctuary-of-machupicchu/

Visual asset sources and licensing checks: Wikimedia Commons Special:FilePath photos, publicly credited on their respective pages. Before real customer distribution, confirm author/license/attribution and where needed include full CC BY/CC BY-SA author and license credits. Files: Plaza de Armas Cusco, Peru.jpg (karlnorling); Plaza de Armas - Cusco.jpg (Joachim Pietsch/MrPanyGoff); San Blás - Cusco.jpg; Sacsayhuaman, Cusco.jpg; Ollantaytambo terraces.jpg (Bcasterline/public domain); Moray.jpg; Machupicchu vista panorámica.jpg; Machu Picchu Up-close Panorama.jpg (Wikianp CC BY-SA 4.0); Chinchero.jpg; Aguas Calientes, Peru (Unsplash).jpg (CC0). File names refer to pages under https://commons.wikimedia.org/wiki/File:.

Safety: demo query parameter is only enabled on an exact Netlify Deploy Preview host or localhost. No Supabase client/network, no live customer reading/writing and no feedback form saves. Preview mode read-only. The active app uses real ClientView day navigation, accordion and CSS. User-facing text contains no TEST string; a non-misleading illustrative label says there are no bookings.

Definition of done: all 19 entries render over three days, all collapsed activity headings identical height, a second card closes the first, no horizontal overflow, client interactive navigation remains working; owner Android review still needed, not a production-ready itinerary.