## Doel
Bevestigen / fixen dat na klik op "Onboarding afronden" in Vloot direct de API-pagina (ApiGateScreen) opent, en dat zodra de API-koppeling actief is (test + productie credentials) automatisch het managerdashboard wordt geopend zonder dat de gebruiker hoeft te refreshen.

## Huidige situatie
- "Onboarding afronden" knop in `FleetTab` roept `onNextStep` → `handleFinishOnboarding` in `ManagerLayout` → zet `onboardingCompletedAt`.
- Routing in `ManagerLayout` rendert dan `ApiGateScreen` zolang `apiComplete === false` en bedrijf niet intern is, anders `ManagerDashboardLayout`.
- `ApiGateScreen` rendert `ApiTab` met `onStepComplete={() => refreshProgress()}`. Wanneer productie-credential actief is, roept `ApiTab` `onStepComplete?.()` aan, wat `useOnboardingProgress` opnieuw laat lopen en `apiComplete` op `true` zet → parent rerendert → dashboard verschijnt.

## Geplande wijzigingen
1. **`ManagerLayout.tsx`** — Voeg een `useEffect` toe die wanneer de wizard nog actief is (`!onboardingCompletedAt`) en `isComplete` (alle 4 stappen voltooid) waar wordt EN de gebruiker zit op de Vloot-tab, géén auto-redirect doet (gedrag blijft). Maar voeg wél een effect toe dat wanneer `apiComplete` van false naar true gaat terwijl `onboardingCompletedAt` set is, expliciet een kleine succes-toast toont ("API verbonden — dashboard wordt geopend"). De rerender naar `ManagerDashboardLayout` gebeurt al via routing-conditie; we hoeven geen extra state te zetten.
2. **`ApiGateScreen.tsx`** — Voeg subtiele inline "Klaar — open dashboard" CTA toe die zichtbaar wordt wanneer beide credentials actief zijn (fallback voor het geval refreshProgress nog niet automatisch is doorgekomen). Knop roept `refreshProgress` aan, waarna routing automatisch dashboard rendert.
3. **`ApiTab.tsx`** — Verifieer dat `onStepComplete` wordt aangeroepen op het moment dat de productie-credential actief wordt (en niet enkel bij testfase). Zo nodig extra `onStepComplete?.()` na succesvolle productie-credential save.
4. **i18n** — Voeg nieuwe keys toe in `nl/en/fr`:
   - `manager.apiGate.apiConnectedToast`: "API verbonden — dashboard wordt geopend"
   - `manager.apiGate.openDashboard`: "Open dashboard"

## Acceptatie
- Klik op "Onboarding afronden" in Vloot → `ApiGateScreen` opent direct.
- Zodra zowel test- als productie-Chiron credentials actief zijn → toast + automatische transitie naar `ManagerDashboardLayout` zonder refresh.
- Fallback knop "Open dashboard" beschikbaar als safety net.