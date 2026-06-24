
## Doel

De Chiron API-koppeling wordt een **verplichte gate** tussen onboarding en dashboard. Zolang de API niet correct werkt (zowel test- als productiecredentials actief), krijgt de manager het dashboard niet te zien. Het abonnement beheren (wijzigen/stopzetten) blijft wél toegankelijk vanaf het gate-scherm.

## Huidige situatie

- Onboarding heeft 5 stappen: Bedrijf → Abonnement → Domiciliëring → Vloot → **API (optioneel)**.
- `useOnboardingProgress.ts`: `isComplete` kijkt alleen naar stappen 1–4. Zodra die compleet zijn, wordt `onboarding_completed_at` gezet en toont `ManagerLayout` direct het volledige `ManagerDashboardLayout`. De API-stap is informatief.
- Gevolg: managers kunnen zonder werkende Chiron-koppeling het dashboard bereiken.

## Nieuwe flow

```text
[Onboarding wizard: Bedrijf → Abonnement → Domiciliëring → Vloot]
                              │
                              ▼  (alle 4 compleet → onboarding_completed_at gezet)
        ┌─────────────────────────────────────────────┐
        │  API-GATE SCHERM (nieuw)                    │
        │  - Volledige ApiTab (Chiron test+prod)      │
        │  - Read-only subscription card + "Beheer    │
        │    abonnement" knop → opent SubscriptionTab │
        │    in dialog/aparte view (stopzetten OK)    │
        │  - Logout knop                              │
        └─────────────────────────────────────────────┘
                              │
                              ▼  (has_chiron_test && has_chiron_production)
                       [Manager Dashboard]
```

## Wijzigingen

### 1. `src/components/manager/ManagerLayout.tsx`
- Nieuwe afgeleide state `isApiComplete = isTabComplete('api')`.
- Routing-logica vervangen:
  - `!onboardingCompletedAt` → onboarding wizard (huidige 4-stappen view, zonder API-tab).
  - `onboardingCompletedAt && !isApiComplete` → render nieuwe `<ApiGateScreen />`.
  - `onboardingCompletedAt && isApiComplete` → render `ManagerDashboardLayout`.
- API-tab uit de onboarding `TabsList` verwijderen (wordt apart afgehandeld door de gate). Wizard wordt dus 4 tabs.
- `navigateToNextTab` array wordt `['company','subscription','billing','fleet']`.

### 2. Nieuw: `src/components/manager/ApiGateScreen.tsx`
- Eigen pagina-layout (header met logo, language switcher, theme, logout) — geen sidebar van dashboard.
- Hero-blok: "Laatste stap: koppel uw Chiron-API om het dashboard te activeren" + uitleg waarom dit verplicht is (compliance).
- Body bevat:
  - `<ApiTab />` (volledig, ongewijzigd) met `onStepComplete={refreshProgress}`. Bij succes → `refreshProgress` → `isApiComplete` wordt true → component unmount, dashboard mount.
  - `<SubscriptionManageCard />`: compacte read-only weergave huidige plan + status, met knop "Abonnement beheren" die een `Dialog` opent met de bestaande `SubscriptionTab` (in beheer-modus, niet onboarding-modus → `showOnboardingCard={false}`). Hiermee kan men upgraden/downgraden/stopzetten.
- AdminPreviewBanner support meegenomen via `isAdminPreview` prop.
- Behoudt `OnboardingChat` zodat managers hulp kunnen vragen.

### 3. `src/hooks/useOnboardingProgress.ts`
- `isComplete` blijft op stappen 1–4 (= "onboarding wizard klaar"). De API-gate is een aparte fase, geen onboarding-stap meer in de wizard.
- `onboarding_completed_at` blijft gezet zodra stap 1–4 klaar zijn (bestaande gedrag), zodat we de wizard-fase kunnen onderscheiden van de gate-fase.
- Geen schemawijziging nodig.

### 4. `ManagerDashboardLayout.tsx`
- Geen lock nodig: layout wordt simpelweg niet meer gerenderd zolang API onvolledig is. Dit voorkomt complexe per-view checks.
- Wel: defensieve guard — als iemand direct via een diepe URL/state binnenkomt zonder API → terug naar gate. Implementeren in `ManagerLayout` (single source of truth).

### 5. i18n (NL/EN/FR)
Nieuwe keys onder `manager.apiGate`:
- `title`, `subtitle`, `description`, `whyRequired`, `manageSubscription`, `manageSubscriptionDialogTitle`, `subscriptionCard.title`, `subscriptionCard.activePlan`, `subscriptionCard.status`.

### 6. Edge cases
- **Internal accounts (`is_internal=true`)**: skip de API-gate (geen Chiron-vereiste in productie). Conditie: `isApiComplete || isInternal` → dashboard. Vereist `is_internal` ophalen in `ManagerLayout` (of toevoegen aan `get_onboarding_status` rpc — die heeft `is_internal` al).
- **Admin preview**: gate respecteren maar met banner; admin kan altijd via eigen dashboard navigeren.
- **Subscription wordt stopgezet vanuit de gate**: `SubscriptionTab` triggert `refreshProgress`; als subscription inactief wordt, `isComplete` (stap 2) wordt false → `ManagerLayout` rendert weer de wizard i.p.v. de gate. Verwacht en correct gedrag.

### 7. Geen wijzigingen
- Geen database/migration nodig.
- Geen edge function-wijzigingen.
- `ApiTab`, `SubscriptionTab`, `SepaMandateCard` ongewijzigd.

## Tests/validatie

- Handmatig in preview: testbedrijf met afgeronde onboarding zonder Chiron-prod → moet gate zien, geen sidebar/rides/dispatch bereiken.
- Vanaf gate: "Abonnement beheren" → upgrade en stopzetten werken.
- Na succesvolle Chiron test+prod activering → automatisch naar dashboard.
- Internal account → gate overgeslagen.

## Niet in scope
- Geen wijziging aan de Driver-app gate (die heeft al eigen access-blocking logica).
- Geen wijziging aan onboarding-emails of completion modal (blijven triggeren bij stap 1–4 compleet).
