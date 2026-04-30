# Automatische afstandberekening tijdens de rit

## Probleem

Vandaag berekent de driver-app de afstand pas bij STOP, met **Haversine** tussen alleen het start- en eindpunt. Dat is vogelvluchtafstand → in de praktijk 20–40 % korter dan de werkelijke wegafstand. Daarom moet de chauffeur het veld vaak manueel corrigeren voor een geldig Chiron-aankomstbericht.

## Oplossing

**Continue GPS-tracking via `watchPosition`** tijdens een actieve rit. Bij elk nieuw GPS-punt wordt het Haversine-segment naar het vorige punt opgeteld. Bij STOP is de gecumuleerde afstand een realistische benadering van de afgelegde route — geen externe API, geen kost, werkt offline.

### Waarom geen routing-API?

- Google/Mapbox routing kost geld per call en vereist een geldige API-key per klant.
- Werkt niet offline → breekt de PWA-belofte.
- Routing geeft de "kortste" of "snelste" route, niet noodzakelijk wat de chauffeur reëel reed.
- Voor compliance volstaat een onderbouwde meting; Chiron eist geen exacte routing.

## Wijzigingen

### 1. Nieuwe hook `src/hooks/useTripDistance.ts`

- Start `navigator.geolocation.watchPosition` met `enableHighAccuracy: true`.
- Houdt `cumulativeKm` bij in state.
- Filter ruis weg:
  - negeer punten met `accuracy > 50 m` (slecht GPS-signaal)
  - negeer segmenten < 5 m (jitter wanneer voertuig stilstaat)
  - negeer segmenten met snelheid > 200 km/u (GPS-glitch)
- Geeft `start()`, `stop()`, `cumulativeKm`, `lastPosition` terug.
- Cleanup: `clearWatch` op unmount of `stop()`.

### 2. `src/components/driver/DriverDashboard.tsx`

- Bij START van een rit: `useTripDistance.start()` aanroepen.
- Bij STOP: gebruik `cumulativeKm` als `estimatedKm` in plaats van Haversine over alleen start↔eind.
- Fallback: als watchPosition faalt of 0 km oplevert (bv. permissie geweigerd onderweg), val terug op de huidige Haversine-berekening.

### 3. `src/components/driver/TripCompletionModal.tsx`

- Het afstand-veld wordt nu **vooraf ingevuld** met de getrackte waarde (al het geval).
- Hint-tekst aanpassen: "Automatisch berekend via GPS-tracking ({n} km). Pas aan indien nodig."
- Veld blijft bewerkbaar — chauffeur kan corrigeren bij omleiding/extra stops.

### 4. Performance & batterij

- `watchPosition` met `maximumAge: 5000` (max 5 s oude positie hergebruiken) → balans tussen accuratesse en batterijgebruik.
- Tracking stopt automatisch bij `endTrip()` of bij navigatie weg van de driver-pagina.

## Wat dit NIET doet

- Geen kaartweergave of route-visualisatie (out of scope, focus op compliance).
- Geen wijziging aan offline-sync of Chiron-payload structuur.
- Geen wijziging aan validatie — afstand blijft verplicht en bewerkbaar.
- De automatische **kostprijs** blijft handmatig (vereist tariefberekening per bedrijf, valt buiten Chiron-compliance scope per memory).

## Test na deploy

1. Start een rit, rij/loop ±1 km, stop → modal toont automatisch ±1 km in het veld.
2. Permissie geweigerd → fallback Haversine wordt gebruikt, geen crash.
3. Stilstaande rit (geen GPS-beweging) → `cumulativeKm = 0`, chauffeur moet manueel invullen.
