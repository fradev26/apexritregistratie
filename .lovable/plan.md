## Doel
Exploitatievergunning-nummer (EV) wegtrekken uit onboarding-blockers, maar consistent gaten zetten vóór rit-creatie/start.

## 1. Onboarding-stap 1 niet langer blokkeren op EV
- `supabase/migrations/...get_onboarding_status.sql`: nieuwe migratie die `get_onboarding_status` herdefinieert zodat `has_exploitatie` puur informatief blijft maar Stap 1 alleen `has_name && has_kbo` vereist. Veld blijft in payload voor UI-badge.
- `src/hooks/useOnboardingProgress.ts`: `step1Complete = status.has_name && status.has_kbo` (EV verwijderd uit gating).
- `src/components/manager/tabs/CompanyTab.tsx`:
  - Label EV verandert van `*` naar optioneel (kopie `manager.company.exploitatieOptional`).
  - Checklist-item EV verwijderen uit `OnboardingStepCard` (of als "aanbevolen" tonen, niet meegerekend voor `isStepComplete`).
- i18n NL/EN/FR: kopie aanpassen ("optioneel — vereist vóór eerste rit"), onboarding-step descriptions ontdoen van "exploitatievergunning".

## 2. EV vereist vóór rit-creatie/-start (gating)
Centrale guard zodat manager-dispatch én driver-app dezelfde regel gebruiken.

### Frontend
- Nieuwe hook `src/hooks/useCanStartRides.ts`: laadt `companies.exploitatievergunning_nummer` (cached via react-query), returnt `{ canStartRides, missingReason }`.
- `src/components/manager/dispatch/ManagerNewRideDialog.tsx` en `src/components/driver/NewRideDialog.tsx` (Quick Book): bij open of submit blokkeren als `!canStartRides`, met inline alert + CTA-knop "Voeg vergunningsnummer toe" → routet manager naar `/manager/company`, driver naar contact-manager melding.
- `src/hooks/useRideActions.ts` (START departure): pre-check; bij ontbreken nummer → toast `errors.missingExploitatie` en geen Chiron-call.
- Dashboards: status-badge "Account niet volledig geverifieerd" in `ManagerSidebar` / driver header zolang EV ontbreekt (component `MissingExploitatieBanner`).

### Backend
- Migratie: nieuwe SECURITY DEFINER functie `public.company_can_start_rides(p_company_id uuid) returns boolean` → true wanneer `exploitatievergunning_nummer` niet leeg is.
- `supabase/functions/chiron-proxy/index.ts`: vóór doorsturen naar Chiron `departure` (en sample/test endpoints) `select exploitatievergunning_nummer from companies` → return 422 `{ error: 'missing_exploitatie' }` indien leeg. `arrival` mag altijd door (anders kunnen lopende ritten niet afgesloten worden).
- `supabase/functions/public-booking/index.ts`: zelfde check voor ritten aangemaakt via tenant-booking → 422 met duidelijke melding.

### Driver/Manager UI errorhandling
- `useRideActions` mapt `missing_exploitatie` naar dezelfde melding/CTA.
- Geen silent failures: elke call gebruikt toast + persistent banner.

## 3. UX-detail
- `MissingExploitatieBanner` (nieuw, `src/components/shared/`) toont oranje warning + knop "Voeg vergunningsnummer toe". Geplaatst boven:
  - Manager: Dispatch- en Dashboard-pagina.
  - Driver: bovenaan `DriverApp` (na auth-check).
- i18n keys: `common.missingExploitatie.title`, `.description`, `.cta`, `errors.missingExploitatie`.

## 4. Bestaande gebruikers zonder nummer
- Geen migratie nodig: kolom blijft nullable. Bestaande accounts krijgen vanzelf de banner + 422 zodra ze willen starten.
- Optioneel: éénmalige reminder-email — buiten scope tenzij gevraagd.

## 5. Acceptatie-check
- Onboarding stap 1 ✓ groen met enkel naam+KBO ingevuld.
- Manager/driver kan geen rit aanmaken/starten zonder EV → 422 backend + UI-blok.
- Banner + CTA zichtbaar zolang EV ontbreekt.
- Bestaande ritten kunnen afgesloten worden (arrival niet geblokkeerd).

## Technische details
- Geen breaking change op kolomtype.
- React-query key `['company','can-start-rides', companyId]`, invalidaten na save in `CompanyTab`.
- Edge function check is goedkoop (1 select); cache niet nodig.

## Buiten scope
- E-mail reminder voor bestaande gebruikers zonder EV.
- Validatie van EV-nummer-formaat (alleen non-empty wordt afgedwongen).
