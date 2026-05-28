## Doel
In de **Stap 2 (Testfase) API-tab** van de manager (en de admin onboarding-preview die dezelfde `ApiTab` gebruikt) moet de kaart "Documenten voor vergunningsaanvraag" (Vervoersbewijs + Rittenstaat) altijd zichtbaar zijn zodra de Chiron-credentials opgeslagen zijn, zodat de gebruiker meteen weet dat deze documenten beschikbaar komen.

## Huidige situatie
In `src/components/manager/tabs/ApiTab.tsx` (rond regel 607):

```tsx
{isCredentialsSaved && companyInfo && recentRides.length > 0 && (
  <Card> … Vervoersbewijs / Rittenstaat … </Card>
)}
```

De kaart verschijnt pas wanneer `chiron_test_ride_archive` rijen bevat (na een geslaagde testbatch). Voor die tijd weet de gebruiker niet dat deze downloads bestaan.

## Wijziging
1. **Conditie versoepelen**: render de kaart zodra `isCredentialsSaved && companyInfo`. De `recentRides.length > 0`-check wordt verplaatst naar de `disabled` state van de twee knoppen (al aanwezig).
2. **Lege staat**: wanneer `recentRides.length === 0`, toon in de `CardDescription` een duidelijke uitleg ("Voltooi eerst de testfase (10 geslaagde ritten) — daarna kunt u hier het Vervoersbewijs en de Rittenstaat downloaden om uw vergunningsaanvraag bij MOW Vlaanderen in te dienen."). De knoppen blijven zichtbaar maar `disabled` met de bestaande subtekst "Geen ritten beschikbaar".
3. **Positie**: kaart blijft direct na het `ChironTestPhase`-blok (binnen stap 2/3), zodat hij meteen onder de testfase staat — geen extra layoutwijzigingen.

Geen wijzigingen aan datafetching, `rideDocuments.ts`, RLS of edge functions. Werkt automatisch ook in de admin preview (`AdminCompanyOnboardingView` → `ManagerLayout` → `ApiTab`).

## Bestanden
- `src/components/manager/tabs/ApiTab.tsx` — conditie + descriptiontekst aanpassen.
