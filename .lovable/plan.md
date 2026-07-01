
## Root cause (bevestigd uit `chiron_api_calls`)

Chauffeurs kregen bij het afronden een foutmelding, terwijl Chiron de rit gewoon had geaccepteerd. Voorbeeld response die als "mislukt" werd getoond:

```
httpStatus: OK
message: "De taxirit is verwerkt."
fouten: [
  { code: CH1304, type: "Update", message: "Aankomsttijdstip kreeg een nieuwe waarde ..." },
  { code: CH1307, type: "Update", message: "Aankomst lengtegraad kreeg een nieuwe waarde ..." }
]
```

Twee onafhankelijke bugs in `supabase/functions/_shared/chiron-payload.ts` en `chiron-error-codes.ts`:

1. **Foute classificatie.** `parseChironResponse` markeert élke `fouten[]`-entry als failure. Chiron gebruikt echter een `type`-veld:
   - `type: "Update"` = informatief (veldwaarde bijgewerkt); rit **is** geaccepteerd.
   - `type: "Inhoudelijk"` / `type: "Structureel"` / `type: "Authenticatie"` = échte fout.
   Onze parser negeert `type` volledig.

2. **Foute foutcode-tabel.** `CH1304` staat in onze tabel als "Productie-toegang niet geactiveerd". De échte betekenis van CH1304 is "Update-notice: aankomsttijdstip is gewijzigd". Idem CH1307/1308/1309 (lengte/breedte/adres update-notices) ontbreken volledig.

Gevolg: driver klikt STOP → parser roept "mislukt" → geen `completed`-transitie → driver klikt nogmaals → nieuwe aankomsttijdstip → weer Update-notice → oneindige lus. Na 5 dagen komt daar CH1403 (`Vertrektijdstip meer dan 5 dagen in het verleden`) bovenop en is de rit definitief geblokkeerd bij Chiron.

## Oplossing

### 1. Chiron-response herclassificeren (server-side, één plek)

`supabase/functions/_shared/chiron-payload.ts` → `parseChironResponse`:

- Splits `fouten[]` in `hardErrors` (`type ∈ {Inhoudelijk, Structureel, Authenticatie, Autorisatie}` of onbekend/ontbrekend `type`) en `notices` (`type === "Update"`).
- `success = httpOk && hardErrors.length === 0`. Notices blokkeren nooit.
- Retourneer beide arrays plus `httpStatus`:
  ```ts
  { success, httpStatus, hardErrors: {code,type,message}[], notices: {code,type,message}[], errorMessage, rawResponse, rawText }
  ```
- `errorMessage` alleen uit `hardErrors`.

### 2. Foutcode-catalogus corrigeren

`supabase/functions/_shared/chiron-error-codes.ts`:

- Vervang de incorrecte `CH1304` entry door `"Aankomsttijdstip is gewijzigd (informatief)"` en markeer als `severity: 'notice'`.
- Voeg toe: `CH1307` (lengtegraad update), `CH1308` (breedtegraad update), `CH1309` (adres/vertrekpunt update) — allemaal `severity: 'notice'`.
- Voeg `CH1403` toe: `"Vertrektijdstip ligt meer dan 5 dagen in het verleden — Chiron accepteert geen aankomstmelding meer voor deze rit"` (`severity: 'permanent'`).
- Uitbreiden `ChironErrorInfo` met `severity: 'notice' | 'transient' | 'permanent'` voor toekomstige codes.
- Verplaats de bestaande productie-activatie-tekst naar de juiste code (`CH1306` productieblokkade komt overeen met MOW-documentatie — bevestigen bij hardcopy handleiding, anders behouden onder een nieuwe interne code).

### 3. Chiron-proxy logging & idempotency

`supabase/functions/chiron-proxy/index.ts`:

- Log `notices` apart naar `chiron_api_calls.response_body` maar zet `success = true` en `error_codes = []` wanneer er alleen notices zijn — zo werkt de bestaande idempotency-cache op `(company_id, ritnummer, direction)` en wordt een tweede STOP-poging direct als "already accepted" teruggegeven.
- Backfill-migratie: `UPDATE chiron_api_calls SET success = true WHERE direction = 'aankomst' AND success = false AND http_status = 200 AND NOT (error_codes && ARRAY['CH1403','CH1101','CH1102','CH1103','CH1104','CH1105','CH1106','CH1107','CH1108','CH1109','CH1110','CH1111','CH1112','CH1113','CH1201','CH1204','CH1205','CH1301','CH1302','CH1303','CH1305','CH1306']);` — hierdoor herkent de proxy bestaande "vastgelopen" ritten alsnog als geslaagd.

### 4. Client afronding zonder blokkade

`src/hooks/useRideActions.ts` (complete):

- Bij `result.success === true` (inclusief pure-notice geval) → normale transitie naar `completed`.
- Bij `result.success === false` met een **permanent** foutcode (bv. CH1403, CH1201, CH1202): sluit rit lokaal af als `completed` maar met `is_error = true` en `manager_note` = de Chiron-foutmelding. Toon toast: "Chiron accepteert deze rit niet meer — manager wordt genotificeerd." Driver is niet langer geblokkeerd; manager ziet het via bestaande "ritten met fout"-view.
- Bij `result.success === false` met **transiente** fout (netwerk/5xx/CH1302): huidige gedrag (toast, geen transitie, driver kan opnieuw).

### 5. Auto-close-stale-rides & retry-window

`supabase/functions/auto-close-stale-rides/index.ts` erft dezelfde classificatie automatisch (gebruikt shared helper). Voor rides die CH1403 raken zet auto-close al `is_error` en `chiron_retry_until` — geen extra werk.

### 6. Verificatie

- Deno unit tests voor `parseChironResponse` met 4 fixtures: pure success, alleen Update-notices, één Inhoudelijk + Update, transient 500.
- Manuele reproductie via `supabase--curl_edge_functions` naar `chiron-proxy` met een testrit die al eerder is geaccepteerd → verwacht `success: true`.
- Vastgelopen productieritten worden na de backfill-migratie automatisch door de driver-app afgerond bij een volgende poging (idempotency-cache returnt success).

## Bestanden

- edit `supabase/functions/_shared/chiron-payload.ts`
- edit `supabase/functions/_shared/chiron-error-codes.ts`
- edit `supabase/functions/chiron-proxy/index.ts`
- edit `src/hooks/useRideActions.ts` (permanente-fout pad)
- new `supabase/migrations/<ts>_reclassify_chiron_notices.sql` (backfill)
- new `supabase/functions/_shared/chiron-payload.test.ts`
- update `mem://technical/chiron-api/idempotency` met notice-classificatie

## Acceptatie

1. Aankomstmelding met alleen `type: "Update"` fouten → rit gaat naar `completed`, geen toast-error.
2. Aankomstmelding met `CH1403` (of andere permanent error) → rit wordt lokaal `completed` + `is_error=true`, driver niet geblokkeerd, manager ziet fout.
3. Herhaalde STOP-klik op dezelfde rit → 2e call raakt idempotency-cache, `success=true`, geen dubbele Chiron-hit.
4. Netwerkfout / 5xx → oude retry-gedrag blijft.
5. Historische vastgelopen ritten worden na backfill door een enkele driver-klik afgerond.
