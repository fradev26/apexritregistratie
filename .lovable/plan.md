# Plan: risico's uit de audit van 1 oktober verhelpen

Uitvoering fase per fase (A, B, C, D), met een verslag en stop na elke fase. Berichtopbouw (`chiron-payload.ts`, serializer), foutcodetabel en OAuth-module blijven onaangeroerd, behalve B3 (contractdatums in `validateChironPayload`) en B4 (prijs bij vertrek) waar de opdracht dat uitdrukkelijk vraagt.

## Wat ik nu aantref

| Punt | Huidige toestand |
|---|---|
| A1 | `rides` heeft één brede UPDATE-policy "Update rides" (rol public). Er bestaat geen trigger die Chiron-velden afschermt; ritstatus kan via REST rechtstreeks gewijzigd worden (enkel de transitie-trigger controleert de volgorde). `useRideActions.updateStatus`/`cancel`/`claim` schrijven rechtstreeks (toegelaten). |
| A2 | `close-orphaned-ride` bestaat nog als edge function. Wordt enkel aangeroepen vanuit `useActiveTrip.ts`, dat buiten zijn eigen test (`useActiveTrip.test.ts`) nergens gebruikt wordt. |
| A3 | `syncPendingTrips` verwijdert een actie met `deletePendingTrip` ook als de RPC weigert (`if (res.error) { failed++; continue; }`): stil verlies. |
| A4 | Archief: policies "Service role manages archive" en "Admins manage all archive" (ALL, public) plus manager-UPDATE voor de adrescache. Geen trigger die payloadkolommen beschermt. |
| A5 | `chiron_test_rides`: managers hebben INSERT/UPDATE/DELETE-policies. `useChironTestPhase.ts` zet zelf `test_phase_completed_at` (r. 242) en reset via directe update/delete (r. 272–282); `useAdminChironTestPhase.ts` en `CompaniesTab.tsx` doen hetzelfde. `company_api_credentials`: managers hebben INSERT/UPDATE/DELETE. Demo-modus (`isDemo` bij `DEMO-`/`TEST-`) zit in `chiron-test-ride` en `chiron-test-batch`; testbatch valt terug op actieve credentials (r. 142–153). |
| A6 | `CHIRON_EUROPE_BOUNDS` bestaat in `chiron-payload.ts`. De exacte controles in `start_ride` lees ik bij de start van A6 na. Ze worden daarna aangevuld, niet geherstructureerd. |

De rechten per rol (grants) en de volledige functiebodies van `start_ride`/`complete_ride`/`auto_complete_ride` lees ik in bij de start van fase A met `pg_get_functiondef`, en neem ik op in het verslag.

## Fase A — hoog risico

**A1** Migratie: trigger `guard_ride_protected_fields` (BEFORE UPDATE op `rides`). Weigert voor `authenticated` zonder `apex.ride_rpc = 'on'`: status naar started/completed en wijzigingen aan de opgesomde Chiron-/tijd-/GPS-/afsluitvelden. `manager_note` is enkel toegelaten voor manager/admin. Service role passeert. `set_config('apex.ride_rpc','on',true)` komt in start_ride, complete_ride, _complete_ride_core, auto_complete_ride, correct_and_resend_outbox, manager_complete_open_ride, resolve_open_departure en handle_ride_cancel_after_departure (indien die schrijft). Ik controleer dat bestaande triggers die zelf velden zetten (bv. de annulering na vertrek) door de vlag of door SECURITY DEFINER-context niet geblokkeerd worden.

**A2** Ik verwijder `supabase/functions/close-orphaned-ride` en de deployment, `useActiveTrip.ts` en de test ervan. Daarna controleer ik dat de functie 404 geeft.

**A3**
- Migratie: RPC `report_offline_action_failure(...)` zet `chiron_open_issue='offline_action_rejected'`, deadline ts + 5 dagen en details, en maakt een melding aan voor chiron-notify.
- `start_ride`/`complete_ride` krijgen `_offline boolean default false`. Bij `_offline` met een tijdstip in het verleden wordt PAYMENT_OVERDUE overgeslagen en gelogd.
- `chironApi.ts`: weigeringen worden lokaal als `failed` bewaard, met code en melding, en op de server gemeld.
- `offlineStorage.ts` krijgt een status per item.
- `ChironOutboxAttention` toont het nieuwe issuetype.
- De chauffeur ziet een blijvende banner in `DispatchDashboard`.

**A4** Migratie: REVOKE INSERT/UPDATE/DELETE voor authenticated/anon. Daarna alleen kolom-GRANT UPDATE (pickup_address, dropoff_address). De admin-ALL-policy wordt teruggebracht tot lezen. Een trigger weigert wijzigingen aan payloads, ritnummer, company_id en *_sent_at buiten service role.

**A5**
- Migratie: schrijf-policies op `chiron_test_rides` en `company_api_credentials` worden verwijderd en schrijfgrants ingetrokken.
- Nieuwe SECURITY DEFINER-functies `complete_chiron_test_phase(company_id)`: controleert minstens 10 volledige, geslaagde testritten zonder foutcodes in test. `reset_chiron_test_phase(company_id)`: alleen voor manager van het bedrijf of admin.
- `encrypt-credentials` negeert `testPhaseCompletedAt`.
- De hooks en `CompaniesTab` gebruiken voortaan de RPC's.
- In `chiron-test-ride` en `chiron-test-batch` wordt de demo-modus verwijderd. De testbatch valt niet meer terug op productie: er komt een duidelijke fout.
- Ik controleer `trg_auto_activate_on_production`.
- Wat wegvalt voor het demo-account meld ik in het verslag. Verwacht: geen gesimuleerde testfase meer; bestaande demo-ritten via `simulate-demo-rides` (service role) blijven werken.

**A6** `start_ride` krijgt MISSING_VEHICLE, MISSING_DRIVER_PASS, INVALID_GPS en INVALID_TIME, plus het automatisch invullen van `driver_id` als een chauffeur een rit zonder chauffeur start. In `RPC_CODES` komen Nederlandstalige meldingen.

Live controle A: een transactie per regel met `set local role authenticated` en de JWT-claims van een echte chauffeur en manager, daarna ROLLBACK.

## Fase B — middel risico

- **B1** Een offline gestarte rit wordt uit de wachtrij afgeleid en als "onderweg" getoond (`useDriverRides`/`DispatchDashboard`). Afsluiten zet een complete-actie in de wachtrij met het echte tijdstip en de echte plaats.
- **B2** In `encrypt-credentials`, na geslaagde opslag en tokencontrole voor productie: outbox-rijen in `failed_config` van minder dan 5 dagen oud gaan terug naar `pending`, en dat wordt gelogd.
- **B3** In `validateChironPayload` gebeurt de datumvergelijking op de Brusselse kalenderdatum. Deno-tests rond middernacht, zomertijd en wintertijd.
- **B4** Migratie: `rides.price_fixed`. Een vinkje in `ManagerNewRideDialog` en de chauffeursdialoog. De prijs gaat alleen mee bij vertrek als `price_fixed` aan staat of bij subregistratie. `auto_complete_ride` gebruikt de prijs alleen bij `price_fixed`; anders wordt het een managertaak.

## Fase C — documenten

- Rittenstaat: de tweede regel blijft leeg, behalve reiziger en postcode/gemeente.
- Dienstgroepering: zelfde chauffeur en wagen, met een pauze van minder dan 4 uur tussen ritten, ook over middernacht. Het dienstnummer volgt uit de eerste rit. Een gedeelde helper groepeert in RidesTab en ApiTab.
- Vervoersbewijs: kopteksten en vetgedrukte tekst aangepast, btw-nummer zonder voorvoegsel.
- Retentie: `mask_old_chiron_payloads` maskeert ook `chiron_test_rides`. Het archief komt alleen in het rapport.
- Tests: nachtdienst 22:00–04:00 en een pauze van 5 uur.

## Fase D — controle

Vitest- en Deno-tests per punt, en alle bestaande tests moeten groen blijven. De 5 bekende i18n-fouten meld ik apart. Live controles fase A met rollback. Daarna een lijst van T1–T19 met wat nog een mow-acc-run of toestel nodig heeft. Er gebeurt geen run zonder jouw akkoord.

## Technische aandachtspunten
- Veldnamen (bv. `chiron_open_issue`, `last_gps_*`) controleer ik eerst tegen het schema. Als een veld niet bestaat, meld ik dat in plaats van het te verzinnen.
- Nieuwe tabellen zijn er niet. Bij nieuwe functies zet ik GRANT EXECUTE alleen voor de juiste rollen.
