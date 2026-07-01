
# Robuuste "Resume Active Trip"-flow

## Doel
De actieve rit in de database is de enige bron van waarheid. Een sessie-timeout, handmatige logout, browser-crash of netwerkverlies mag nooit leiden tot dataverlies of onbedoelde beëindiging. Na opnieuw inloggen wordt een lopende rit automatisch hervat met alle timers, kilometerregistratie en Chiron-sync.

## Huidige situatie (analyse)
- `useActiveTrip` slaat actieve rit lokaal op (`localStorage: apex_active_trip`) én scant al voor "orphaned rides" in DB (`rides.chiron_status = 'vertrek'`) bij herstart — maar alleen wanneer localStorage leeg is en `driverId` bekend is bij eerste render.
- `SessionTimeoutProvider` schakelt timeout uit zolang localStorage een trip bevat — maar niet als localStorage al gewist is (bv. private browsing, ander device, cache clear).
- Er is geen `sync` van kilometerstand/GPS-accumulatie naar de DB tijdens de rit; bij crash gaat de tussenstand verloren.
- De orphan-check zit alleen in `useActiveTrip` — niet gegarandeerd voor login-flow (component mount vs auth ready timing).

## Wijzigingen

### 1. DB als bron van waarheid — sessie-timeout ontkoppelen
`SessionTimeoutProvider`: bepaalt "active trip" niet langer alleen via localStorage, maar via een lightweight polled query op `rides` (`chiron_status = 'vertrek'` voor de ingelogde driver). Timeout wordt uitgeschakeld zolang er een DB-actieve rit bestaat, ongeacht localStorage.

### 2. Actieve-rit hervatting bij login
Nieuwe hook `useActiveTripResume(driverId, companyId)` die:
- direct na auth-ready een query doet op `rides` waar `driver_id = current` en `chiron_status = 'vertrek'` en `is_error != true`;
- de meest recente hydrateert naar `localStorage` én naar de `useActiveTrip`-state (ritnummer, start_time, start_lat/lng, rideId);
- de bestaande `ORPHAN_RESUME_THRESHOLD_HOURS` (8u) blijft respecteren — oudere rides worden alsnog afgesloten via `close-orphaned-ride` edge function.

Deze hook wordt aangeroepen in `DriverContent` (in `pages/DriverApp.tsx`) zodra `driverConfig` geladen is, vóór `DispatchDashboard` mount. Zo is bij eerste render van het dashboard de trip al hersteld en kan de UI direct naar het lopende-rit scherm openen.

### 3. GPS/km-tussenstand persistent in DB
Uitbreiding op `rides`: nieuwe kolommen `last_gps_lat`, `last_gps_lng`, `last_gps_at`, `accumulated_km`, `accumulated_km_updated_at`.
- Tijdens actieve rit schrijft de GPS-tracker (bestaande `automatic-distance-tracking`) elke ~30s deze velden weg (throttled upsert).
- Bij resume worden `accumulated_km` en `last_gps_*` teruggeladen in de tracker-state, zodat de kilometerteller doorloopt vanaf waar hij stopte i.p.v. bij nul te beginnen.
- Timer (`elapsed`) wordt herberekend uit `rides.start_time` — al persistent.

### 4. Auto-open lopende-rit scherm
`DispatchDashboard`: bij mount wanneer `myRides` een rit bevat met `chiron_status = 'vertrek'` (of de resumed trip), wordt de bijhorende `RideCard` in "active" state getoond en de trip is direct beëindigbaar via de bestaande `RideCompletionDialog`. Geen extra UI-flow — de bestaande "mijn ritten" toont de actieve rit al bovenaan; we zorgen dat scroll + focus naar die kaart gaan zodat de chauffeur direct in de context zit.

### 5. Periodieke sync opnieuw starten
Na resume worden expliciet gestart:
- GPS `watchPosition` (via bestaande hook)
- `useDriverRides` refetch subscription (real-time channel)
- Chiron pending-queue flush (`useRideActions` / offlineStorage) — bestaande offline-queue verwerkt automatisch pending vertrek/aankomst.

### 6. Netwerkverlies-scenario
Bestaande offline-queue in `offlineStorage.ts` blijft ongewijzigd. Nieuw: bij reconnect (`useOnlineStatus` -> true) triggert `useActiveTripResume` opnieuw een DB-sanity-check om lokale state en DB weer synchroon te trekken.

## Bestanden

**Nieuw**
- `src/hooks/useActiveTripResume.ts` — resume-orchestratie
- `supabase/migrations/<ts>_ride_gps_snapshot.sql` — extra kolommen + index

**Aangepast**
- `src/components/SessionTimeoutProvider.tsx` — DB-check ipv localStorage-only
- `src/pages/DriverApp.tsx` — resume-hook mount vóór dashboard
- `src/hooks/useActiveTrip.ts` — accepteert hydratatie vanuit resume-hook, publiceert `accumulated_km`
- `src/hooks/useTripDistance.ts` (of equivalent GPS-tracker) — persistente snapshot elke 30s + init vanuit DB-snapshot
- `src/components/driver/DispatchDashboard.tsx` — auto-focus/scroll naar actieve `RideCard` bij resume
- i18n `nl/en/fr` — toast "Rit hervat na herconnectie"

## Testscenario's (acceptatie)
1. **Timeout tijdens actieve rit** — na re-login toont het dashboard direct de lopende rit, timer klopt met `start_time`, km-teller herstart vanuit snapshot, STOP-knop werkt.
2. **Browser sluiten & heropenen** — zelfde als (1); localStorage optioneel, DB is leidend.
3. **Handmatig uitloggen tijdens rit** — na re-login zelfde herstel; toast bevestigt hervatting.
4. **Netwerkverlies + reconnect** — GPS blijft lokaal accumuleren via offline-tracker; bij reconnect wordt snapshot geflushed en offline-queue afgehandeld.
5. **Meerdere timeouts achter elkaar** — iedere re-login triggert `useActiveTripResume`; idempotent, geen dubbele Chiron-calls (bestaande idempotency op `(company_id, ritnummer, direction)` dekt dit).

## Technisch (samenvatting)
- Bron van waarheid: `public.rides` met `chiron_status`, `start_time`, GPS-snapshot kolommen.
- Resume-window: 8u (bestaand `ORPHAN_RESUME_THRESHOLD_HOURS`). Oudere = auto-close.
- Sessie-timeout gate: `!!user && !hasDbActiveTrip` (polled elke 30s + realtime channel op `rides`).
- GPS-snapshot cadence: 30s throttle, upsert op `rides.id`.
- Geen schema-wijziging aan `chiron_status`-enum of state machine.
