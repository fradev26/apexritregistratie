

## Plan: Onboarding-stappen altijd zichtbaar + herinneringsmeldingen

### Probleem
1. De onboarding-voortgangsbalk kan worden **weggedrukt** (X-knop / `dismissTour`), waardoor onvoltooide stappen onzichtbaar worden.
2. Na voltooiing van stappen 1-3 schakelt het systeem direct naar het dashboard — stap 4 (API) verdwijnt volledig uit beeld.
3. Er zijn geen herinneringsmeldingen bij het inloggen als stappen nog open staan.

### Wijzigingen

**1. Verwijder de dismiss-mogelijkheid van de onboarding-voortgang**

- `OnboardingProgress.tsx`: Verwijder de X-knop (close button) volledig. De voortgangsbalk blijft altijd zichtbaar zolang niet alle stappen voltooid zijn.
- `ManagerLayout.tsx`: Verwijder de `!tourDismissed` conditie uit de render-check van `<OnboardingProgress>`. De bar toont altijd bij onvoltooide onboarding.

**2. Toon een onboarding-statusbanner in het dashboard (na stappen 1-3)**

Wanneer de manager het dashboard bereikt (onboarding_completed_at is gezet) maar stap 4 (API) nog niet voltooid is:
- `ManagerDashboardLayout.tsx`: Voeg een persistente waarschuwingsbanner toe bovenaan het dashboard die aangeeft dat de API-koppeling nog niet volledig is (test + productie). Met een knop om naar de instellingen te navigeren.
- Haal `has_chiron_test` en `has_chiron_production` op via de bestaande `get_onboarding_status` RPC.

**3. Toast-herinneringen bij inloggen**

- `ManagerLayout.tsx`: Bij het laden van de onboarding-status, als er onvoltooide stappen zijn, toon een `toast.warning` met een samenvatting van wat nog ontbreekt (bijv. "API-koppeling nog niet volledig ingesteld").
- Dit werkt zowel in de onboarding-view als in het dashboard.

**4. Vertalingen toevoegen (NL/EN/FR)**

Nieuwe i18n-keys voor:
- De dashboard API-waarschuwingsbanner tekst
- De toast-herinneringsberichten per ontbrekende stap

### Wat NIET wijzigt
- De `dismissTour` functie blijft bestaan in de database maar wordt niet meer aangeroepen vanuit de UI.
- De onboarding completion-logica (stappen 1-3 = voltooid) blijft ongewijzigd.
- De `OnboardingCompletionModal` blijft bestaan.

