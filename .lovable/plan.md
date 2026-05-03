## Doel
Het vervoersbewijs (PDF) toont momenteel alleen ophaal-/uitstaptijd, ritnummer, kenteken, chauffeur en GPS-coördinaten. Klanten en controleurs verwachten ook de **afstand (km)** en **prijs (€)** te zien.

## Wijzigingen

### 1. `src/lib/rideDocuments.ts`
- Breid de `RideForDocument` interface uit met:
  - `afstand_km?: number | null`
  - `price_eur?: number | null`
- In `generateVervoersbewijs()` voeg twee extra rijen toe aan de info-tabel (na `Bestuurder`/`Bestuurderspas`):
  - `Afstand:` → `{afstand_km} km` (2 decimalen, of `-` als null)
  - `Ritprijs:` → `€ {price_eur}` (geformatteerd via `formatEuro` uit `src/lib/pricing.ts`, of `-` als null)

### 2. `src/components/manager/tabs/RidesTab.tsx`
In `handleDownloadVervoersbewijs`: geef `afstand_km: ride.afstand_km` en `price_eur: ride.price_eur` mee aan `downloadVervoersbewijs`. Controleer of deze velden al in het `Ride` type staan; indien niet, uitbreiden in de query select.

### 3. `src/components/manager/tabs/ApiTab.tsx`
Idem in de `downloadVervoersbewijs`-call voor `latestRide`: `afstand_km` en `price_eur` doorgeven.

## Niet binnen scope
- Geen UI-wijzigingen buiten de PDF.
- Geen wijziging aan rittenstaat (apart document).
- Geen herberekening van prijs; we tonen enkel wat in DB staat (consistent met memory `minimalist-compliance-focus`).
