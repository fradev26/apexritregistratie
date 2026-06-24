## Doel

1. Voeg een duidelijke "Onboarding afronden" knop toe in de Vloot-tab die de gebruiker naar de API-tussenstap brengt.
2. Verberg "API koppelen" als 5de stap in de onboardingsvoortgang (stepper + voortgangskaart). De API-tab blijft bereikbaar via de sidebar.

## Wijzigingen

### `src/hooks/useOnboardingProgress.ts`
- Verwijder stap 5 (`api`) uit `ONBOARDING_STEPS`. Onboarding bestaat nu uit 4 stappen: Bedrijf, Facturatie, Abonnement, Vloot.
- `isComplete` baseren op alle 4 stappen (i.p.v. eerste 4 van 5).
- API-status (`has_chiron_test` / `has_chiron_production`) blijft beschikbaar voor andere componenten, maar telt niet meer mee als onboarding-stap.

### `src/components/manager/OnboardingProgress.tsx`
- `requiredSteps` blijft op de eerste 3 (Bedrijf, Facturatie, Abonnement) – Vloot is stap 4 en sluit onboarding af.
- Verwijder de "+ API verbonden" subtekst en de "optional/dashed" behandeling van stap 4 (was de oude API-stap).
- Stepper toont nu 4 bolletjes i.p.v. 5.

### `src/components/manager/tabs/FleetTab.tsx`
- Wanneer `allComplete` (voertuig + chauffeur + assignment): toon prominente "Onboarding afronden" CTA-knop in de OnboardingStepCard / onderaan, die `onNextStep` aanroept om naar de API-tab te navigeren.
- Knoplabel: nieuwe i18n-key `manager.fleet.finishOnboarding` ("Onboarding afronden" / "Finish onboarding" / "Terminer l'intégration"), vervangt huidige `goToApi` knop op deze plek.
- Auto-redirect timer naar API-tab verwijderen — alleen op klik van de nieuwe knop navigeren.

### `src/components/manager/ManagerLayout.tsx` (indien nodig)
- Controleer dat de Vloot-stap nu als laatste onboarding-stap wordt behandeld en dat `onboarding_completed_at` correct getriggerd wordt zodra Vloot compleet is (gebeurt al in de hook).

### i18n (`nl.json`, `en.json`, `fr.json`)
- Voeg `manager.fleet.finishOnboarding` toe.
- Verwijder/behoud `manager.onboardingProgress.steps.api.*` (laten staan is OK; alleen niet meer gebruikt in stepper).
- Verwijder `manager.onboardingProgress.apiConnected` referentie in component (key mag blijven).

## Acceptatie
- Onboarding stepper toont 4 stappen, geen "API koppelen".
- Vloot-tab toont na voltooiing een knop "Onboarding afronden" die naar de API-tab navigeert.
- API-tab blijft toegankelijk via sidebar.
- Na voltooiing Vloot wordt `onboarding_completed_at` gezet en verdwijnt de onboarding-kaart.