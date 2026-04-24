# Chiron r3.0 — afronden tot 100% conform & werkend

De backend (payload-builders, validator, response-parser, OAuth, DB-schema, edge functions, validatie-trigger) staat al. Wat resteert is de **driver-flow integratie** en **UI-feedback** zodat élk pad in productie correct werkt en de manager kan zien wát er fout gaat.

## Probleemanalyse — wat ontbreekt nog

### 1. Driver app — kritieke gap (blokker)
`DriverDashboard.tsx` importeert `TripCompletionModal` maar **gebruikt hem niet**. Bij STOP wordt nog steeds een aankomst-bericht gestuurd zonder `afstand_km` of `kostprijs_eur` op de rides-row → `chiron-proxy` weigert (HTTP 400 `DISTANCE_OR_PRICE_MISSING`) → chauffeur ziet alleen "tripEndError" toast en de rit blijft hangen.

### 2. Manager UI — zichtbaarheid van Chiron-fouten
- `useChironTestPhase.ts` leest `error_codes` niet uit DB → CH1108/CH1109 etc. zijn onzichtbaar.
- `TestRideProgress.tsx` toont alleen ✓/✗ icon zonder uitleg → manager weet niet *waarom* een rit faalt.
- Geen "legacy testfase" detectie: bedrijven die testen vóór deze fix afrondden, hebben `success=true` rijen die Chiron in werkelijkheid heeft afgewezen. Ze moeten resetten.

### 3. validate-api-credentials — JWT-pad ontbreekt
Functie ondersteunt alleen Client Credentials. Voor bedrijven die op `auth_method=jwt_assertion` staan faalt de validatie altijd. Moet `getChironAccessToken` van shared module gebruiken.

### 4. Types & misc
- `ChironTaxiritRequest` in `src/types/driver.ts` mist optionele velden (geen blokker, wel cleanup).
- `chiron-test-batch` markeert `successfulRides >= 10` — moet `>= 10` blijven maar UI moet 20 *berichten* checken (al correct in hook, dubbelchecken).

## Wat we bouwen

### A. Driver app: completion-flow live zetten

In `DriverDashboard.tsx`:

1. **`handleStop`** splitsen in twee fases:
   - Fase 1 (nu): GPS ophalen → bereken `estimatedKm` via `calculateDistance(activeTrip.startLocation, position)` → toon `TripCompletionModal` met estimate vooringevuld. Géén Chiron-call nog.
   - Fase 2 (nieuw `handleCompletionConfirm(data: TripCompletionData)`): 
     - UPDATE `rides` row: `afstand_km`, `kostprijs_eur`, `contractnummer`, `contractant`, `end_lat`, `end_lng`, `end_time` → vóór de Chiron-call (validatie-trigger checkt mutual-exclusion + €0 rule)
     - Stuur dan `chiron-proxy` aankomst-bericht
     - Bij success: huidige confirmation-modal flow
     - Bij Chiron-rejectie (parsed errorCodes): toon toast met CH-codes, laat rit als `is_error=true` staan (proxy doet dit al)

2. **State**: gebruik bestaande `showCompletionModal` + `completionContext` (al gedeclareerd, niet aangesloten).

3. **Render** `<TripCompletionModal>` aan einde van JSX met `estimatedDistanceKm={completionContext?.estimatedKm ?? 0}`.

### B. Manager UI: Chiron-fouten zichtbaar maken

**`useChironTestPhase.ts`**
- `TestRide` interface uitbreiden met `vertrekErrorCodes: string[]` en `aankomstErrorCodes: string[]`.
- Mappen vanuit `ride.error_codes` (al in DB).
- Detect legacy: als minstens 1 `success=true` rij `error_codes IS NULL` (oude data vóór migratie) → zet vlag `hasLegacyData: boolean` op return.

**`TestRideProgress.tsx`**
- Bij ✗ icon: render `Tooltip` met de CH-codes + NL-uitleg. Hergebruik `describeChironError` via een lichte client-side mapping (kopie van keys uit `chiron-error-codes.ts` of fetch via nieuwe lookup-function — kies kopie voor simpliciteit, ~30 regels).
- Voeg ook `error_message` weer in tooltip toe.

**`ChironTestPhase.tsx`**
- Boven aan: toon `Alert` (warning) als `hasLegacyData` → "Eerdere testfase mogelijk niet geldig. Reset en herstart om volledige Chiron r3.0-conformiteit te garanderen." met inline reset-knop.
- Bij volledige success: kleine `Badge` "Conform Chiron r3.0" naast titel.

### C. validate-api-credentials: JWT-pad

Vervang inline `fetch(tokenUrl, basicAuth)` in `validateChiron()` door:
- Bouw `ChironOAuthCredentials` object (client_id, client_secret, environment, auth_method, jwt_kid, jwt_private_key)
- Roep `getChironAccessToken(creds, 'validate-${companyId}')` aan
- Success als token terugkomt; foutmelding doorsturen
- Voor het direct-credential-pad (nieuwe creds testen vóór save): blijft Client Credentials only (UI ondersteunt nog geen JWT-input — uit scope).

### D. Types cleanup

`src/types/driver.ts` — `ChironTaxiritRequest` blijft camelCase (frontend interface), geen wijziging nodig. Geen changes hier; we hadden al alle velden via `TripCompletionData` flow.

### E. Edge function deploys

Na wijzigingen redeploy:
- `chiron-proxy` (al up-to-date — dependency op andere edge functions niet)
- `validate-api-credentials` (nieuw)

## Bestanden

**Gewijzigd**
- `src/components/driver/DriverDashboard.tsx` — completion-modal flow aansluiten
- `src/hooks/useChironTestPhase.ts` — `error_codes` lezen + `hasLegacyData` flag
- `src/components/manager/tabs/api/TestRideProgress.tsx` — tooltips met CH-codes
- `src/components/manager/tabs/api/ChironTestPhase.tsx` — legacy-banner + conformiteit-badge
- `supabase/functions/validate-api-credentials/index.ts` — JWT-support via gedeelde module

**Nieuw**
- `src/lib/chiron-error-codes.ts` — client-side kopie van CH-code → NL beschrijvingen (gedeeld zou edge-context vereisen, te zwaar)

## Aannames
- Bestaande "success" testritten in productie blijven onaangeroerd; banner adviseert reset, dwingt het niet af.
- JWT-credential **invoer** (PEM upload, kid input) is buiten scope — alleen runtime ondersteuning. Bedrijven met JWT moeten via DB ingesteld worden tot UI dat ondersteunt.
- Driver-app modal vereist altijd een waarde; geen "skip" knop. Standaard kostprijs `0.00` met contract-toggle dekt zowel particuliere als factuur-ritten.
- `calculateDistance` (Haversine) is voldoende als estimate; chauffeur kan corrigeren in modal.
