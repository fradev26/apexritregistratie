## Doel

Zolang de Billit/Peppol integratie nog niet volledig getest is, mag de onboarding nooit blokkeren of falen op Billit. De volledige flow (registratie → facturatiegegevens → abonnement → activatie → eerste factuur) verloopt uitsluitend via Stripe. Billit-code blijft staan, maar achter een feature flag die standaard **uit** is.

## Achtergrond

- `SubscriptionTab` heeft al twee paden: `requires_payment_method=true` → Stripe `create-trial-checkout`, anders manuele RPC. Het Stripe-pad werkt op zich.
- `stripe-webhook` roept op elke `invoice.finalized`/`invoice.paid` automatisch `send-invoice-to-billit` aan. Wanneer Billit-credentials ontbreken of de payload nog niet 100% conform is → fouten in logs en onnodige `billit_api_calls` rijen.
- UI-teksten in `SubscriptionTab` en `BillingPeppolSection` beloven al "Peppol-factuur via Billit" → onjuist zolang Billit niet live is.
- `BillingAddressTab` vraagt Peppol-ID + SEPA-mandaat — niet nodig voor pure Stripe-flow.

## Wijzigingen

### 1. Feature flag `BILLIT_DISPATCH_ENABLED`
- Toevoegen als runtime secret (default `false`).
- Gebruikt in:
  - `supabase/functions/stripe-webhook/index.ts` — `send-invoice-to-billit` alleen invoken wanneer flag `true`. Anders alleen loggen `billit_skipped_flag_off`.
  - `supabase/functions/send-manual-invoice-to-billit/index.ts` en `retry-billit-invoice` — vroege return met `{ skipped: "billit_disabled" }` (200) zodat admin-knoppen geen 500 geven.
  - `billit-webhook` mag aan blijven (passief ontvanger), maar mag bij flag-off ook 200 OK + log teruggeven.

### 2. Stripe wordt enige bron voor factuur naar klant
- Stripe Invoices zijn al actief. Zorg dat de bestaande e-mail (`send-invoice-email` of equivalent) klant de Stripe-PDF stuurt (`invoice.invoice_pdf`), zonder enige Peppol-vermelding.
- Verifieer dat `stripe_invoices` upsert blijft werken; geen Billit-velden meer ververst zolang flag off.

### 3. Onboarding-defaults forceren naar Stripe-flow
- Nieuw aangemaakte companies krijgen `requires_payment_method = true` (huidige default verifiëren in trigger/insert RPC; corrigeren indien afwijkend).
- `useOnboardingProgress` stap "billing" mag nog steeds `has_billing_address` checken — geen Peppol-ID/SEPA-mandaat-eis.

### 4. UI-teksten aanpassen (frontend-only)
- `src/components/manager/tabs/SubscriptionTab.tsx`:
  - `manager.subscription.stripeTrialNotice` en `stripeTrialExplain` — Peppol/Billit-vermelding vervangen door "Stripe stuurt automatisch elke maand een factuur per e-mail".
- `src/components/onboarding/BillingPeppolSection.tsx` (landing page): tekst rond Peppol-verzending tijdelijk neutraal maken ("Facturatie via Stripe, Peppol volgt").
- `BillingAddressTab`: Peppol-ID input behouden maar markeren als optioneel ("nodig zodra Peppol-verzending live gaat"). SEPA-mandaat sectie blijft optioneel.
- Vertalingen NL/EN/FR bijwerken.

### 5. Admin-zichtbaarheid
- In `StripeMonitoringTab` of `InvoicesTab` een kleine banner tonen wanneer flag uit staat: "Billit dispatch is uitgeschakeld — facturen worden alleen via Stripe verstuurd."
- Knop "Verzend naar Billit" verbergen of disablen wanneer flag uit.

### 6. Geen regressie op bestaande klanten
- Klanten met `requires_payment_method=false` (grandfathered/manueel) blijven werken via `activate_manual_subscription`. Geen functionele wijziging.
- Bestaande Billit-rijen in `billit_api_calls`/`manual_invoices` blijven leesbaar.

### 7. Verificatie
- Nieuwe testmanager doorlopen: registratie → billing address (zonder Peppol-ID) → plan kiezen → Stripe Checkout → succesredirect → `subscribed=true` in `SubscriptionTab`.
- `supabase functions logs stripe-webhook` na test-invoice: moet `billit_skipped_flag_off` tonen, geen `billit_dispatch_failed`.
- Flag aanzetten in dev → bestaande Billit-pad terug actief, zonder code-wijziging.

## Niet in scope

- Billit payload-fixes (lopen verder volgens vorige plan).
- Wijzigingen aan abonnementsprijzen, dispatch, driver-app.
- OAuth-migratie Billit.

## Acceptatiecriteria

1. Met `BILLIT_DISPATCH_ENABLED=false` (default) doorloopt een nieuwe klant de volledige onboarding tot actief abonnement zonder dat enige Billit-call wordt gedaan.
2. Stripe-factuur wordt na trial automatisch verzonden naar de klant per e-mail (PDF-link uit Stripe).
3. Geen Billit-gerelateerde foutmeldingen in `stripe-webhook` logs of toast-notificaties.
4. Admin-UI verbergt Billit-acties of toont duidelijk "uitgeschakeld".
5. Wanneer de vlag later op `true` gezet wordt (één secret-wijziging), keert de bestaande Billit-flow terug zonder code-deploy.
