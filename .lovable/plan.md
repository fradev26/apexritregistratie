
# Server-side Auto-Close Flow voor Actieve Ritten

## Doel
Ritten die te lang `started`/`arrived` blijven of geen activiteit meer vertonen worden automatisch en veilig afgesloten via dezelfde businesslogica als een handmatige afsluiting. Bron van waarheid is de database; volledig server-side, geen browserafhankelijkheid.

## Detectieregels
- **Timeout (auto_completed_timeout):** `ride_status IN ('started','arrived')` én `start_time < now() - interval '24 hours'`.
- **Abandoned (auto_completed_abandoned):** `ride_status IN ('started','arrived')` én `COALESCE(last_gps_at, start_time) < now() - interval '2 hours'` én `start_time < now() - interval '30 minutes'` (drempel configureerbaar via env `AUTO_CLOSE_ABANDONED_HOURS`, default 2).
- Beide regels slaan ritten over waarop al een `auto_close_reason` staat of die niet meer in een actieve status hangen.

## DB-wijzigingen (migratie)
1. `rides.auto_close_reason text NULL` — waarden `auto_completed_timeout` of `auto_completed_abandoned`. Nullable; blijft NULL voor normaal afgesloten ritten.
2. `rides.auto_closed_at timestamptz NULL`.
3. Partial index `idx_rides_auto_close_candidates` op `(ride_status, start_time)` waar `ride_status IN ('started','arrived')` en `auto_close_reason IS NULL`.
4. Nieuwe audit-tabel `public.ride_auto_close_audit`:
   - `ride_id`, `company_id`, `ritnummer`, `reason`, `closed_at`, `chiron_success bool`, `chiron_error text`, `end_lat`, `end_lng`, `accumulated_km`, `original_start_time`, `payload jsonb`.
   - Append-only trigger (zoals `chiron_api_calls`).
   - GRANT SELECT aan `authenticated` (managers kunnen eigen audit zien via RLS), volledige toegang voor `service_role`. RLS: SELECT toegestaan als `company_id = get_user_company_id(auth.uid())` of platform_admin.

## Edge Function: `auto-close-stale-rides`
Nieuw, `verify_jwt = false` (cron-invoker), maar valideert een gedeeld secret via header `x-cron-secret` (env `CRON_SHARED_SECRET`) om externe misbruik te voorkomen.

Flow per invocation:
1. `SELECT` beide kandidaatsets in één query (LIMIT 100), ordered by oudste eerst. Retourneert `id, ritnummer, company_id, driver_id, vehicle_id, start_time, start_lat, start_lng, last_gps_lat, last_gps_lng, last_gps_at, accumulated_km`.
2. Voor elke rit:
   - `pg_advisory_xact_lock(hashtext('auto-close:' || ride_id))` in een korte transactie.
   - **Claim (idempotent):** `UPDATE rides SET auto_close_reason = $reason, auto_closed_at = now() WHERE id = $1 AND ride_status IN ('started','arrived') AND auto_close_reason IS NULL RETURNING *`. 0 rows ⇒ skip (rit ondertussen manueel afgerond of al geclaimd).
   - **Chiron aankomst** via zelfde payloadformaat als `close-orphaned-ride` (KBO, nummerplaat, bestuurderspas, vertrek/aankomst-punten). Eindlocatie = `last_gps_*` indien aanwezig, anders `start_*`. `aankomsttijdstip = now()`, `vertrektijdstip = start_time`. Idempotency op Chiron-proxy niveau bestaat al via cache op `(company_id, ritnummer, direction='aankomst')`; dubbele calls geven een success-hit, geen dubbele registratie bij MOW.
   - **State transition** analoog aan de reguliere `useRideActions.complete`:
     ```
     UPDATE rides SET
       ride_status = 'completed',
       chiron_status = 'aankomst',
       end_time = now(), completed_at = now(),
       end_lat = $lat, end_lng = $lng,
       afstand_km = COALESCE(accumulated_km, afstand_km),
       manager_note = COALESCE(manager_note, '') || ' [auto-close: ' || $reason || ']'
     WHERE id = $1
     ```
     De state-machine trigger valideert `started/arrived → completed`. Als Chiron faalt: `is_error = true`, `chiron_status` blijft `vertrek`, `manager_note` bevat de foutcode; `auto_close_reason` blijft geset zodat de rit niet opnieuw wordt geprobeerd binnen hetzelfde venster.
   - **Retry bij transient Chiron-fout:** `fetchWithRetry` (2 pogingen, exponentiële backoff). Persistente fout ⇒ audit-rij met `chiron_success=false` + `chiron_error`. Volgende cron-run probeert opnieuw als `is_error = true` én `auto_close_reason IS NOT NULL` én `chiron_status <> 'aankomst'` én `chiron_retry_until > now()` (max 6u retry-venster).
   - **Audit:** insert in `ride_auto_close_audit` met alle relevante velden (idempotent via `UNIQUE (ride_id, reason)`).
3. Response: JSON summary `{ processed, timeout_closed, abandoned_closed, chiron_failed, skipped }`.

De Chiron-callogica wordt uit `close-orphaned-ride/index.ts` gedeeld door naar een gemeenschappelijke helper in `_shared/chiron-close.ts` te refactoren (getAccessToken, buildAankomstPayload, sendAankomst). Beide functies gebruiken dan dezelfde code.

## Scheduling (pg_cron)
Via de `supabase--insert` tool (bevat project-specifieke URL + anon key, mag niet in migratie):
- Job `auto-close-stale-rides` elke 15 minuten:
  ```sql
  select cron.schedule(
    'auto-close-stale-rides',
    '*/15 * * * *',
    $$ select net.http_post(
      url:='https://<project-ref>.supabase.co/functions/v1/auto-close-stale-rides',
      headers:='{"Content-Type":"application/json","x-cron-secret":"<CRON_SHARED_SECRET>","apikey":"<anon>"}'::jsonb,
      body:='{}'::jsonb
    ); $$
  );
  ```

## Secrets
- `CRON_SHARED_SECRET` — via `secrets--add_secret` tool aangevraagd bij implementatie.
- `CREDENTIALS_ENCRYPTION_KEY` — bestaat al.

## UI/observability (klein)
- Manager Ritten-tab toont bestaand `manager_note` en (bij aanwezigheid van `auto_close_reason`) een badge "Automatisch afgesloten (timeout/vergeten)" — 1 kleine wijziging in de bestaande ritlijst.

## Testscenario's (documenteren in `docs/`)
1. Rit >24u → timeout-flow, `auto_completed_timeout`, `ride_status='completed'`, Chiron aankomst, audit-rij.
2. Rit >2u zonder GPS-update → abandoned-flow, `auto_completed_abandoned`.
3. Race met handmatige STOP: state-machine trigger blokkeert dubbele `completed`; UPDATE-claim geeft 0 rijen ⇒ auto-close skipt.
4. Cron draait 2× snel achter elkaar: 2e run vindt geen kandidaten (kolom `auto_close_reason` niet meer NULL); Chiron-cache voorkomt ook dubbele MOW-calls.
5. Chiron 5xx: `fetchWithRetry` doet backoff; bij aanhoudende fout ⇒ `is_error=true`, audit `chiron_success=false`, volgende run probeert opnieuw tot `chiron_retry_until`.
6. Audit-rij bevat `reason`, `closed_at`, Chiron-status, eindlocatie en km-stand voor elke automatische afsluiting.

## Bestanden

**Nieuw**
- `supabase/functions/_shared/chiron-close.ts` — gedeelde Chiron aankomst helper.
- `supabase/functions/auto-close-stale-rides/index.ts` — cron-endpoint.
- `supabase/migrations/<ts>_auto_close_rides.sql` — kolommen, index, audit-tabel + RLS + GRANTs + append-only trigger.
- `docs/AUTO_CLOSE.md` — flow + testscenario's.

**Aangepast**
- `supabase/functions/close-orphaned-ride/index.ts` — hergebruikt shared helper.
- `src/components/manager/tabs/RidesTab.tsx` (of equivalent) — badge voor `auto_close_reason`.
- i18n `nl/en/fr` — labels "Automatisch afgesloten (timeout)" / "(vergeten)".

## Acceptatie (samengevat)
- Geen enkele browsersessie of open app vereist.
- Idempotent op zowel DB-niveau (claim-UPDATE + UNIQUE audit) als Chiron-niveau (bestaande cache).
- Volledige audit-trail inclusief reden, tijd, eindlocatie en km-stand.
- Chiron-fout blokkeert nooit permanent: retry-venster + `is_error` markering.
