
## Doel
Eén consistent verhaal in alle copy: **"Start nu een 7-daagse gratis trial via Stripe"** (betaalmethode wordt aan het begin van de trial geregistreerd, eerste afschrijving op dag 8). De huidige tegenstrijdige "Gratis tot je live gaat — geen tijdslimiet — geen creditcard" boodschap verdwijnt.

## Bevindingen
- Publieke pagina's (TaxiSoftware, Rittenregistratie, ChironTaxiSoftware, FleetManagement, Voertuigbeheer, Taxibedrijven, ChironKoppeling, ChironControle, ChironRitregistratie, ChironReadyTaxi, ChironApiUitleg, ChironBoetes, ArticleCTA) zeggen al "7 dagen gratis" — ✓ correct, tekst "Geen betaalgegevens" wordt aangepast.
- Stripe e-mails (`trial-started`, `trial-ending-soon`, `send-manager-welcome-email`, `send-manager-credentials-email`) zeggen al "7-daagse proefperiode" — ✓ correct.
- Edge functions `create-trial-checkout` en `stripe-test-scenario` hebben `trial_period_days: 7` — ✓ correct, geen wijziging.
- **Tegenstrijdig** en aan te passen: i18n-blokken `manager.onboarding.trial*`, `manager.subscription.trial*`, `chironConnect.cta.trial`, `freeTrial.*`, en de `OnboardingActivationBanner`.

## Wijzigingen

### 1. i18n locales — NL / EN / FR
**`freeTrial`-blok (regel 62-65):**
- badge: "7 dagen gratis proberen" / "7-day free trial" / "Essai gratuit de 7 jours"
- title: ongewijzigd
- subtitle: "Start direct met een 7-daagse gratis trial via Stripe. Voeg uw betaalmethode toe — de eerste afschrijving gebeurt pas op dag 8. Stop wanneer u wilt." (+ EN/FR)

**`manager.onboarding.trial*` (regel 1730-1734):**
- trialActive: "7-daagse gratis trial actief"
- trialBadge: "Trial"
- trialEnds: "Eerste afschrijving op dag 8"
- trialEndsOn: "Uw 7-daagse proefperiode loopt tot {{date}}. Daarna wordt automatisch afgeschreven via Stripe."

**`manager.subscription.trial*` (regel 1792-1796):**
- trialActive: "7-daagse gratis trial"
- trialInfo: "U gebruikt APEX Tracker volledig gratis tijdens de 7-daagse proefperiode. Op dag 8 start uw abonnement automatisch via de geregistreerde Stripe-betaalmethode."
- trialEnds: "Trial eindigt op {{date}}"
- trialDaysRemaining: "{{count}} dag(en) over in uw trial"
- trialAutoConvert: "Op dag 8 wordt automatisch afgeschreven via Stripe. Opzeggen kan op elk moment."

**`chironConnect.cta.trial` (regel 2236/2326):**
- "7 dagen gratis proberen via Stripe • Opzegbaar op elk moment"

### 2. Publieke landingspagina's
Vervang in elke landingspagina + ArticleCTA + send-manager-welcome-email de zin **"Geen betaalgegevens"** / **"Geen betaalgegevens nodig"** door **"Opzegbaar op elk moment"** of **"Eerste afschrijving op dag 8"** (waar het past). Bestanden:
- `src/pages/FleetManagementPage.tsx` (regel 496)
- `src/pages/VoertuigbeheerPage.tsx` (regel 379)
- `src/pages/TaxiSoftwarePage.tsx` (regel 62, 83, 471)
- `src/pages/TaxibedrijvenPage.tsx` (regel 233)
- `src/pages/ChironTaxiSoftwarePage.tsx` (regel 71, 80, 463, 518)
- `src/pages/ChironReadyTaxiPage.tsx` (regel 376)
- `src/pages/ChironRitregistratiePage.tsx` (regel 428)
- `src/pages/RittenregistratiePage.tsx` (regel 73, 82, 437)
- `src/components/blog/ArticleCTA.tsx` (regel 35)
- `supabase/functions/send-manager-welcome-email/index.ts` (regel 102-103: "geen creditcard nodig" → "betaalmethode bij registratie")

### 3. OnboardingActivationBanner
`src/components/manager/dashboard/OnboardingActivationBanner.tsx`: header-comment en evt. teksten uitlijnen op het nieuwe verhaal. De banner blijft tonen waar de klant staat in de funnel, maar verwijst niet meer naar "gratis tot je live gaat". Code-logica blijft ongewijzigd.

### 4. Niet wijzigen
- Geen DB-migraties, geen edge-function-logica, geen Stripe-config.
- `trial_period_days: 7` is al correct.
- Test-/admin-strings ("Actieve proefperiodes" enz.) blijven zoals ze zijn.

## Acceptatie
- Grep op "Geen betaalgegevens", "zonder tijdslimiet", "Gratis tot", "no time limit", "Free until you go live", "Aucune carte" geeft 0 hits in `src/` en publieke teksten.
- Grep op "7 dag" / "7-day" / "7 jours" blijft consistent met "trial" of "proefperiode".
- Manager dashboard toont "7-daagse gratis trial — {n} dagen over" tijdens trialing.
