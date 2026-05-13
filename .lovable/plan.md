
# Stripe Hard Reset & End-to-End Reconciliatie

Doel: Stripe wordt de enige bron van waarheid. Lokale DB wordt asynchroon bijgewerkt, maar UI vertrouwt nooit blind op de lokale staat wanneer er twijfel is.

## 1. Webhook hard reset (handmatige + scripted stap)

- Document in admin UI welke webhook URL geregistreerd moet worden:
  `https://sbehsnndszeamowstrya.functions.supabase.co/stripe-webhook`
- Nieuwe edge function `stripe-admin-tools` (admin-only) met acties:
  - `list_webhooks` — toont bestaande Stripe endpoints
  - `reset_webhook` — verwijdert alle bestaande endpoints, maakt exact 1 nieuw endpoint aan met enkel deze events:
    - `checkout.session.completed`
    - `customer.subscription.created`
    - `customer.subscription.updated`
    - `customer.subscription.deleted`
    - `invoice.paid`
    - `invoice.payment_failed`
  - Toont nieuwe `whsec_…` en vraagt admin om die in `STRIPE_WEBHOOK_SECRET` te zetten.
- UI: nieuwe "Webhook Setup" card in `StripeHealthTab` met knoppen + waarschuwing.

## 2. Environment consistency check

- Nieuwe edge function `stripe-env-check` (admin-only) controleert:
  - `STRIPE_SECRET_KEY` aanwezig + live/test mode (`sk_live_` vs `sk_test_`)
  - `STRIPE_WEBHOOK_SECRET` aanwezig + niet placeholder
  - Account info via `stripe.accounts.retrieve()` → land, business name
  - `SUPABASE_URL` matcht het verwachte project
  - Vergelijkt webhook endpoint URL in Stripe met effectieve functie-URL
- UI: status panel bovenin `StripeHealthTab` met groene/rode badges.

## 3. Webhook diagnostics uitbreiden

Migratie op `stripe_webhook_events`:
- Voeg kolommen toe: `signature_verified boolean`, `company_id_resolved uuid`, `db_update_ok boolean`, `error_stack text`, `event_created_at timestamptz`, `livemode boolean`.
- Index op `(type, received_at desc)` en `(status, received_at desc)`.

`stripe-webhook` schrijft per event:
- altijd eerst een rij (signature_verified, type, event_created_at, livemode), zelfs bij signatuurfout
- na verwerking: `company_id_resolved`, `db_update_ok`, `error_stack`, `processed_at`, `status`

UI: tabel in `StripeHealthTab` met filters (status, type, livemode) en detailpanel per event.

## 4. "Force Stripe Resync" — Stripe wint

`stripe-sync-subscriptions` uitbreiden met `mode: 'full'`:
- Itereer in plaats van enkel companies → itereer over **alle** actieve Stripe subscriptions via `stripe.subscriptions.list({ status: 'all', limit: 100 })` met paginatie.
- Voor elke subscription:
  - resolve company via `metadata.company_id` → `stripe_customer_id` → email fallback
  - upsert `stripe_subscription_id`, `subscription_status`, `billing_mrr`, lifecycle velden
  - vul ontbrekende `stripe_customer_id` aan
- Daarna een tweede pass: companies met `status='active'` zonder match in Stripe → markeer voor drift, niet automatisch suspenden tenzij admin bevestigt.
- UI: "Force resync (Stripe → DB)" knop met progress + samenvatting (gevonden, geüpdatet, conflicten).

## 5. Drift-detectie slimmer maken

Drift alleen rapporteren als ALLE drie waar zijn:
1. `companies.status = 'active'`
2. Stripe heeft géén actieve/trialing subscription voor de resolved customer (geverifieerd in laatste sync)
3. `last_stripe_sync_at` is recent én succesvol (`stripe_sync_runs.errors` bevat geen entry voor dit company_id)

Implementatie:
- Nieuwe RPC `get_stripe_drift()` (security definer, platform_admin only) die join doet tussen `companies`, `stripe_sync_runs` en de laatst bekende Stripe-snapshot per company (nieuwe tabel `company_stripe_snapshot`: company_id PK, last_seen_subscription_id, last_seen_status, snapshot_at).
- `stripe-sync-subscriptions` schrijft snapshot bij elke pass.
- `StripeHealthTab` gebruikt RPC i.p.v. lokale heuristiek.

## 6. Nightly fallback sync

Cron via `pg_cron` + `pg_net` (insert query, niet migratie) dagelijks 03:00:
```
select net.http_post(
  url := '…/functions/v1/stripe-sync-subscriptions',
  headers := jsonb_build_object('Authorization','Bearer <SERVICE_ROLE>','Content-Type','application/json'),
  body   := '{"mode":"full"}'
);
```
Resultaat in `stripe_sync_runs`, foutmail naar `ADMIN_NOTIFICATION_EMAIL` als errors > 0.

## 7. Hardening tegen race conditions

- Idempotency: `INSERT INTO stripe_webhook_events (event_id) ON CONFLICT DO NOTHING RETURNING id` — alleen bij returning verder verwerken (al deels aanwezig, expliciet maken + test).
- Per company een advisory lock tijdens update:
  `SELECT pg_advisory_xact_lock(hashtext('stripe:' || company_id))` binnen een transactionele RPC `apply_stripe_subscription(company_id, payload jsonb)`.
- `applySubscriptionToCompany` gebruikt deze RPC i.p.v. directe UPDATE → garandeert serializatie bij parallelle webhook + sync events.
- Retry queue: failed events (`status='error'`) worden door nightly cron + manuele "Retry failed" knop opnieuw afgespeeld vanuit opgeslagen payload.

## 8. Extra lifecycle transities

Webhook handlers expliciet maken voor:
- `trialing → active` (via `customer.subscription.updated`)
- `incomplete → active` (eerste succesvolle invoice)
- `cancel_at_period_end=true` → status blijft `active`, badge "Cancelt op {date}"
- Recreated subscription na failed payment: nieuwe `sub_…` ID overschrijft oude indien zelfde customer
- Stripe customer merges: bij `customer.updated` met nieuwe email → her-resolve company; bij `customer.deleted` → markeer drift

## 9. CompaniesTab: Stripe wint

- MRR/billing-velden in CompaniesTab tonen alleen waarden als:
  - `stripe_subscription_id` aanwezig
  - `subscription_status ∈ {active, trialing}`
  - `last_stripe_sync_at` < 25u oud
- Anders "—" + tooltip "Wacht op Stripe sync" of "Geen actief abonnement in Stripe".
- Drift badge (rood) gebruikt nieuwe RPC.
- Knop per rij: "Sync nu" → roept `stripe-sync-subscriptions` met `company_id`.

## 10. Tests

Unit + integratie:
- Webhook idempotency (dubbel event → 1 update)
- Signature failure → row met `signature_verified=false`, geen DB update
- `trialing → active` transitie
- `incomplete → active` (eerste invoice.paid)
- `cancel_at_period_end` flag
- `customer.subscription.deleted` clears billing
- Failed payment → status `past_due`, MRR blijft tot terminal
- Recreated subscription overschrijft oude ID
- Drift RPC: false positive scenario (sync nog niet gedraaid) → géén drift
- Force resync: orphan Stripe subscription wordt aan company gekoppeld via email

## Technische details (samenvatting bestanden)

```
nieuwe migrations:
  - stripe_webhook_events: extra kolommen + indexes
  - company_stripe_snapshot tabel
  - apply_stripe_subscription RPC + advisory lock
  - get_stripe_drift RPC

nieuwe edge functions:
  - stripe-admin-tools  (list/reset webhooks, account info)
  - stripe-env-check

aangepaste edge functions:
  - stripe-webhook       (diagnostics + RPC + extra transities)
  - stripe-sync-subscriptions (mode=full, paginatie, snapshot)

UI:
  - StripeHealthTab: env panel, webhook setup, events tabel, drift via RPC, force resync
  - CompaniesTab: gating op last_stripe_sync_at + per-row sync knop

cron:
  - nightly stripe-sync-subscriptions via pg_cron (insert, niet migratie)

tests:
  - src/lib/__tests__/stripeSync.test.ts uitbreiden
  - nieuwe tests voor drift RPC mock + webhook idempotency
```

## Wat de gebruiker moet doen na deploy

1. Open Admin → Stripe Health → "Reset webhook" klikken.
2. Het nieuwe `whsec_…` kopiëren en in `STRIPE_WEBHOOK_SECRET` plakken.
3. "Force resync" draaien om de 2 bestaande live subscriptions binnen te halen.
4. Verifieer dat CompaniesTab nu MRR + plan toont voor die 2 bedrijven.
