## Structurele fix Chiron rit-afsluiting (CH13xx + state integriteit)

Implementatie in één doorlopende build, in deze volgorde:

### 1. Uitbreiden Chiron foutcode mapping
- `supabase/functions/_shared/chiron-error-codes.ts` en `src/lib/chiron-error-codes.ts`: toevoegen CH1301–CH1307 (autorisatie/activatie reeks), met duidelijke NL omschrijving + actiehint (bv. "MOW productie-activatie nog niet voltooid — contacteer MOW of gebruik test-omgeving").

### 2. Robuuste foutpropagatie naar UI
- `src/lib/chironApi.ts`: parse `errorCodes` + `chironResponse` uit edge function response en geef gestructureerde `ChironError { code, message, hint }` terug i.p.v. losse string.
- `src/components/driver/DriverDashboard.tsx` (handleStopTrip): toon specifieke Chiron code + omschrijving + actiehint via toast (i.p.v. generieke "non-2xx").

### 3. Atomische cancel-flow na fout
- `handleCancelTrip` in `DriverDashboard.tsx`: bij annuleren na fout altijd `is_error=false`, `chiron_status='geannuleerd'`, `end_time=now()` in één update — voorkomt corrupte combinaties.

### 4. Database integriteit
- Migration: trigger `validate_ride_status_consistency` op `rides` die afwijst:
  - `chiron_status='geannuleerd' AND is_error=true`
  - `chiron_status='aankomst' AND end_time IS NULL`
- Migration: nieuwe tabel `chiron_api_calls` (company_id, ritnummer, direction, http_status, request_payload, response_body, error_codes[], created_at) + RLS (admin + eigen company manager read).
- `chiron-proxy/index.ts`: log elke call (request + response) naar `chiron_api_calls` voor permanente audittrail.

### 5. Pre-flight credential validatie
- Bestaande `validate-api-credentials` edge function uitbreiden: bij activeren van production credentials een test-vertrek+aankomst sturen; als CH13xx → credentials NIET als `is_active=true` markeren en duidelijke fout naar manager.
- Frontend manager API-tab: toon resultaat van pre-flight check inline.

### 6. Cleanup ionmobiliteitplus
- Migration data fix: zet voor de specifieke corrupte rit `is_error=false`, `chiron_status='geannuleerd'`, `end_time=COALESCE(end_time, now())`, `manager_note` met root cause notitie.

### 7. QA scenario's
- Manueel testen na deploy:
  - ionmobiliteitplus rit afsluiten (verwacht: duidelijke CH1304 melding ipv generieke fout)
  - Test-klant met geldige productie credentials (regressie)
  - Annuleren na fout (state moet clean zijn)
  - Lege/0 prijs, grote bedragen, slechte GPS
  - Test én production environment

### Risico's / side effects
- Trigger op rides kan bestaande corrupte rijen blokkeren bij update → cleanup (stap 6) uitvoeren vóór trigger activeren in dezelfde migration.
- Logging tabel groeit snel → retention policy (90 dagen) als follow-up.
- Pre-flight kost één extra Chiron call bij activatie (acceptabel).

Geen secrets nodig — alle benodigde keys (CREDENTIALS_ENCRYPTION_KEY, SUPABASE_SERVICE_ROLE_KEY) zijn al geconfigureerd.
