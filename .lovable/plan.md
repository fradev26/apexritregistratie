# Rittenoverzicht & inspectiedocument met exacte Chiron-payload

## Doel
Chauffeur kan tijdens controle per rit aantonen wat geregistreerd is én wat exact naar Chiron werd verstuurd, op basis van immutable opgeslagen payloads.

## 1. Source of truth — `chiron_api_calls` (bestaande tabel)

De `chiron-proxy` edge function logt al elke verzending in `chiron_api_calls` (regel 310 van `supabase/functions/chiron-proxy/index.ts`):

- `request_payload` (jsonb) — exact zoals naar Chiron gestuurd
- `response_body`, `http_status`, `success`, `error_codes`
- `direction` (`vertrek` / `aankomst`), `ritnummer`, `company_id`, `environment`, `created_at`

Dit is dé bron voor het inspectiedocument. Geen herberekening, geen UI-afgeleide data.

### Immutability (DB migratie)
1. RLS heeft geen UPDATE-policy voor non-admins → al immutable voor managers/drivers.
2. Toevoegen: BEFORE UPDATE/DELETE trigger op `chiron_api_calls` die exceptie gooit:
   `RAISE EXCEPTION 'chiron_api_calls is append-only (audit log)'`
   — geldt ook voor service role en platform_admin, behalve via expliciete bypass `SET LOCAL app.audit_bypass = 'on'` (alleen voor toekomstige onderhoudsmigraties).
3. RLS-policy toevoegen voor drivers (SELECT):
   ```sql
   CREATE POLICY "Drivers view own company chiron api calls"
   ON chiron_api_calls FOR SELECT TO authenticated
   USING (company_id = get_driver_company_id(auth.uid()));
   ```
   Filtering op `ritnummer` van eigen ritten gebeurt client-side via join met `rides.driver_id`.

## 2. Driver — Rittenoverzicht

Nieuwe component `src/components/driver/RidesHistorySheet.tsx` (shadcn `Sheet` van rechts, mobile fullscreen).

**Query** (`src/hooks/useDriverRideHistory.ts`):
```ts
supabase.from('rides')
  .select('id, ritnummer, ride_status, pickup_address, dropoff_address,
           pickup_time, start_time, end_time, afstand_km, price_eur,
           is_error, chiron_status,
           chiron_api_calls!inner(direction, success, http_status, created_at, error_codes)')
  .eq('driver_id', driverId)
  .in('ride_status', ['completed','cancelled','arrived','started','assigned'])
  .order('created_at', { ascending: false })
  .limit(100);
```
`chiron_api_calls` wordt gerelateerd via `(company_id, ritnummer)` — we voegen een **non-FK relationship** via expliciete join in de hook (twee queries: rides + bulk fetch van calls per ritnummer-set, samengevoegd in JS) zodat we geen FK toevoegen die migratie van bestaande data zou breken.

**Lijstweergave per rit** (nieuwste eerst):
- Datum + tijd (`pickup_time` of `start_time`)
- Pickup → dropoff
- Afstand (km), duur (`end_time - start_time` in min, vooraf berekend en getoond — afgeleid van opgeslagen timestamps, niet live)
- Prijs (`price_eur`)
- Statusbadge:
  - `Verzonden` (groen) — laatste call met `direction='aankomst'` heeft `success=true`
  - `Vertrek OK, geen aankomst` (geel) — alleen vertrek-call succesvol
  - `Niet verzonden` (rood) — `is_error=true` of geen geslaagde call
  - `Offline (in queue)` — rit heeft geen `chiron_api_calls` rij maar status ≥ started en `navigator.onLine === false`
- Timestamp van laatste verzending (`max(chiron_api_calls.created_at)`)

## 3. Inspectiedocument (vrachtbrief)

Nieuwe component `src/components/driver/InspectionDocument.tsx` — vervangt rol van huidige `WaybillDialog` voor afgeronde ritten. Voor **actieve** rit blijft de bestaande `WaybillDialog` (live state) werken; voor **historische** ritten opent dit document.

Open via:
- Tap op rit in rittenoverzicht
- Bestaande FAB-knop linksonder: opent eerst het overzicht; bij actieve rit direct het inspectiedocument van die rit (huidig gedrag behouden).

**Inhoud (volledig op opgeslagen data):**
1. **Header**: bedrijfsnaam, KBO, voertuig (`config.nummerplaat`), chauffeur (`config.chauffeurNaam`, `bestuurderspasnummer`), unieke rit-ID (`rides.id` + `ritnummer`).
2. **Rit-info**: pickup/dropoff adres+tijd, afstand, prijs, betaalmethode, contractnummer/contractant.
3. **Chiron verzendstatus**: per `direction` (`vertrek`, `aankomst`):
   - Verzonden op (`created_at`)
   - HTTP-status, success, environment
   - Error codes (indien aanwezig) met Nederlandse uitleg via `chiron-error-codes`
4. **Exacte payload** (1-op-1 uit `request_payload`):
   - Leesbaar geformatteerd (label/value tabel) per veld van `ChironTaxiritRequest`
   - Plus collapsible "Ruwe JSON" (`<pre>` met geformatteerde JSON) — bewijswaarde
5. **Print-knop**: `window.print()` met `@media print` styling (full A4, geen FAB/nav).

UX:
- Mobile-first, fullscreen `Dialog` op kleine viewports
- Sticky header met "Sluiten" + "Print"
- Geen interactieve berekeningen; alle velden tonen `—` als null

## 4. Edge cases

| Geval | Gedrag |
|---|---|
| Geen Chiron-call | Sectie "Niet verzonden naar Chiron" + reden uit `rides.manager_note` / `is_error` |
| Offline queue | Banner: "Wordt verzonden zodra online (in lokale queue: N items)" via bestaande `getPendingTrips()` |
| Dubbele verzending | Idempotency cache in proxy logt enkel eerste succes; UI toont alle rijen chronologisch zodat dubbel zichtbaar is. Geen ontdubbeling in UI. |
| Gedeeltelijke data | Lege velden tonen `—`; payload-sectie toont alleen aanwezige keys |
| Rit zonder driver_id (pool) | Niet getoond in chauffeur-overzicht (filter `driver_id = self`) |

## 5. Multi-tenant isolatie

- Rides: bestaande RLS (`driver_id` of `company_id`).
- chiron_api_calls: nieuwe SELECT-policy strikt op `company_id = get_driver_company_id(auth.uid())`.
- Geen client-side cross-company queries; alle filters server-side.

## 6. Bestanden

**Migratie**
- `supabase/migrations/<ts>_chiron_audit_immutability.sql` — driver SELECT policy + immutability trigger.

**Nieuw**
- `src/hooks/useDriverRideHistory.ts`
- `src/components/driver/RidesHistorySheet.tsx`
- `src/components/driver/InspectionDocument.tsx`

**Aangepast**
- `src/components/driver/DispatchDashboard.tsx` — FAB linksonder opent nu `RidesHistorySheet`; binnen sheet → `InspectionDocument` voor geselecteerde rit. Actieve rit krijgt prominente "Toon vrachtbrief"-knop bovenaan de sheet.
- `src/i18n/locales/{nl,en,fr}.json` — keys onder `driver.history.*` en `driver.inspection.*`.

## 7. Audit-garanties (samenvatting)

- **Waar**: `chiron_api_calls.request_payload` (jsonb).
- **Immutable**: BEFORE UPDATE/DELETE trigger blokkeert wijziging; RLS verhindert non-admin mutaties.
- **Overzicht**: query op `rides` (driver_id = self) + join `chiron_api_calls` op `(company_id, ritnummer)`.
- **Inspectiedocument**: rendert exclusief uit `rides`-rij + `chiron_api_calls`-rijen. Géén live berekening, géén afleiding van payload-velden.
