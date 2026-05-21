# Testfase herstart + documenten blijven werken

## Probleem

1. **Documenten worden nooit gegenereerd.** `ApiTab.tsx` haalt testritten uit de `rides` tabel met `ritnummer LIKE 'TEST-%'`, maar de testbatch (`chiron-test-batch` / `chiron-test-ride`) schrijft enkel naar `chiron_test_rides` en `chiron_api_calls`. De `rides` tabel blijft leeg → Vervoersbewijs/Rittenstaat-knoppen vinden geen data.
2. **Reset wist alles.** `resetTestPhase` (manager én admin) doet `DELETE FROM chiron_test_rides` + reset credentials. Daarna is er geen enkel spoor van de geslaagde testritten meer → ook bestaande documenten kunnen niet meer hergegenereerd worden.

## Oplossing in het kort

- Bewaar bij voltooiing van de testfase een **onveranderlijke snapshot** van de 10 geslaagde testritten in een aparte tabel `chiron_test_ride_archive`.
- Document-generator leest uit die archief-tabel (niet meer uit `rides`).
- Reset wist enkel `chiron_test_rides` + `test_phase_completed_at`; archief blijft staan. Bij een nieuwe geslaagde testronde wordt het archief overschreven (1 actieve snapshot per company).
- Herstart-knop blijft zoals nu (manager + admin), met aangepaste tekst: "Testritten blijven bewaard voor je vergunningsaanvraag."

## Wijzigingen

### 1. Database (migratie)

Nieuwe tabel `chiron_test_ride_archive`:
- `company_id` (uniek), `ritnummer`, `vertrek_payload jsonb`, `aankomst_payload jsonb`, `vertrek_sent_at`, `aankomst_sent_at`, `archived_at`.
- RLS: managers van eigen company SELECT, admins ALL, service_role INSERT/UPDATE.
- UNIQUE op `(company_id, ritnummer)` zodat per ronde overschreven kan worden.

### 2. Edge function `chiron-test-batch`

Na succesvol voltooien van de 10 ritten (20 berichten):
- `DELETE FROM chiron_test_ride_archive WHERE company_id = ?` (oude snapshot opruimen).
- `INSERT` één rij per ritnummer met `request_payload` uit `chiron_api_calls` (vertrek + aankomst).
- Zet `test_phase_completed_at = now()` op `company_api_credentials` (gebeurt vandaag al elders — controleren).

Alternatief: trigger op `chiron_test_rides` die bij het 20e succesvolle bericht de archive vult. Edge function blijft simpeler, ik kies daarvoor.

### 3. Document-generator (`ApiTab.tsx`)

Vervang de huidige fetch uit `rides`:
```ts
.from('chiron_test_ride_archive')
.select('*')
.eq('company_id', companyId)
.order('vertrek_sent_at', { ascending: true });
```

Mappen naar het `RideForDocument`-formaat: `ritnummer`, `start_time = vertrek_sent_at`, `end_time = aankomst_sent_at`, `driver_name`/`vehicle_nummerplaat`/`bestuurderspasnummer` uit `vertrek_payload`, lat/lng uit payload.

Géén `afstand_km` of `price_eur` (testritten bevatten die niet — strookt met "geen financial/distance tracking").

### 4. Reset-flow

- `useChironTestPhase.resetTestPhase` en `useAdminChironTestPhase.resetTestPhase`: blijven `chiron_test_rides` wissen en credentials resetten. **Niet** `chiron_test_ride_archive` aanraken.
- AlertDialog-tekst (`manager.testPhase.resetDescription` + admin dialog) aanvullen: "De reeds gegenereerde testritten voor je vergunningsaanvraag blijven bewaard."

### 5. UI-zichtbaarheid documenten

In `ApiTab.tsx`: documenten-kaart toont download-knoppen zodra `chiron_test_ride_archive` ≥ 1 rij heeft (i.p.v. `test_phase_completed_at`-check). Zo blijven knoppen klikbaar ook na een reset zolang er ooit een geslaagde ronde was.

## Acceptatiecriteria

- Manager voltooit testfase → 10 ritten staan in `chiron_test_ride_archive` → Vervoersbewijs/Rittenstaat-PDF's bevatten 10 echte testritten.
- Manager (of admin) klikt "Reset testfase" → `chiron_test_rides` leeg, credentials terug op `test`, maar download-knoppen blijven werken met de oude snapshot.
- Nieuwe geslaagde ronde overschrijft de oude snapshot (1 actieve set per company).
- Geen wijzigingen aan `rides` tabel of business-logic rond afstand/prijs.

## Memory-impact

Update `mem://features/onboarding/permit-submission-gate` en de core-line over permit-docs naar de nieuwe bron (`chiron_test_ride_archive`).
