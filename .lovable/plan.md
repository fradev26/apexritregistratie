## Diagnose

Bevestigd in Stripe + database:

- **Stripe kant:** klant `cus_UoN6PhmlnNdWFt` (RIF INVEST) heeft **twee** subscriptions op prijs `price_1Sv2W7…` (€69,95/mnd, Starter). De meest recente `sub_1TonkVJTaFwog6N10pMDc7tL` staat op `trialing` en is de "actieve" — trial tot 6 juli, betaalmethode aanwezig, `invoice.paid` op 16:46 UTC.
- **Onze database:** `companies` rij heeft `stripe_customer_id` (dus checkout is gestart), maar `stripe_subscription_id = NULL`, `subscription_status = NULL`, `lifecycle_state = 'onboarding_free'`, geen rij in `subscriptions`.
- **Webhook-log:** voor deze customer zijn **enkel `invoice.*` events** binnengekomen (created / finalized / paid / upcoming). Er is **geen** `checkout.session.completed` en **geen** `customer.subscription.created/updated` event ontvangen. Alle rijen in `stripe_webhook_events` hebben `customer_id`/`subscription_id`/`company_id_resolved = NULL` — de logger vult die velden niet, dus we konden ook niet zien dat het over RIF ging.

Waarom stap 3 niet afvinkt: `useOnboardingProgress` en `apply_stripe_subscription` gaan pas over "actief" wanneer `syncSubscription` heeft gedraaid (zet `lifecycle_state`, `stripe_subscription_id`, upsert `subscriptions`). Die functie draait alleen via `customer.subscription.*` webhooks of via `verify-checkout-session` op de success-redirect. Beide zijn hier niet gebeurd — waarschijnlijk (a) de Stripe endpoint mist die event types en (b) de klant heeft de tab gesloten vóór de redirect terug op `/manager?payment=success` afrondde, dus `verify-checkout-session` is nooit aangeroepen.

De onderliggende zwakte: als Stripe alleen `invoice.*` webhooks stuurt, wordt de company nooit gesynct — de `upsertInvoice`-tak raakt `subscriptions`/lifecycle niet aan.

## Plan

### 1. Onmiddellijke herstel — RIF INVEST activeren

Backfill in één migratie:

- Retrieve `sub_1TonkVJTaFwog6N10pMDc7tL` niet vanuit SQL — te complex. In plaats daarvan een korte edge-functie-aanroep of admin-endpoint (`admin-resync-stripe-subscription`) die per company:
  1. `stripe.subscriptions.list({ customer, status: 'all' })` haalt,
  2. de meest recente `active|trialing|past_due` selecteert,
  3. `syncSubscription()` uit `_shared/stripeSync.ts` aanroept,
  4. (optioneel) oudere overlappende subs cancelt met een waarschuwing.

  Ik gebruik dat direct tegen RIF (`company_id 1f810059-…`) om `lifecycle_state → active_paid_subscription` te zetten en step 3 groen te maken.

### 2. Structurele fix — invoice-only fallback in `stripe-webhook`

In `supabase/functions/stripe-webhook/index.ts`, uitbreiden bij `invoice.finalized / paid / payment_succeeded`:

```
resolve companyId zoals nu
if invoice.subscription is set:
  fetch companies row
  if row.stripe_subscription_id != invoice.subscription
     of row.lifecycle_state ∈ {'onboarding_free','onboarding_in_progress'}
     of subscription_status is null:
        const sub = await stripe.subscriptions.retrieve(invoice.subscription)
        await syncSubscription(sub)   // via _shared/stripeSync.ts
```

Zo activeert een company altijd, ook als Stripe alleen invoice-events stuurt of als de gebruiker de success-redirect mist. Idempotent: `apply_stripe_subscription` is upsert-based.

### 3. Betere observability op `stripe_webhook_events`

Nu al kolommen `customer_id`, `subscription_id`, `company_id_resolved`, `db_update_ok` bestaan maar leeg blijven. In de webhook: vóór het insertlog deze velden vullen zodra we ze afgeleid hebben (uit event.data.object + resolve-resultaat). Dat maakt toekomstige debugsessies triviaal ("welke company hoort bij `evt_…`?").

### 4. Sanity check op Stripe-endpoint configuratie

Aparte actie richting gebruiker (geen code): in het Stripe Dashboard de webhook endpoint verifiëren en aanvinken dat hij op zijn minst de volgende events verstuurt:

- `checkout.session.completed`
- `customer.subscription.created` / `.updated` / `.deleted` / `.trial_will_end` / `.resumed`
- `invoice.created` / `.finalized` / `.paid` / `.payment_failed` / `.payment_succeeded` / `.updated` / `.upcoming`

De invoice-only fallback uit stap 2 dekt gaten af, maar de subscription-events zijn nodig voor trial-warnings en cancellaties.

### 5. Duplicate-subscription waarschuwing (optioneel, kort)

RIF heeft twee actieve `subscription_items` op dezelfde prijs — waarschijnlijk klikte de klant twee keer op "Start proefperiode". Ik cancel `sub_1Toni3JTaFwog6N1ET5B3Rnr` (de oudste) via de admin-resync flow zodat er straks geen dubbele facturatie loopt na afloop van de trial. Alleen doen als je akkoord bent.

## Technisch overzicht

- Wijzigingen: `supabase/functions/stripe-webhook/index.ts` (fallback + betere logging), nieuwe `supabase/functions/admin-resync-stripe-subscription/index.ts` (of hergebruik `verify-checkout-session` met een `company_id` parameter). Geen schemawijziging nodig — `apply_stripe_subscription` en `_shared/stripeSync.ts` bestaan al.
- Verificatie na deploy: bevestigen dat RIF's `companies`-rij `lifecycle_state='active_paid_subscription'`, `stripe_subscription_id='sub_1TonkV…'`, en dat step 3 een vinkje toont; controleren dat een oude company die alleen invoice-events kreeg nu ook zou syncen (dry-run tegen een tweede geval).
