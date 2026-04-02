

## Plan: Optimaliseer InstallAppBanner UI

### Wat verandert

**`src/components/InstallAppBanner.tsx`** — enige bestand dat wijzigt:

1. **Verwijder het Share/pijl-icoon** uit de iOS stappen (de `<Share />` icon naast stap 1)
2. **Verbeter visuele opvallendheid** van de default variant:
   - Gebruik een prominentere achtergrondkleur (`bg-primary/10` i.p.v. `bg-primary/5`)
   - Maak de titel groter en duidelijker
   - Voeg een duidelijke nummering toe aan de stappen (1. en 2.) zonder losse iconen
3. **Verbeter inline variant** consistent:
   - Verwijder ook daar het Share/MoreVertical icoon
   - Zelfde nummering-stijl

### Samenvatting wijzigingen
- Verwijder `Share` en `MoreVertical` imports (niet meer nodig in stappen)
- Stappen worden puur tekst met nummering, geen losse iconen meer
- Sterkere visuele styling voor betere zichtbaarheid
- Alle 3 locaties (login, dashboard, onboarding) worden automatisch consistent omdat ze hetzelfde component gebruiken

