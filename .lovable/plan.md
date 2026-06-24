# Stripe abonnement-registratie repareren

## Diagnose

Twee aparte oorzaken verklaren waarom een abonnement niet verschijnt na betaling:

### 1. Checkout faalt voor companies met stale `stripe_customer_id`
Edge log: `[CREATE-TRIAL-CHECKOUT] ERROR - No such customer: 'cus_UlQTmjwl13vSAB'` (Test Billit). De company-rij bevat een customer-ID uit een eerdere/andere Stripe-account. `create-trial-checkout` geeft die ID rechtstreeks door aan `stripe.checkout.sessions.create({ customer })` zonder bestaanscheck → Stripe weigert → er wordt nooit een checkout-sessie gemaakt, dus ook nooit een betaling, abonnement of webhook.

### 2. Race-conditie na succesvolle betaling
`success_url` stuurt naar `/manager?payment=success&session_id=…`. `ManagerLayout` toont een toast, opent de subscription-tab en roept `refreshProgress()` — maar refetcht `useSubscription` niet en pollt niet. Stripe-redirect komt vaak vóór de webhook (`checkout.session.completed` + `customer.subscription.created`) verwerkt is. `useSubscription` leest `companies.lifecycle_state` één keer; staat dan nog `onboarding_free`. Webhook-tabel bevestigt: laatste `customer.subscription.created` was om 13:54, daarna alleen invoice-events — bevestigt dat sommige checkouts nooit doorgaan.

Webhook-pijplijn zelf werkt correct (events worden ontvangen, geverifieerd, `apply_stripe_subscription` RPC wordt aangeroepen). Alle Stripe-secrets zijn aanwezig.

## Wijzigingen

### A. `supabase/functions/create-trial-checkout/index.ts`
- Vóór hergebruik van `company.stripe_customer_id`: `stripe.customers.retrieve(customerId)` in try/catch.
  - Bij `StripeInvalidRequestError` met code `resource_missing`: behandel als geen customer (val terug op email-lookup of `customers.create`) en wis de stale ID op `companies` na succes.
  - Bij customers gemarkeerd als `deleted: true`: idem.
- Idem voor `stripe_subscription_id` voordat we 409 `subscription_already_active` teruggeven: alleen blokken als de subscription écht in Stripe bestaat én een actieve status heeft; anders doorgaan en de stale rij overschrijven.

### B. Post-payment verificatie + polling
Twee complementaire vangnetten zodat de UI direct klopt, ongeacht webhook-latentie:

1. **Nieuwe edge function `verify-checkout-session`** (`verify_jwt = true`):
   - Input: `{ session_id }`.
   - Auth-check: caller moet manager zijn van de company in `session.metadata.company_id`.
   - Haalt `stripe.checkout.sessions.retrieve(id, { expand: ['subscription', 'customer'] })`.
   - Als `payment_status === 'paid'` of `status === 'complete'` en `subscription` aanwezig: roept dezelfde `syncSubscription`-logica aan (extraheer naar `_shared/stripeSync.ts` zodat webhook + verify hetzelfde pad delen) en geeft `{ synced: true, lifecycle_state }` terug.
   - Idempotent: webhook mag later hetzelfde event nog verwerken zonder conflict.

2. **`src/components/manager/ManagerLayout.tsx`** post-payment handler:
   - Bij `payment === 'success'` met `session_id`: `await supabase.functions.invoke('verify-checkout-session', { body: { session_id } })`.
   - Daarna `checkSubscription()` uit `useSubscription` aanroepen (hook exporteert dit al). Indien `lifecycleState !== 'active_paid_subscription'`: poll elke 3s, max 10 pogingen, tot true → toast pas dan tonen, of een "wordt geactiveerd"-loader.
   - Bij timeout: vriendelijke melding "Activatie kan enkele seconden duren — ververs de pagina."

### C. Kleine cleanup
- `useSubscription`: maak `checkSubscription` deel van het return-contract dat `ManagerLayout` gebruikt (al aanwezig; alleen aanroepen).
- Eenmalige opruim-query (geen migratie nodig): admin kan via bestaande tools de stale customer-id op Test Billit wissen; de nieuwe code doet dit automatisch bij de volgende checkout-poging.

## Technische details

- Geen schema-wijziging nodig; `companies.stripe_customer_id` mag nullable blijven.
- Webhook-config blijft ongewijzigd; `verify-checkout-session` is enkel een vangnet voor de redirect-race en herstelt zichzelf als de webhook later alsnog komt (idempotent via `apply_stripe_subscription` + `stripe_webhook_events`-dedup).
- `_shared/stripeSync.ts` bevat de gedeelde mapper (Subscription → patch + RPC-call) die nu inline in `stripe-webhook/index.ts` staat (`syncSubscription`). Webhook importeert hieruit; gedrag identiek.
- Geen wijziging aan Billit-modus: `verify-checkout-session` checkt eerst `isBillitActive()` en geeft 503 als Stripe uit staat (consistent met `create-trial-checkout`).

## Acceptatie

- Test Billit kan opnieuw een checkout starten ondanks stale `stripe_customer_id`.
- Na succesvolle betaling toont `/manager` → Abonnement binnen ~10s `active_paid_subscription` zonder handmatige refresh, ook als de webhook trager is.
- Bestaande webhook-gedreven sync blijft werken voor alle andere events (invoice.paid, subscription.updated, …).
