# Chiron API r3.0 — Volledige conformiteit

Implementatie om 100% conform te zijn met de Chiron Technische Handleiding r3.0. De huidige integratie mist verplichte velden in `aankomst`-berichten (`afstand`, `kostprijs`) en valideert de Chiron `fouten[]` response niet — daardoor blijven testritten in onze DB als "success" gemarkeerd terwijl Chiron ze afwijst, en kunnen klanten niet door naar productie.

## Probleemanalyse

**Root cause klantklacht** ("aankomst niet correct doorgegeven, geen productie credentials"):
1. Onze `aankomst`-payload mist `rit.afstand.waarde` en `rit.kostprijs.waarde` → Chiron registreert de rit niet als afgerond
2. We checken alleen HTTP status, niet `response.fouten[]` → een 200 met `fouten:["CH1108","CH1109"]` wordt foutief als success opgeslagen
3. `chiron_test_rides.success=true` ondanks Chiron-rejectie → UI toont "20/20 voltooid" maar productie-activatie blijft geblokkeerd of de echte testfase is nooit geldig afgerond

**Schema gap**: `rides` tabel heeft geen `afstand_km` of `kostprijs_eur` kolommen.

## Wat we bouwen

### 1. Database migratie — rit-velden voor Chiron-conformiteit

Nieuwe kolommen op `public.rides`:
- `afstand_km numeric(8,3)` — kilometers, 3 decimalen
- `kostprijs_eur numeric(10,2)` — euro, 2 decimalen
- `contractnummer text` — optioneel, voor factuurritten
- `contractant text` — optioneel
- `subregistratie text` — optioneel, voor tussenpersonen

Validatie-trigger (geen CHECK want we mengen kolommen):
- `kostprijs_eur = 0` → `contractnummer` en `contractant` verplicht
- `subregistratie` en `contractnummer` mogen nooit beide gezet zijn (mutually exclusive)

### 2. Gedeelde Chiron payload-builder — `supabase/functions/_shared/chiron-payload.ts`

Eén autoritatieve module voor alle 3 edge functions. Bevat:

```text
- buildReservatiePayload(input)   → reservatie-bericht
- buildVertrekPayload(input)      → vertrek-bericht
- buildAankomstPayload(input)     → aankomst-bericht (met afstand + kostprijs)
- validateChironPayload(payload)  → pre-submit validator
- parseChironResponse(httpStatus, body) → leest fouten[] en bepaalt echte success
- formatChironDateTime(iso)       → "YYYY-MM-DDTHH:mm:ssZ" UTC
- normalizeLicensePlate(plate)
- formatGeo(coord)                → 5 decimalen
- formatAfstand(km)               → 3 decimalen, punt
- formatKostprijs(eur)            → 2 decimalen, punt
```

**Pre-submit validator** blokkeert verzending als:
- verplichte velden per status ontbreken
- timestamp niet ISO-8601 UTC met `Z`
- coordinaten buiten EPSG:4326 range
- afstand/kostprijs precisie fout
- `subregistratie` + `contract` gecombineerd
- `kostprijs=0` zonder contract
- ritnummer leeg of >50 chars

**Chiron response parser**:
```text
parseChironResponse(status, body) → {
  success: boolean,        // alleen true als HTTP 2xx EN fouten[].length === 0
  errorCodes: string[],    // bv. ["CH1108", "CH1109"]
  errorMessage: string | null,
  rawResponse: object
}
```

Lijst van bekende error codes (CH1102–CH1212) met NL-vertalingen voor user-facing feedback.

### 3. OAuth module — `supabase/functions/_shared/chiron-oauth.ts`

Centraliseert token-flow. Ondersteunt:
- **Client Credentials** (huidige flow, default)
- **JWT client assertion (RS256)** — nieuw, optioneel per company

Schema-uitbreiding op `company_api_credentials`:
- `auth_method text default 'client_credentials'` — `'client_credentials' | 'jwt_assertion'`
- `jwt_kid text` — voor JWT header
- `jwt_private_key text` — encrypted PEM (RS256), via bestaande `safeDecrypt`

JWT-builder:
- header `{kid, alg:"RS256", typ:"JWT"}`
- payload `{sub, iss, aud, jti:crypto.randomUUID(), iat, exp:iat+1200}` (max 20 min)
- signing via Web Crypto `SubtleCrypto.importKey + sign('RSASSA-PKCS1-v1_5')`
- form body: `grant_type=client_credentials&client_assertion_type=...&client_assertion=<jwt>`

Token-cache per company + auth-method, expires 60s vóór `expires_in`.

### 4. Edge functions refactoren

**`chiron-proxy/index.ts`** (productie verkeer):
- Vervang inline payload-bouw door `buildVertrekPayload` / `buildAankomstPayload`
- Voor aankomst: lees `afstand_km`, `kostprijs_eur`, `contractnummer`, `contractant`, `subregistratie` uit `rides` tabel
- Run `validateChironPayload` vóór POST
- Vervang HTTP-status check door `parseChironResponse` — bij `fouten[]` non-empty → return 400 met details
- Update `rides.is_error=true` en `rides.manager_note` als Chiron fouten teruggeeft

**`chiron-test-batch/index.ts`** (10 ritten automatisch):
- Genereer realistische `afstand` (5–25 km) en `kostprijs` (€10–€50) per testrit
- Gebruik echte aankomst-coordinaten (5–10 km verwijderd van vertrek, niet random Brussel)
- Gebruik gedeelde payload-builder + validator
- Sla `success` in `chiron_test_rides` alleen op als `parseChironResponse.success === true`
- Sla `error_codes` array op (nieuwe kolom op `chiron_test_rides`)

**`chiron-test-ride/index.ts`** (handmatige test):
- Zelfde refactor als batch
- Voor `aankomst`: include `afstand` en `kostprijs` (mock waardes)

### 5. Nieuwe kolom `chiron_test_rides.error_codes text[]`

Migratie voegt array kolom toe zodat UI per testrit kan tonen welke specifieke CH-codes terugkwamen.

### 6. UI updates

**`useChironTestPhase.ts`**:
- Trek `error_codes` mee in fetch
- Hercompute `successfulMessages` op basis van `success=true` (al correct), maar voeg waarschuwing toe als oudere "success" rijen geen `error_codes=null` hebben → "Mogelijk ongeldige eerdere testfase, reset aanbevolen"

**`TestRideProgress.tsx`**:
- Tooltip per gefaalde rit toont CH-codes met NL-uitleg (bv. "CH1108: Afstand ontbreekt")

**`ChironTestPhase.tsx`**:
- Banner bovenaan als systeem detecteert legacy testfase (success rijen zonder `error_codes` veld) → CTA "Reset testfase en herstart" om opnieuw te draaien met de nieuwe payload
- Toon kleine "✓ Conform Chiron r3.0" badge als alle 20 berichten geldig zijn

**Driver app — `DriverDashboard.tsx`**:
- Bij STOP: bereken `afstand_km` via bestaande `calculateDistance` (Haversine) tussen start_lat/lng en huidige positie
- Vraag chauffeur om `kostprijs` in te voeren via een eenvoudige modal (numeriek toetsenbord, default `0` voor contract-ritten)
  - Optioneel: contract-toggle in modal → toont `contractnummer` + `contractant` velden
- Update `rides` row met deze velden vóór `chiron-proxy` aanroep

## Bestanden

**Nieuw**
- `supabase/migrations/<ts>_chiron_r3_compliance.sql` — kolommen + validatie-trigger
- `supabase/functions/_shared/chiron-payload.ts` — builders + validator + response parser
- `supabase/functions/_shared/chiron-oauth.ts` — Client Credentials + JWT RS256
- `supabase/functions/_shared/chiron-error-codes.ts` — CH-codes mapping NL
- `src/components/driver/TripCompletionModal.tsx` — modal voor kostprijs input

**Gewijzigd**
- `supabase/functions/chiron-proxy/index.ts` — gebruik gedeelde modules
- `supabase/functions/chiron-test-batch/index.ts` — idem + realistische data
- `supabase/functions/chiron-test-ride/index.ts` — idem
- `supabase/functions/validate-api-credentials/index.ts` — ondersteun JWT-validatie
- `src/hooks/useChironTestPhase.ts` — error_codes + legacy-detectie
- `src/components/manager/tabs/api/TestRideProgress.tsx` — tooltips met CH-codes
- `src/components/manager/tabs/api/ChironTestPhase.tsx` — reset-banner + conformiteit-badge
- `src/components/driver/DriverDashboard.tsx` — distance + kostprijs flow
- `src/types/driver.ts` — `ChironTaxiritRequest` uitbreiden met `afstand`, `kostprijs`, `contract*`, `subregistratie`

## Aannames

- **Reservatie-status** wordt voorlopig niet uitgerold in de driver app (huidig gedrag is direct vertrek). Builder is wel aanwezig voor toekomstig gebruik en wordt in test-batch óók verstuurd om volledige flow te valideren.
- **Kostprijs-invoer** door chauffeur: simpelste oplossing voor minimale UX-impact. Alternatief (vast tarief per km) kan later via company-settings.
- **JWT auth-method** is opt-in per company — bestaande klanten blijven Client Credentials gebruiken zonder wijziging.
- **Legacy testritten**: bestaande `chiron_test_rides` met `success=true` blijven staan; de banner adviseert reset maar forceert het niet (geen data-verlies).
- We doen geen wijziging aan `supabase/config.toml` — alle functies behouden huidige `verify_jwt` setting.
