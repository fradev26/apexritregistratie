## Doel
De volledige UI (publieke landing + manager-onboarding/dashboard) moet zich aanpassen aan de actieve `billing_provider`-instelling. In Stripe-modus geen verwijzingen naar SEPA of Billit; in Billit-modus geen verwijzingen naar Stripe.

## Aanpak
Centraal: `useBillingProvider` (al gemaakt) leest `site_settings.billing_provider` (publiek leesbaar). Componenten lezen `provider` en kiezen tussen twee i18n-keysets of verbergen secties.

## Wijzigingen

### 1. i18n — nieuwe Billit-varianten naast bestaande Stripe-keys
- `nl/en/fr.json`:
  - `manager.subscription.stripeTrialExplain` → behoud + nieuwe `billitTrialExplain` ("Na de trial ontvangt u een Billit-factuur via Peppol.")
  - `stripeTrialNotice` → `billitTrialNotice`
  - `acceptTermsStripe` → `acceptTermsBillit`
  - `redirectingStripe` → `redirectingBillit` (irrelevant, button blijft disabled in Billit-mode — gewoon "Contacteer support")
  - `manager.invoices.title/subtitle` provider-neutraal ("Facturen") + variant tekst.
  - `trustBadges.peppol` / `peppolDesc` → twee varianten: `peppolStripe` / `peppolBillit`.
  - `whyApex.comparison.peppolStripe` / `peppolBillit`.
  - `billingPeppol.features.stripeInvoices` → split in `stripeInvoices` / `billitInvoices`.

### 2. Publieke landing page (alle public-readable)
- **`HeroSection`**, **`TrustBadgesBar`**, **`WhyApexSection`**, **`BillingPeppolSection`** lezen `useBillingProvider()` en gebruiken de juiste i18n-key.
- Tekst in Stripe-modus: "Peppol via Stripe", "Conform e-invoicing 2026 via Stripe".
- Tekst in Billit-modus: "Peppol via Billit", "SEPA-incasso ondersteund".

### 3. Manager onboarding/dashboard
- **`SubscriptionTab`**: gebruikt al `useBillingProvider`. Vervang `stripeTrialExplain` etc. door provider-conditionele key. In Billit-modus toon de "contacteer support" alert (al gedaan) en verberg trial-mention.
- **`TrialBanner`** & **`PaymentOverdueBanner`**: provider-aware tekst. PaymentOverdueBanner's "Stripe Customer Portal"-CTA verbergen/vervangen door "Contacteer support" in Billit-modus.
- **`StripeInvoicesList`**: hernoemen tot "Facturen". Titel/ondertitel via i18n provider-aware. Tabel zelf blijft `stripe_invoices` (single source of truth voor abonnementsfacturen).
- **`BillingAddressTab` + `BillingDetailsDialog`**: Peppol-velden (`peppol_scheme_id`, `peppol_endpoint_id`, `peppol_id`) als verplicht markeren in Billit-modus, optioneel in Stripe-modus. Helper-tekst aanpassen.
- **`SepaMandateCard`** en **`SepaMandateBanner`**: volledig verbergen wanneer `provider === 'stripe'`. Gebruikspunten: `SettingsTab` en `ManagerDashboardLayout`.
- **`OnboardingActivationBanner`**: SEPA/Stripe-verwijzingen filteren op provider.

### 4. Geen wijzigingen aan
- Edge-functions (al provider-aware).
- Database schema.
- `BillingProviderTab` admin toggle.
- Bestaande abonnementen / `stripe_invoices` tabel.

## Acceptatiecriteria
- In Stripe-modus: nergens nog het woord "SEPA", "Billit" of "mandaat" zichtbaar in landing of manager-UI.
- In Billit-modus: nergens nog "Stripe", "Stripe Checkout" of "kaartbetaling" zichtbaar; in plaats daarvan "Billit", "Peppol", "SEPA-mandaat".
- Toggle wisselt zonder reload de teksten (na hooks-refetch / page refresh).
- Geen regressie op bestaande Stripe-klanten — knoppen die naar Stripe Portal verwijzen blijven werken in Stripe-modus.

## Niet in scope
- Nieuwe Billit-onboarding-flow (knoppen verwijzen naar "Contacteer support").
- Migratie van bestaande klanten tussen providers.
