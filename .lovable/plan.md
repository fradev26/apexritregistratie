# Chiron r3.0 — afronden tot 100% conform & robuust

De backend (payload-builder, OAuth incl. JWT, validator, response-parser, DB-trigger) en de driver-completion modal zijn aangesloten. Maar er zitten nog **vijf concrete gaten** die in productie kunnen leiden tot afgewezen ritten of verwarring. Hieronder de exacte fixes.

## Probleemanalyse — wat is nu nog niet 100%

### 1. `chiron-proxy` aankomst gebruikt **request-coordinaten** als vertrek (BUG)

In `chiron-proxy/index.ts` regel 192-231: bij `aankomst` wordt `start_time / start_lat / start_lng` uit de DB gehaald — goed. **Maar** `vertrekLat: ride.start_lat` werkt alleen als de DB-rij die data heeft. Dat is correct, *maar* er zit één subtiel probleem: als de `chiron-proxy` aankomst-call gebeurt vóór dat de DB-update van `afstand_km/kostprijs_eur` is gepropageerd via Postgres-replicatie, faalt `DISTANCE_OR_PRICE_MISSING`. Dat is in de huidige driver-flow opgelost (we updaten DB **vóór** we de proxy aanroepen), maar dezelfde rij wordt dan binnen ~50ms gelezen via `maybeSingle()`. 

→ Géén race-conditie in praktijk (zelfde session, supabase-js is sequentieel), **maar** we moeten zekerheid inbouwen door bij `aankomst` ook de `afstand_km`/`kostprijs_eur` direct uit het request-payload te accepteren als fallback. Dat maakt `chiron-proxy` ook bruikbaar voor offline-sync replays waar de rides-row al volledig is.

### 2. Offline `syncPendingTrips` mist completion-data (KRITIEK)

`src/lib/chironApi.ts` `syncPendingTrips()` replayt opgeslagen payloads vanuit IndexedDB. Een `aankomst`-payload bevat **geen** `afstandKm` of `kostprijsEur` (die staan in DB). Bij sync na offline-trip → `chiron-proxy` doet DB-lookup → vindt rij **als** het lokale apparaat tussentijds online genoeg was om de DB-update te doen. Maar als zowel start als stop offline gebeurden, bestaat de rides-row nooit → proxy faalt met `DEPARTURE_DATA_MISSING`.

→ Fix: bij offline-stop moeten we afstand/kostprijs/contract opslaan **in de PendingTrip payload zelf** (niet alleen in DB) en `chiron-proxy` schema uitbreiden om die optioneel te accepteren. Bij sync stuurt de proxy ze direct mee in de Chiron-payload.

### 3. `useChironTestPhase` checkt `successfulMessages >= 20` maar telt **alle** rijen met `success=true`

Hook regel 151: `successfulMessages = testRides?.filter((r) => r.success).length`. Als één ritnummer twee aankomst-rijen heeft (bv. retry na fout), wordt die dubbel geteld → conformiteits-badge te vroeg. 

→ Fix: tel **unieke (ritnummer, status)** combinaties met success=true. Chiron-eis: 10 ritten × 2 berichten = 20 unieke succesvolle berichten.

### 4. UI ondersteunt geen JWT-credentials (UX-gat, niet blokkerend)

`ProductionCredentialsForm.tsx` heeft alleen `client_id` + `client_secret` velden. Backend ondersteunt JWT volledig, maar bedrijven die door Chiron een JWKS/PEM-key hebben gekregen kunnen niets invoeren. 

→ Fix: voeg een **toggle** "Authenticatie-methode" toe (Client Credentials / JWT Assertion). Bij JWT: textarea voor PEM-key + input voor `kid`. Stuur door naar `encrypt-credentials` (die slaat `jwt_private_key` versleuteld op) en `validate-api-credentials` (die test al beide flows).

### 5. `chiron-test-batch` rapporteert `success: successfulRides >= 10` maar **conform** is per Chiron-eis: minimaal **5** ritten/10 berichten. Onze drempel staat op 10 ritten/20 berichten — dat is strenger dan handleiding, maar het probleem is dat de **eindtoestand** in de UI vereist dat er ook **geen `vertrekErrorCodes`/`aankomstErrorCodes` arrays** in de successful rijen zitten. Nu kunnen we technisch een rij als success markeren terwijl `error_codes` er toch in zit (verschillende code-paden in batch). 

→ Fix: in batch bij `parsed.success` strikt afdwingen `error_codes: []` — al gedaan. Geen actie nodig, alleen verifiëren met test.

## Wat we bouwen

### A. Offline-resilience aankomst-payload

**`src/types/driver.ts`** — `ChironTaxiritRequest` uitbreiden:
```ts
afstandKm?: number;
kostprijsEur?: number;
contractnummer?: string;
contractant?: string;
subregistratie?: string;
```

**`src/components/driver/DriverDashboard.tsx`** `handleCompletionConfirm` — voeg deze velden toe aan `payload` zodat ze óók bij offline-queue meegaan.

**`supabase/functions/chiron-proxy/index.ts`** — `aankomstSchema` uitbreiden met optionele velden. In de `else`-tak (aankomst): als request `afstandKm` levert, gebruik die direct; gebruik DB-lookup alleen als fallback. Dit dekt offline-sync waar de rides-row mogelijk niet bestaat.

**`supabase/functions/chiron-proxy/index.ts`** — als bij offline-sync géén `companyId` of géén DB-rij, en de payload zelf de velden niet meelevert, retourneer duidelijke `OFFLINE_PAYLOAD_INCOMPLETE` foutcode i.p.v. de huidige generieke melding.

### B. Counting-fix in `useChironTestPhase.ts`

Vervang regel 151:
```ts
const successfulMessages = testRides?.filter((r) => r.success).length || 0;
```
door:
```ts
const seen = new Set<string>();
const successfulMessages = (testRides ?? []).reduce((acc, r) => {
  if (!r.success) return acc;
  const key = `${r.ritnummer}::${r.status}`;
  if (seen.has(key)) return acc;
  seen.add(key);
  return acc + 1;
}, 0);
```

### C. JWT-credentials in Productie-formulier

**`ProductionCredentialsForm.tsx`**:
- `RadioGroup` of `Tabs`: "Client Credentials" / "JWT Assertion (RS256)"
- Bij JWT: 2 velden — `jwt_kid` (input) + `jwt_private_key` (Textarea, monospace, placeholder met PEM-format)
- `testAndSaveConnection`: stuur `authMethod`, `jwtKid`, `jwtPrivateKey` mee
- `validate-api-credentials` accepteert nu alleen `clientId/clientSecret` voor direct-validatie. Schema uitbreiden met optionele `authMethod`, `jwtKid`, `jwtPrivateKey` zodat directe JWT-validatie ook werkt
- `encrypt-credentials` ondersteunt `jwt_private_key` al via DB-kolom; verifiëren dat het bij INSERT meekomt — anders kleine update

### D. Documentatie-banner: minimumvereisten

Boven aan `ChironTestPhase.tsx` (alleen bij `progress.totalMessages === 0`): kleine info-Alert met "Chiron r3.0 vereist minstens 10 ritten (20 berichten) zonder fouten. De automatische test voltooit dit in één klik."

### E. End-to-end verificatie

Na bovenstaande wijzigingen:
1. Driver: start trip offline → stop trip offline (modal vraagt afstand/kostprijs) → terug online → sync → verifieer Chiron-call slaagt
2. Manager: doorloop testfase → bevestig dat counting klopt → activeer productie
3. (Indien testbaar) Manager met JWT-credentials → invoer formulier → validatie → opslag

## Bestanden

**Gewijzigd**
- `src/types/driver.ts` — completion-velden in `ChironTaxiritRequest`
- `src/components/driver/DriverDashboard.tsx` — payload uitbreiden bij `handleCompletionConfirm`
- `src/hooks/useChironTestPhase.ts` — unieke message-count
- `src/components/manager/tabs/api/ChironTestPhase.tsx` — info-banner
- `src/components/manager/tabs/api/ProductionCredentialsForm.tsx` — JWT-toggle + velden
- `supabase/functions/chiron-proxy/index.ts` — schema + payload-fallback voor offline-sync
- `supabase/functions/validate-api-credentials/index.ts` — direct-JWT validatie schema
- `supabase/functions/encrypt-credentials/index.ts` — verifiëren dat `jwt_private_key` + `jwt_kid` worden opgeslagen (kleine update indien nodig)

**Geen DB-migraties nodig** — kolommen bestaan al.

## Aannames
- Chiron's eis "minimaal 5 ritten / 10 berichten" — wij houden onze strengere drempel van 10 ritten / 20 berichten aan zoals afgesproken in de prompt.
- JWT-key wordt versleuteld opgeslagen via bestaande `encrypt`-pad (CREDENTIALS_ENCRYPTION_KEY). PEM-validatie is best-effort: alleen `BEGIN PRIVATE KEY` / `BEGIN RSA PRIVATE KEY` headers herkennen voor UX-feedback; echte validatie gebeurt bij OAuth-call.
- Geen wijziging aan `chiron-test-batch` of `chiron-test-ride` nodig — die werken correct zoals nu.
- Sales/CRM features zijn buiten scope; alleen Chiron-pad.
