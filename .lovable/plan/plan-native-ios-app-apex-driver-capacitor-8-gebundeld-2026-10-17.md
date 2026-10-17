# Plan: native iOS-app "APEX Driver" (Capacitor 8, gebundeld)

Uitgangspunt: alle native code achter `isNative()`-guards en dynamische imports. Web/PWA, subdomeinen en de Chiron-flow voor echte bedrijven blijven ongewijzigd. Elke fase eindigt met een verslag; daarna wacht ik op akkoord.

## Fase 1 – Router & config
- `src/lib/native.ts` (nieuw): `isNative()`, `platform()`, veilige `loadPlugin()`-wrapper.
- `src/components/SubdomainRouter.tsx`: `getAppType()` geeft eerst `'driver'` terug als `isNative()`; verder ongewijzigd.
- `capacitor.config.ts`: appId `be.apextracker.driver`, appName `APEX Driver`, webDir `dist`; `server`- en `android`-blok weg; SplashScreen/StatusBar/ios behouden.
- `src/main.tsx`: op native SplashScreen.hide() en StatusBar-stijl na eerste render.
- Packages: `@capacitor/splash-screen`, `@capacitor/status-bar`, `@capacitor/app`, `@capacitor/network`, `@capacitor/browser` (alle v8).
- Risico: de vorige appId (`app.lovable…`) verandert; als er al een App Store-record bestaat met die ID moet dat nieuw.

## Fase 2 – Achtergrond-GPS
- `src/lib/location.ts` (nieuw): `startWatch(cb, onError) → stop()`; cb krijgt `{lat, lng, accuracy, timestamp}`.
  - Native: `@capacitor-community/background-geolocation` `addWatcher({ backgroundTitle, backgroundMessage, requestPermissions: true, stale: false, distanceFilter: 10 })`, stop via `removeWatcher`.
  - Web: `navigator.geolocation.watchPosition` met huidige opties.
- `src/lib/tripDistance.ts` (nieuw, puur): Haversine + filters (50 m, 5 m, 200 km/u) gedeeld door beide hooks; unit-tests op de filters.
- `src/hooks/useActiveTripTracking.ts`: gebruikt `location.ts`. Native: flush vanuit de locatie-callback, gethrottled op 30 s, plus flush bij App `pause`/`resume`; geen setInterval. Web: huidig gedrag (interval + visibilitychange).
- `src/hooks/useTripDistance.ts` en `useGeolocation.ts` (enkel waar voor ritten gebruikt): zelfde abstractie.
- Watcher stopt bij arrived/completed/cancelled en unmount (bestaande `enabled`-vlag).
- Package: `@capacitor-community/background-geolocation` (compat met Cap 8 eerst nakijken; anders laatste versie met peer-override).

## Fase 3 – Scherm aan tijdens rit
- `src/hooks/useKeepAwakeDuringTrip.ts` (nieuw), gebruikt in `DispatchDashboard.tsx`: keepAwake bij een rit met status `started`, allowSleep zodra er geen is. Alleen native.
- Package: `@capacitor-community/keep-awake`.

## Fase 4 – Face ID
- `src/lib/biometric.ts` + `src/components/driver/BiometricLock.tsx` (nieuw), ingehaakt in `DriverApp.tsx`.
- Na eerste wachtwoordlogin eenmalig vragen; keuze in `@capacitor/preferences` (ook installeren).
- Vergrendelen bij app-start en bij resume na >5 min achtergrond; fallback "Inloggen met wachtwoord" = signOut → loginscherm.
- Nooit vergrendelen met rit `started`/`arrived` (hergebruik de hasActiveTrip-bron uit `SessionTimeoutProvider`, naar een gedeelde helper verplaatst).
- Packages: `@aparajita/capacitor-biometric-auth`, `@capacitor/preferences`.

## Fase 5 – Pushmeldingen
- Migratie: tabel `driver_push_tokens` (id, driver_id → drivers ON DELETE CASCADE, user_id uuid, token unique, platform default 'ios', created_at, last_seen_at), GRANTs, RLS: chauffeur insert/update/delete/select enkel waar `user_id = auth.uid()` en driver_id bij die user hoort; service_role alles.
- `src/lib/push.ts`: na login permissie, register, upsert token; verwijderen bij logout; tik op melding → ritoverzicht.
- Edge function `send-driver-push` (service-role-only via bestaande `requireServiceRole`): ES256-JWT met .p8, HTTP/2 naar APNs sandbox/production, 410/BadDeviceToken → token wissen. Ontbrekende secrets → stil overslaan met log, geen fout.
- Trigger: DB-trigger `AFTER UPDATE/INSERT ON rides` wanneer `driver_id` nieuw gezet wordt en `ride_status='assigned'` en de wijziging niet door de chauffeur zelf komt (claimen uit pool) → `pg_net` naar `send-driver-push` met service-sleutel uit vault (zelfde patroon als bestaande cron-aanroepen). Zo hangt het niet van de managerbrowser af. Tekst "Nieuwe rit toegewezen", body ophaaltijd (Europe/Brussels) + ophaaladres indien aanwezig.
- Package: `@capacitor/push-notifications`. Geen Firebase.

## Fase 6 – Demomodus voor Apple Review
- Migratie: `companies.is_demo boolean NOT NULL DEFAULT false`; toegevoegd aan beschermde velden (enkel admin/service role wijzigt).
- Server-side kortsluiting vóór elke Chiron-aanroep: `chiron-proxy`, `chiron-outbox-worker`, `chiron-test-ride`, `chiron-test-batch`, `auto-close-stale-rides`, `validate-api-credentials`, `monitor-api-health`. Voor demobedrijven: geen netwerkcall; outbox-item en rit gemarkeerd als gesimuleerd verzonden (nieuwe waarde/kolom `chiron_simulated boolean`), zodat documenten en statussen normaal werken. Payload-opbouw, serializer, foutcodes en OAuth blijven onaangeroerd.
- `DriverApp.tsx`: `hasApiConnection = true` als bedrijf `is_demo`.
- Uitsluiten op `is_demo`: Stripe/facturatie (checkout, billing-cron, Billit), MRR/subscription-stats, admin-stats, compliance-/outbox-/API-alerts, lifecycle- en onboardingmails, publieke stats.
- Seed (service-role, via datatool): bedrijf "APEX Demo Taxi" (is_demo, verified, interne account), voertuig, chauffeur `appreview@apextracker.be` met actieve toewijzing. Wachtwoord: account krijgt een uitnodiging/herstellink naar dat adres (geen wachtwoord via mij, conform projectregel); jij zet het via die link.

## Fase 7 – Opkuis native
- `InstallAppBanner`, `CookieConsentBanner`, `WhatsAppButton`: return null bij `isNative()`.
- `index.html`: `viewport-fit=cover` toevoegen (zoom blijft toegelaten). Safe-area padding op header, FAB/onderste knoppen, dialogs/sheets in de chauffeurs-UI (bestaande `.safe-area-*`-klassen).
- `src/lib/openExternal.ts`: native → `Browser.open`, web → huidig gedrag; toepassen op voorwaarden/privacy/contact/wachtwoord-vergeten links in chauffeurs-UI.
- `src/lib/offlineStorage.ts` / sync-aanroeper: op native `Network` 'networkStatusChange' (connected) en App 'resume' → `syncPendingTrips`.

## Xcode-instellingen (voor jou)
- Info.plist: `NSLocationWhenInUseUsageDescription`, `NSLocationAlwaysAndWhenInUseUsageDescription`, `NSFaceIDUsageDescription`, `UIBackgroundModes` = `location` (+ `remote-notification` optioneel).
- Capabilities: Push Notifications, Background Modes → Location updates; Associated Domains niet nodig.
- Push: .p8-sleutel aanmaken in Apple Developer → secrets APNS_KEY_ID, APNS_TEAM_ID, APNS_PRIVATE_KEY, APNS_BUNDLE_ID, APNS_ENV.

## Beslissingen eigenaar
1. Push bij toewijzen en herwijzen door manager (nieuwe chauffeur krijgt melding). Geen push als de wijziging door de toegewezen chauffeur zelf gebeurt (auth.uid() = user_id van die chauffeur): niet bij pool-claim, niet bij zelf aangemaakte rit.
2. is_demo: API-koppelings- en testbatch-schermen volledig verborgen; in admin-dashboard zichtbaar met label "Demo".
3. Face ID-time-out vast 5 minuten in v1.
4. Review-account appreview@apextracker.be; uitnodigings-/herstellink naar dat adres.
5. Geen bestaand App Store-record met de oude appId.

## Technische risico's
- Plugin-compatibiliteit met Capacitor 8 (background-geolocation, keep-awake, biometric) controleer ik bij installatie; zo nodig versie-pinning.
- iOS kan de app ook met background-location doden bij geheugendruk; DB-snapshot elke 30 s beperkt het verlies.
- pg_net-trigger: push mag een ritwijziging nooit laten mislukken (fouten worden geslikt).
