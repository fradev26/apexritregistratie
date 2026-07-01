# Auto-close stale rides

Server-side cronjob die ritten automatisch afsluit die onbedoeld actief blijven.
De **database is de bron van waarheid** — geen enkele client-sessie is vereist.

## Componenten

| Onderdeel | Locatie |
| --- | --- |
| Cron job (elke 15 min) | pg_cron: `auto-close-stale-rides` |
| Edge function | `supabase/functions/auto-close-stale-rides/index.ts` |
| DB velden | `rides.auto_close_reason`, `rides.auto_closed_at`, `rides.chiron_retry_until` |
| Audit trail | `public.ride_auto_close_audit` (append-only) |

## Detectieregels

- **`auto_completed_timeout`** — `ride_status ∈ {started, arrived}` én `start_time < now() - 24u`.
- **`auto_completed_abandoned`** — `ride_status ∈ {started, arrived}` én `COALESCE(last_gps_at, start_time) < now() - AUTO_CLOSE_ABANDONED_HOURS` (default 2u) én rit minstens 30 min actief.
- Ritten met `auto_close_reason IS NOT NULL` worden overgeslagen, behalve retries binnen `chiron_retry_until` (max 6u) waar Chiron eerder faalde.

Instelbare env-vars op de function:

- `AUTO_CLOSE_TIMEOUT_HOURS` (default 24)
- `AUTO_CLOSE_ABANDONED_HOURS` (default 2)
- `AUTO_CLOSE_MIN_ACTIVE_MIN` (default 30)

## Flow per rit

1. **Claim** via conditional UPDATE — enkel als `auto_close_reason IS NULL` én
   `ride_status ∈ {started, arrived}`. 0 rijen = concurrent manuele STOP wint → skip.
2. **Chiron aankomst** met `_shared/chiron-payload.ts` + `_shared/chiron-oauth.ts` (dezelfde helpers als `chiron-proxy`). Eindlocatie = `last_gps_*` indien beschikbaar, anders `start_*`. Afstand = `accumulated_km` (fallback `afstand_km`).
3. **Idempotentie**: bestaande success-hit in `chiron_api_calls (company_id, ritnummer, direction=aankomst)` zorgt dat we nooit dubbel POSTen naar MOW.
4. **State transition**: bij succes → `ride_status='completed'`, `chiron_status='aankomst'`, `end_time`, `completed_at`, `end_lat/lng`, `afstand_km`, `manager_note` met `[auto-close: timeout|abandoned]`. Bij Chiron-fout → `is_error=true`, `auto_close_reason` blijft geset, retry binnen `chiron_retry_until`.
5. **Audit** in `ride_auto_close_audit` (UNIQUE `(ride_id, reason)` blokkeert duplicaten).

## Testscenario's

| # | Scenario | Verwacht |
| --- | --- | --- |
| 1 | Rit >24u actief | `auto_completed_timeout`, `ride_status=completed`, Chiron aankomst, audit-rij |
| 2 | Rit zonder GPS-update >2u | `auto_completed_abandoned`, idem |
| 3 | Handmatige STOP net vóór cron | Claim-UPDATE match 0 rijen → skip, geen dubbele afsluiting |
| 4 | Cron draait 2× kort na elkaar | 2e run: geen kandidaten (`auto_close_reason` niet null), Chiron-cache hit blokkeert dubbele MOW-call |
| 5 | Chiron 5xx | `fetchWithRetry` (2×). Aanhoudende fout → `is_error=true`, audit `chiron_success=false`, next cron retry-t binnen `chiron_retry_until` (6u) |
| 6 | Audit-inspectie | `SELECT * FROM ride_auto_close_audit ORDER BY closed_at DESC` toont reason, tijd, GPS, km |

## Beveiliging

- Edge function: `verify_jwt=false` (cron kan geen user-JWT tonen). Vereist de publieke apikey header — pg_cron levert deze automatisch mee.
- Endpoint is idempotent en heeft geen effect op ritten die al `completed` of manueel afgesloten zijn — zelfs een misbruikte call kan geen schade aanrichten.
- Alle Chiron-credentials worden via AES-256-GCM ontsleuteld (bestaande `CREDENTIALS_ENCRYPTION_KEY`).
- Audit-log is append-only via triggers `prevent_ride_auto_close_audit_mutation`.

## Handmatig testen

```bash
curl -X POST \
  -H "Content-Type: application/json" \
  -H "apikey: <SUPABASE_ANON_KEY>" \
  https://<project>.supabase.co/functions/v1/auto-close-stale-rides
```
