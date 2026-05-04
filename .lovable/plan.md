# Plan: Realtime prijsindicatie op publieke boekingspagina

## Status van bestaande logica

De prijsformule is **al gedeeld** als single source of truth in `src/lib/pricing.ts` (`calculateRidePrice`). Deze wordt gebruikt door:
- `PublicBookingForm` (publieke booking)
- Driver Quick Book
- Manager dispatch / completion modal
- Server slaat `price_eur` op zoals door de client meegestuurd in `create_public_booking` RPC

De `PricingConfig` komt **van de server** via `get_public_booking_config(_slug)` → `company_pricing_config` (start_fee_eur, price_per_km, price_per_min, min_price_eur). De boekingspagina ontvangt deze in `config.pricing` en past `calculateRidePrice` toe op de Mapbox-route. Resultaat is daarmee identiek aan wat de manager als kostprijs ziet — geen aparte frontend-formule.

Het echte gat zit in de **UX van de prijssectie**: er is nu geen loading-state, geen route-info (km/min), geen duidelijke fallback bij route-fout, en de "geen pricing"-boodschap staat los onderaan i.p.v. binnen de prijscard.

## Wijzigingen

### 1. `src/components/booking/PublicBookingForm.tsx`

Vervang het huidige prijsblok (lijn 217–228) door één gecombineerde "route + prijs" card met `aria-live="polite"`:

- **Toon enkel als** `pickup && dropoff` zijn geselecteerd (beide gegeocodeerd).
- **`routeStatus === "loading"`** → spinner + label `priceCalculating` + skeleton bar.
- **`routeStatus === "error"`** → `AlertCircle` + label `priceUnavailable`.
- **`routeStatus === "ok"`**:
  - Toon afstand `route.distanceKm.toFixed(1)` km + duur `Math.round(route.durationMin)` min.
  - Als `pricingCfg && price != null`: prominent geschatte prijs (gebruikt al `calculateRidePrice` → garandeert min-price logica en consistentie).
  - Anders: fallback `priceAfterConfirm` (bedrijf heeft geen pricing config geconfigureerd).

De bestaande `useRoute` hook debouncet al 400 ms en cancelt via `AbortController` (mapsClient cachet routes), dus geen extra debouncing nodig.

### 2. `src/i18n/locales/{nl,en,fr}.json`

Voeg drie keys toe binnen `publicBooking.form`:
- `priceCalculating` — "Prijs berekenen…" / "Calculating price…" / "Calcul du prix…"
- `priceUnavailable` — "Prijs niet beschikbaar — geen route gevonden." / "Price unavailable — no route found." / "Prix indisponible — aucun itinéraire trouvé."
- `estimatedPriceLabel` — bestaande `estimatedPrice` blijft als sectie-titel; we laten een korte versie als label binnen de regel. (Indien overbodig kan `estimatedPrice` hergebruikt worden — beslis tijdens implementatie.)

### 3. Geen backend / RPC wijzigingen nodig

- `get_public_booking_config` levert pricing al.
- `create_public_booking` accepteert `_price_eur` zoals client berekent — al consistent.
- Géén nieuwe edge function. Geen nieuwe debounce-laag. Geen extra round-trip per toetsaanslag (route-call gebeurt enkel na geocodeerde adres-selectie, wat al impliceert dat de gebruiker een suggestie heeft gekozen).

## Garanties / output

- **Waar berekening gebeurt**: client past `calculateRidePrice` toe op afstand+duur uit Mapbox Directions; **formule en config komen 100 % van de server** (geen hardcoded tarieven, geen alternatieve formule). Het server-RPC `create_public_booking` slaat exact deze waarde op → identiek aan facturatie.
- **Trigger**: `useRoute` (Mapbox Directions via `public-maps-proxy` edge function). Status `ok` → `useMemo` herberekent `price`.
- **Sync route → price**: `useMemo([pricingCfg, route, routeStatus])` herrekent zodra route verandert.
- **Consistentie**: één `calculateRidePrice` import; `Math.round(x*100)/100` voorkomt rounding-drift.
- **Edge cases**:
  - Geen route → `routeStatus === "error"` → "Prijs niet beschikbaar".
  - 0 km / 0 min → `min_price_eur` wordt automatisch toegepast door `calculateRidePrice`.
  - Geen pricing config → fallback-tekst binnen de card.
  - Snelle wijzigingen → bestaande `AbortController` + 400 ms debounce in `useRoute`.

## Bestanden

- `src/components/booking/PublicBookingForm.tsx` — prijssectie vervangen
- `src/i18n/locales/nl.json`, `en.json`, `fr.json` — 2–3 nieuwe keys
