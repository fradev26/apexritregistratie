# Adres-autocomplete + automatische routeprijs (Mapbox)

## Provider
**Mapbox** voor zowel adres-autocomplete als routing.
- Search Box / Geocoding API → adressuggesties + lat/lng
- Directions API (`driving-traffic` profile) → afstand (km) + duur (min)

## Eénmalige setup
- Nieuwe runtime secret: `MAPBOX_TOKEN` (toegevoegd via `add_secret`).
- Eén edge function `maps-proxy` proxied beide endpoints met JWT-verificatie + per-user rate limiting. Reden: token blijft server-side, geen lekken in bundle, en we voorkomen dat één rogue chauffeur ons quotum opmaakt.

```text
Browser ── supabase.functions.invoke('maps-proxy', { op:'autocomplete', q, lng, lat })
         ── supabase.functions.invoke('maps-proxy', { op:'directions',  origin:[lng,lat], dest:[lng,lat] })
            └─ Edge: validate session → call Mapbox → return slimme JSON
```

## Datacontract

```ts
// autocomplete
{ op:'autocomplete', q:string, sessionToken:string, proximity?:[lng,lat] }
→ { suggestions: [{ id, label, address, lng, lat, place_type }] }

// resolve (Search Box vereist een retrieve-call voor exacte coords)
{ op:'retrieve', id:string, sessionToken:string }
→ { address:string, lng:number, lat:number }

// directions
{ op:'directions', origin:[lng,lat], dest:[lng,lat] }
→ { distanceKm:number, durationMin:number }
```

## State in `NewRideDialog.tsx`

Vervang de huidige losse `pickupAddress` / `dropoffAddress` strings door gestructureerde objecten:

```ts
type Place = { address:string; lng:number; lat:number } | null;
const [pickup,  setPickup]  = useState<Place>(null);
const [dropoff, setDropoff] = useState<Place>(null);
const [route,   setRoute]   = useState<{ km:number; min:number } | null>(null);
const [routeStatus, setRouteStatus] = useState<'idle'|'loading'|'ok'|'error'>('idle');
const [priceManuallyEdited, setPriceManuallyEdited] = useState(false);
```

`canSubmit` = `pickup && dropoff && routeStatus==='ok' && !submitting` (strikt, zoals gekozen).

## Nieuwe componenten

1. **`src/components/ui/address-autocomplete.tsx`**
   - Wrapper rond `<Command>` + `<Popover>` (al beschikbaar via shadcn).
   - Props: `value:Place`, `onChange(Place)`, `placeholder`, `proximity?`, `id`.
   - Debounced (350 ms) `op:'autocomplete'`. Bij item-klik → `op:'retrieve'` → `onChange`.
   - Toont waarschuwing onder veld als gebruiker tekst typt maar geen suggestie kiest → zet `Place=null` (= "ongeldig", blokkeert submit).
   - "Mijn locatie" knop blijft bestaan: doet `getCurrentPosition` → `op:'autocomplete'` met `reverse=true` om een mooi adres terug te krijgen.

2. **`src/hooks/useRoute.ts`**
   - Input: `pickup`, `dropoff`. Debounce 400 ms; cache (`Map` met key `${oLng},${oLat}|${dLng},${dLat}`); cancellation via `AbortController`.
   - Output: `{ km, min, status, error }`.
   - Roept `op:'directions'` aan via `supabase.functions.invoke`.

3. **`supabase/functions/maps-proxy/index.ts`** (nieuw)
   - Imports `corsHeaders` van supabase-js cors.
   - Verifieert JWT (Authorization header). 401 bij ontbreken.
   - In-memory rate limit (60 req/min per user) — voldoende voor MVP, gedocumenteerd.
   - Zod-validatie van body. 400 op fout.
   - Fetcht Mapbox; retourneert genormaliseerde JSON. Errors → 502 met code.

## Auto-prijslogica (gedeeld, géén duplicatie)

In de dialoog:

```ts
useEffect(() => {
  if (routeStatus !== 'ok' || !route) return;
  if (priceManuallyEdited) return;
  const auto = calculateRidePrice(pricing, route.km, route.min);
  setPriceEur(auto.toFixed(2));
}, [route, routeStatus, pricing, priceManuallyEdited]);
```

**Reset bij adreswijziging** (zoals gekozen): wanneer `pickup` of `dropoff` verandert
(`useEffect` op die twee), zetten we `priceManuallyEdited=false` zodat de volgende
`useRoute`-resultaat opnieuw auto-vult. Manuele edit zet de flag op `true` (in
`PriceInput.onChange`-callback uit de dialog).

Géén nieuwe formule — dezelfde `calculateRidePrice(pricing, km, min)` die backend/UI al deelt. Dat garandeert frontend↔backend consistentie.

## UI feedback onder bestemmingsveld

```text
[Bestemming  ......................................]
ⓘ Route berekenen…             ← routeStatus === 'loading'
✓ 7,3 km · 14 min               ← ok (formatted via Intl.NumberFormat 'nl-BE')
⚠ Route niet beschikbaar        ← error
                                 (verborgen wanneer pickup of dropoff incompleet)
```

Toast bij submit-poging zonder geldige route: `t('driver.newRide.routeRequired')`.

## Edge cases

| Geval | Gedrag |
|---|---|
| Gebruiker typt adres maar kiest geen suggestie | `Place=null`, veld krijgt `aria-invalid`, submit geblokkeerd |
| Mapbox down / 5xx | `routeStatus='error'`, "Route niet beschikbaar", retry-knopje, submit geblokkeerd |
| Identieke pickup=dropoff | API geeft 0 km/0 min → fallback `min_price_eur` blijft via `calculateRidePrice` |
| Zeer korte rit | Auto-prijs = `max(min_price, formule)` — al afgedekt in `calculateRidePrice` |
| Geen `company_pricing_config` | `useCompanyPricing` warned 1× per tenant (bestaand gedrag), prijs = 0,00 |
| Snelle adreswijziging | `AbortController` annuleert vorige Directions-request; cache voorkomt heen-en-weer-flicker |
| Rate limit gehaald | 429 → "Te veel aanvragen, even wachten" + status `error` |

## Performance / UX
- Autocomplete-debounce **350 ms**, Directions-debounce **400 ms**.
- Per-input session token voor Mapbox Search Box (kostenefficiënt: 1 sessie = autocomplete-heen-en-weer + 1 retrieve gefactureerd als 1 transactie).
- Module-level `Map<string,{km,min}>` cache (max 50 entries, FIFO) zodat heen-en-weer-tikken in adresveld geen extra calls doet.

## i18n (NL/EN/FR) — `driver.newRide.*`
- `routeCalculating` — "Route berekenen…" / "Calculating route…" / "Calcul de l'itinéraire…"
- `routeUnavailable` — "Route niet beschikbaar" / "Route unavailable" / "Itinéraire indisponible"
- `routeSummary` — "{{km}} km · {{min}} min" (gedeeld)
- `routeRequired` — "Selecteer geldige adressen voor je een rit aanmaakt"
- `addressSelectFromList` — "Kies een adres uit de suggesties"

## Bestanden
**Nieuw**
- `supabase/functions/maps-proxy/index.ts`
- `src/components/ui/address-autocomplete.tsx`
- `src/hooks/useRoute.ts`
- `src/lib/mapsClient.ts` (typed wrapper rond `supabase.functions.invoke('maps-proxy', …)`)

**Aangepast**
- `src/components/driver/NewRideDialog.tsx` — Place state + autocomplete + route summary + auto-fill effect + manuallyEdited tracking + strikte `canSubmit`
- `src/i18n/locales/{nl,en,fr}.json`

## Volgorde van uitvoer
1. Vraag `MAPBOX_TOKEN` via `add_secret` — wacht op gebruiker.
2. Edge function `maps-proxy` + deploy.
3. Frontend hooks + `AddressAutocomplete` component.
4. Integratie in `NewRideDialog` + i18n.
5. Memory note bijwerken: nieuwe entry "Mapbox Routing & Autocomplete".

## Out of scope
- Geen autocomplete in de manager-dialog (pas op dat hetzelfde patroon later kan hergebruiken; zie nieuwe component).
- Geen herberekening van prijs op het moment van rit-completion — daar gebruiken we nog steeds GPS-tracker afstand zoals in `RideCompletionDialog` afgesproken.
