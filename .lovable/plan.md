
# Plan: Onboarding Flow Optimalisatie — VOLTOOID

## Geïmplementeerde verbeteringen

### ✅ Prioriteit 1: Registratie geünificeerd
- Exploitatievergunning nummer veld toegevoegd aan registratieformulier op `/manager`
- Edge function `create-manager-user` slaat het nu op bij bedrijfsaanmaak
- Stap 1 (Bedrijf) is hierdoor sneller compleet

### ✅ Prioriteit 2: Auto-toewijzing in Vloot-stap
- Na het toevoegen van een chauffeur met login: als er exact 1 voertuig en 1 chauffeur is, wordt automatisch een toewijzing aangemaakt
- Reduceert 4 acties naar 2 voor het simpelste scenario

### ✅ Prioriteit 3: Onboarding progress queries geoptimaliseerd
- Nieuwe RPC functie `get_onboarding_status(company_id)` combineert 5 queries in 1
- `useOnboardingProgress` gebruikt nu 1 RPC + 1 edge function (check-subscription) i.p.v. 5 queries + 1 edge function

### ✅ Prioriteit 4: Stripe return-flow verbeterd
- Detectie van `?payment=success` en `?payment=canceled` query parameters
- Success toast met duidelijke bevestiging
- Automatische redirect naar subscription tab
- URL wordt opgeschoond na verwerking
