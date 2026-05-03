# Publieke Mapbox proxy voor booking snippet

## Doel
Adres-autocomplete + route-berekening laten werken op `/book/:slug` (en in iframe-embed) zonder dat de bezoeker ingelogd is. Mapbox token blijft server-side, tenant-isolatie blijft gegarandeerd.

## Aanpak

### 1. Nieuwe edge function `public-maps-proxy` (`verify_jwt = false`)
- Body schema = identiek aan bestaande `maps-proxy`, met **verplicht extra `slug`**.
- Slug wordt gevalideerd via bestaande RPC `get_public_booking_config`: alleen tenants met `booking_enabled = true` mogen de proxy gebruiken. Resultaat 60s in-memory gecached per slug.
- Ondersteunde ops: `autocomplete`, `retrieve`, `reverse`, `directions` (zelfde Mapbox calls als `maps-proxy`).
- Mapbox token via bestaande `MAPBOX_TOKEN` secret. Alleen geocoding/directions resultaten worden teruggegeven — geen tenant-data.
- Bestaande `maps-proxy` blijft ongewijzigd → geen regressie voor Driver/Manager.

### 2. Client-laag — `src/lib/mapsClient.ts`
- Introduceer `MapsTransport` abstractie. Default-transport blijft `supabase.functions.invoke("maps-proxy")` (geauthenticeerd).
- Nieuwe export `createPublicMapsTransport(slug)` doet ongeauthenticeerde `fetch` naar `https://<project>.supabase.co/functions/v1/public-maps-proxy` en injecteert `slug` in elke body.
- `mapboxAutocomplete/Retrieve/Reverse/Directions` krijgen optionele `transport` parameter. Bestaande callers blijven werken.

### 3. `AddressAutocomplete` + `useRoute`
- Beide krijgen optionele `transport?: MapsTransport` prop/parameter en geven die door aan de maps-calls. Bestaande callers (Driver/Manager) hoeven niets te veranderen.

### 4. `PublicBookingForm`
- `const transport = useMemo(() => createPublicMapsTransport(slug), [slug])`.
- Doorgeven aan beide `AddressAutocomplete`-velden en aan `useRoute(pickup, dropoff, transport)`.

### 5. Config
- `supabase/config.toml`: nieuw blok `[functions.public-maps-proxy] verify_jwt = false`.

## Beveiliging
- Mapbox-token nooit naar de browser.
- Slug-check zorgt dat alleen actieve booking-tenants gebruik kunnen maken.
- Geen rate limiting in deze edge function (per platform-richtlijn — backend rate limiting wordt centraal aangepakt).
- Authenticated `maps-proxy` blijft de enige weg voor interne app-routes; publieke proxy is strikt beperkt tot geocoding/directions output zonder tenant-info.

## Bestanden
- **Nieuw**: `supabase/functions/public-maps-proxy/index.ts`
- **Edit**: `supabase/config.toml`
- **Edit**: `src/lib/mapsClient.ts`
- **Edit**: `src/components/ui/address-autocomplete.tsx`
- **Edit**: `src/hooks/useRoute.ts`
- **Edit**: `src/components/booking/PublicBookingForm.tsx`

## Memory
- Update `mem://technical/mapbox-routing-and-autocomplete` met de publieke variant + slug-validatie pad.
