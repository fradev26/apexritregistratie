# Optie A — Dispatch Platform Migratie

Volledige product-pivot van compliance-tool naar dispatch-platform. Op basis van keuzes:
- **Hybride invoer**: manager én chauffeur kunnen ritten aanmaken
- **CRM klantentabel**: herbruikbaar klantenbestand per bedrijf
- **Chiron auto** bij `started` + `completed`
- **Backfill placeholders** voor bestaande rides

Geschatte scope: **4–6 weken**, opgesplitst in 6 fases. Elke fase is op zichzelf werkend en deploybaar.

---

## Strategische impact (lees dit eerst)

1. **Memory `minimalist-compliance-focus` vervalt** — prijs/afstand/klant komen prominent in UI.
2. **Sales-positionering** ("alleen Chiron compliance", lage prijs) is niet langer accuraat. Pricing-pagina, blog-artikelen, landing copy moeten herzien — *apart traject*.
3. **Bestaande klanten** (ionmobiliteitplus, …) zien plots een dispatch-app. Communicatie + opt-in nodig vóór live.
4. **Chiron blijft wettelijk verplicht** — volledige `chiron_api_calls` audit en `validate_ride_status_consistency` trigger blijven.
5. **GDPR**: klantgegevens (naam/tel/adres) opslaan vereist DPA-update en privacy-pagina aanpassing — *apart traject*.

---

## Fase 1 — Datamodel & RLS (week 1)

**Nieuwe tabel `customers`**: `id, company_id, name, phone, email, default_pickup_address, default_dropoff_address, notes, created_by, timestamps`. RLS: managers + drivers van eigen company kunnen lezen; managers kunnen muteren, drivers kunnen INSERT met `created_by=self`.

**Uitbreiding `rides`**:
- `customer_id` (uuid, nullable, FK customers)
- `pickup_address`, `pickup_lat`, `pickup_lng`
- `dropoff_address`, `dropoff_lat`, `dropoff_lng`
- `scheduled_pickup_time` (timestamptz)
- `price_eur` (numeric)
- `payment_method` (enum: cash | card | invoice | app)
- `ride_status` (enum: assigned | started | arrived | completed | cancelled)
- `created_by_role` (enum: manager | driver)
- `assigned_at`, `arrived_at` (timestamptz)

`ride_status` is de nieuwe state-machine kolom. `chiron_status` blijft als compliance-spiegel — twee kolommen, twee verantwoordelijkheden.

**State-machine trigger**: `assigned → started → arrived → completed`, `cancelled` vanaf elke non-terminal state. Reject illegale transities op DB-niveau.

**Backfill**:
```text
ride_status = afgeleid uit chiron_status (vertrek=started, aankomst=completed, geannuleerd=cancelled)
pickup_address = dropoff_address = 'Onbekend (legacy)'
price_eur = COALESCE(kostprijs_eur, 0)
payment_method = 'cash'
created_by_role = 'driver'
```

**RLS uitbreiding `rides`**: managers krijgen INSERT-recht (vandaag alleen UPDATE).

---

## Fase 2 — Service-layer & state machine (week 1-2)

Geen UI, pure logic. Voorkomt rommel in fase 3+.

- `src/lib/timeUtils.ts` — `formatLocalISOString(date)`, `enforceStartBeforeEnd(start, end)`. Vervangt alle `.toISOString()` in driver-flow.
- `src/lib/rideStateMachine.ts` — `canTransition(from, to)`, `getAllowedActions(status)`.
- `src/services/rides.ts` — `createRide`, `transitionRide`, `cancelRide`, `getRidesForDriver`, `getRidesForCompany`.
- `src/services/customers.ts` — CRUD klanten.
- `src/services/chironSync.ts` — wrapt `chironApi.ts`, idempotent op `(ride_id, event_type)`. Triggered door `transitionRide` bij `started`/`completed`.
- **Edge function `chiron-proxy` upgrade**: idempotency-check tegen `chiron_api_calls` — als success-record al bestaat voor `(ritnummer, direction)`, return cached response.
- **Vitest-units**: state machine (alle paden), timeUtils (timezone edges), idempotency.

---

## Fase 3 — Driver App herbouw (week 2-3)

Volledig nieuwe driver UI. Huidige `DriverDashboard.tsx` wordt vervangen.

**Bottom nav (3 tabs)**: Vandaag / Geplande / Voltooid. Profiel via header-icoon.
*(Geen "Verdiensten" tab — voorkomt loon-discussies. Chauffeur ziet wel prijs per rit.)*

**Sticky header**: logo links, status-dot center (online/offline/on_ride), kentekenplaat rechts.

**Ritlijst**: card per rit met klantnaam, pickup/dropoff (afgekort), tijd, status-badge `bg-foreground text-background`, prijs.

**Rit detail** (`/driver/ride/:id`):
- Klantnaam + telefoon (`tel:` link)
- Pickup/dropoff adres + "Open in Waze" + "Open in Google Maps"
- Prijs + betaalmethode + notities
- Action button (groot, mobile): `Start rit` | `Markeer aankomst` | `Voltooi rit` (afhankelijk van state machine)

**Ad-hoc rit aanmaken** (chauffeur): FAB op Vandaag → modal met klant-autocomplete uit `customers` of "Nieuwe klant", pickup/dropoff/prijs/payment. Direct in `assigned`, kan meteen `Start rit`.

**Real-time**: Supabase channel op `rides` filter `driver_id=eq.<id>`.

**Behoud uit huidige app**: `OfflineIndicator`, `InstallAppBanner`, geolocation-hooks (pickup/dropoff GPS-fallback), session-timeout disable tijdens actieve rit.

**Verwijderd**: circular meter, `useActiveTrip`, `TripCompletionModal`, `TripConfirmationModal`. Memory `driver-app/interface` herschrijven.

---

## Fase 4 — Manager Dispatch UI (week 3-4)

Nieuwe sidebar items in manager dashboard.

**Klanten-tab**:
- Tabel: naam, telefoon, laatste rit, totaal ritten
- CRUD modals
- CSV-import (later, niet in MVP)

**Ritten-tab uitbreiding**:
- Bestaande tabel krijgt kolommen: klant, prijs, betaalmethode, ride_status (naast chiron_status)
- "+ Nieuwe rit"-knop → modal: klant-selector / nieuwe klant, pickup/dropoff, scheduled_pickup_time, chauffeur-selector (active drivers), voertuig (auto via assignment), prijs, payment, notities. Submit = `ride_status='assigned'` + real-time push naar driver app.
- Filters per status

**Geen omzet-aggregaten in MVP** — alleen per-rit info. Aggregaten in fase X.

---

## Fase 5 — Resilience & retry-deeplink (week 4-5)

Architectuur-deel uit oorspronkelijke prompt, geadopteerd op nieuwe model.

- **IndexedDB queue** (vervangt `localStorage`): pending state-transitions wanneer offline. Op reconnect: replay in volgorde via `chironSync`. Library: `idb-keyval`.
- **`useRetry(action, options)`** hook — exponential backoff, max attempts, observable status.
- **Retry-deeplink** `/driver/ride/:id?retry=<event>` en `/manager/rides/:id?retry=<event>` — admin/email kan recipient direct naar de rit sturen met auto-retry. Validatie: rit bestaat, `is_error=true`, event matcht state-machine. Bij faal: rode banner met IDs.
- **`visibilitychange`** session refresh — voorkomt mobile background-kill.
- **Chiron error mailing** uitbreiden: link naar deeplink. Geen silent failures.
- **React Query** voor ritlijst-cache: `staleTime: 30s` + `persistQueryClient` (lokale cache laatste 7 dagen).

---

## Fase 6 — Migratie, communicatie, cleanup (week 5-6)

- **Feature-flag** `companies.dispatch_enabled` boolean. Fase 1-5 deployt achter flag. Testbedrijf eerst.
- **In-app announcement** voor bestaande managers: uitleg + opt-in.
- **DPA + privacy-pagina** update (klantgegevens-verwerking).
- **Memory-updates**: `minimalist-compliance-focus` archiveren, `driver-app/interface` herschrijven, nieuwe `dispatch-model` aanmaken.
- **Sales/pricing copy**: apart traject, must-do vóór algemene go-live.
- **Verwijderen na 2 weken stabiliteit**: `useActiveTrip`, `useTripDistance`, oude trip modals, oude `localStorage` queue chiron-deel.

---

## Risico's en mitigaties

| Risico | Mitigatie |
|---|---|
| Bestaande klanten verwarren | Feature-flag + opt-in + uitleg vooraf |
| Dubbel datamodel (chiron_status + ride_status) bugs | DB-trigger valideert consistentie |
| GDPR klantgegevens | DPA-update + privacy-page + RLS strikt per company |
| Verkeerde verwachting omzet/factuur | Geen aggregaten in MVP |
| Chiron-call mist bij offline `started` | IndexedDB queue + idempotency-key in chiron-proxy |
| Pricing-pagina blijft "compliance only" | Apart traject vóór go-live |

---

## Vraag vóór bouw

Ga je akkoord met deze volgorde fase 1 → 6, of wil je een **versnelde MVP**:
- **Fase 1 + 3 alleen** (DB-schema + nieuwe driver app, geen manager-dispatch nog)
- Manager moet ritten via SQL of bestaande UI invoeren tijdens proof-of-concept
- 2 weken tijdwinst, snellere feedback

Bevestig "akkoord plan" of "MVP eerst" en ik begin met Fase 1 (DB-migratie).
