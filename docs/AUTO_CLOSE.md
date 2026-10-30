# Auto-close stale rides

Server-side cronjob die ritten detecteert die onbedoeld actief blijven en er een **taak voor de manager** van maakt. Er wordt **nooit** een aankomst naar Chiron gestuurd: GPS-data van een vergrendeld scherm (webapp) is onbetrouwbaar, dus tijd, afstand en eindpunt worden niet geraden.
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
- Ritten met `auto_close_reason IS NOT NULL` worden overgeslagen (elke rit krijgt maximaal één taak).

Instel## Flow per rit

1. RPC `auto_complete_ride(_ride_id, _reason)` (service role, `FOR UPDATE`). Rit niet meer `started`/`arrived` of al gemarkeerd → `{"result":"skipped"}`.
2. Voor **elke** kandidaat (timeout én abandoned) zet de RPC enkel: `auto_close_reason`, `auto_closed_at`, `chiron_open_issue='missing_arrival'`, `chiron_issue_deadline = start_time + 5 dagen`, `is_error=true` en `manager_note` "Rit zonder aankomst — vul prijs en eindpunt aan vóór …". De rit blijft `started`/`arrived`, zonder `end_time`/`completed_at`. **Geen rij in `chiron_outbox`.** Antwoord altijd `{"result":"task"}` (+ eventueel `push_job_id`).
3. Audit in `ride_auto_close_audit` met `chiron_success=false`, `chiron_error='Taak voor manager: rit zonder aankomst'`.
4. Meldingen:
   - Manager: `monitor-api-health` (elk kwartier) bundelt via `get_chiron_notification_candidates` → soort `missing_arrival_open` → mail `chiron-outbox-alert`. 24u vóór de deadline volgt nog `missing_arrival_due`.
   - Chauffeur: job `kind='ride_open'` in `driver_push_queue`; `send-driver-push` laadt de rit uit de database en stuurt "Je rit loopt nog – rond hem af in APEX Driver" (alleen als de rit nog `started`/`arrived` is).
5. Afronden: de chauffeursapp toont de rit nog als lopend met de knop Afronden. `complete_ride` rondt hem normaal af (aankomst via outbox met echte gegevens), wist de open taak en zet `is_error=false`. De manager kan ook via de taak afronden.

## Testscenario's

| # | Scenario | Verwacht |
| --- | --- | --- |
| 1 | Rit >24u actief | taak `missing_arrival`, rit blijft open, geen outbox-rij, audit-rij |
| 2 | Rit zonder GPS-update >2u | idem |
| 3 | Handmatige STOP net vóór cron | RPC ziet `completed` → skipped |
| 4 | Cron draait 2× | 2e run: `auto_close_reason` gezet → geen kandidaat |
| 5 | Chauffeur rondt daarna af | `complete_ride` → completed, aankomst in outbox, taak gewist |

## Beveiliging

- Edge function: `verify_jwt=false`, maar elke aanroep vereist header `x-cron-secret` (gecontroleerd via `requireCronSecret`); zonder geldig geheim → 401/403.
- De functie kan geen Chiron-bericht versturen; misbruik kan hoogstens een taak aanmaken voor een rit die echt al uren open staat.
- Audit-log is append-only via triggers `prevent_ride_auto_close_audit_mutation`.

worden via AES-256-GCM ontsleuteld (bestaande `CREDENTIALS_ENCRYPTION_KEY`).
- Audit-log is append-only via triggers `prevent_ride_auto_close_audit_mutation`.

## Handmatig testen

```bash
curl -X POST -H "Content-Type: application/json" -H "x-cron-secret: <CRON_SECRET>" \
  https://<project>.supabase.co/functions/v1/auto-close-stale-rides
```
