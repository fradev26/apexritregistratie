## Audit-bevindingen (samenvatting)

Na end-to-end review van `stripe-webhook`, `create-checkout`, `customer-portal`, `check-subscription` en `CompaniesTab`:

### Root cause issue #1 — actieve Stripe-abonnementen verschijnen niet in admin
- De webhook zoekt het bedrijf via `companies.contact_email` met `.single()`. Als de manager de checkout deed met een ander **billing_email** dan `companies.contact_email` (zeer vaak het geval — billing-email is per-tenant configureerbaar), wordt het bedrijf nooit gevonden en blijft `stripe_subscription_id`, `billing_mrr` en `billing_activated_at` NULL.
- `checkout.session.completed` wordt **niet** afgehandeld, terwijl die event als enige `metadata.company_id` bevat (gezet door `create-checkout`). Dat is de meest betrouwbare mapping.
- `companies` heeft géén `stripe_customer_id` kolom — mapping zit alleen in `company_billing_details`. Webhook persistteert hem nergens, dus latere events kunnen ook nooit een fallback-lookup doen.
- `CompaniesTab` toont `—` zodra `stripe_subscription_id` NULL is (correct gedrag), maar de bron is dus stuk.

### Root cause issue #2 — klanten kunnen niet annuleren/beheren
- `customer-portal/index.ts` zoekt Stripe-customer enkel via **auth-email** van de ingelogde manager (`stripe.customers.list({ email: user.email })`). Wanneer Stripe-customer aangemaakt is met een ander billing-email (zoals `create-checkout` doet: `billingEmailNormalized` heeft prioriteit), faalt de lookup met `"No Stripe customer found for this user"`.
- Geen fallback naar `company_billing_details.stripe_customer_id` of een column op `companies`.

### Sync- en lifecycle-problemen
- Geen `checkout.session.completed`, geen `invoice.paid` (alleen `invoice.payment_succeeded`).
- `customer.subscription.deleted` zet `status='suspended'` maar **wist niet** `stripe_subscription_id`, `billing_mrr`, `billing_plan_name`, `billing_vehicle_count`, `billing_activated_at`. Resultaat: een geannuleerd abonnement blijft MRR tonen tot iemand handmatig opruimt.
- `past_due` zet alleen `status='suspended'`, schrijft niet `stripe_subscription_id` als die nog ontbrak.
- Geen idempotency: bij een Stripe-retry wordt `billing_activated_at` opnieuw gezet en de welkomstmail opnieuw verstuurd.
- `cancel_at_period_end` wordt niet uitgelezen of getoond in UI.
- `incomplete`, `incomplete_expired`, `unpaid`, `paused` worden niet expliciet gemapt.
- Veel `.single()` calls (memory zegt: altijd `.maybeSingle()` om 406-fouten te vermijden).
- Geen periodieke fallback-sync voor gemiste webhooks.
- Geen admin-diagnostiek (laatste webhook, fouten, drift Stripe vs lokaal).

---

## Plan

### 1. Schemawijzigingen (migration)
- `companies.stripe_customer_id text` (+ index) — single source of truth voor mapping.
- `companies.subscription_status text` — Stripe-status verbatim (`active`, `trialing`, `past_due`, `canceled`, `incomplete`, …).
- `companies.cancel_at_period_end boolean default false` + `companies.current_period_end timestamptz`.
- `companies.last_stripe_sync_at timestamptz`.
- Nieuwe tabel `stripe_webhook_events`:
  - `event_id text primary key` (Stripe `evt_…`), `type text`, `payload jsonb`, `received_at timestamptz default now()`, `processed_at timestamptz`, `status text` (`received`/`processed`/`error`/`skipped_duplicate`), `error text`, `company_id uuid null`.
  - RLS: alleen `platform_admin` kan SELECT; insert/update via service role.
- Nieuwe tabel `stripe_sync_runs` (audit voor periodieke sync): `id`, `started_at`, `finished_at`, `companies_checked int`, `companies_updated int`, `errors jsonb`, `triggered_by text`.

### 2. Refactor `stripe-webhook` (volledige rewrite kern)
- **Idempotency**: bij elke event eerst `INSERT … ON CONFLICT (event_id) DO NOTHING` in `stripe_webhook_events`. Als rij al `processed` is → return 200 zonder re-processing.
- **Handlers toegevoegd**:
  - `checkout.session.completed` → leest `metadata.company_id`, persisteert `stripe_customer_id` op `companies` + `company_billing_details`.
  - `customer.subscription.created/updated` → uniforme `applySubscriptionToCompany()`.
  - `customer.subscription.deleted` → wist alle billing-velden (`stripe_subscription_id`, `billing_mrr`, `billing_plan_name`, `billing_vehicle_count`, `billing_price_per_unit`, `billing_activated_at`, `cancel_at_period_end`, `current_period_end`), zet `subscription_status='canceled'`, `status='suspended'`.
  - `invoice.paid` (alias van `invoice.payment_succeeded`) → bevestigt `status='active'`, schrijft `current_period_end`.
  - `invoice.payment_failed` → `subscription_status='past_due'`, `status='suspended'`.
- **Company-resolutie volgorde** (eerste hit wint):
  1. `subscription.metadata.company_id` of `session.metadata.company_id`
  2. `companies.stripe_customer_id == event.customer`
  3. `company_billing_details.stripe_customer_id == event.customer`
  4. Stripe-customer ophalen → email lowercased → `companies.contact_email` (laatste redmiddel, `.maybeSingle()`)
- **Status-mapping** (centraal):
  - `active`, `trialing` → `companies.status='active'`
  - `past_due`, `unpaid` → `'suspended'`
  - `canceled`, `incomplete_expired` → `'suspended'` + clear billing
  - `incomplete`, `paused` → status onveranderd, maar `subscription_status` schrijven
- **MRR-veld blijft alleen gevuld** als `subscription_status ∈ {active, trialing}` én `stripe_subscription_id` aanwezig is. Dit dekt de bestaande `mrr.ts` gating.
- **Side-effects (welkomstmail, admin-mail)** alleen bij eerste activatie: gate via `companies.billing_activated_at IS NULL` vóór update; mail-send fouten loggen maar webhook blijft 200 (zoals nu).
- **Logging**: bij elk event `event_id`, `type`, `customer`, `subscription`, `resolved_company_id`, `outcome` opslaan in `stripe_webhook_events`. Errors zetten `status='error'` + `error` veld; toch 200 retourneren tenzij signature mislukt.
- `.single()` → `.maybeSingle()` overal.

### 3. Refactor `customer-portal`
- Lookup-volgorde: `companies.stripe_customer_id` (via user_roles → company_id) → `company_billing_details.stripe_customer_id` → Stripe-list op auth-email → Stripe-list op billing-email.
- Bij gevonden customer: synchroniseer `companies.stripe_customer_id` als die nog leeg was.
- Duidelijke 404 met code `NO_STRIPE_CUSTOMER` zodat UI nette boodschap toont en knop om opnieuw checkout te starten aanbiedt.
- Optioneel: parameter `return_to` om gebruikers terug te brengen op `/manager?tab=subscription`.

### 4. UI-aanpassingen
- `CompaniesTab`: toon extra kolom/badge met `subscription_status` en waarschuwingsicoon als `companies.status='active'` maar `subscription_status` ontbreekt of `last_stripe_sync_at` ouder dan 24u (drift-detectie).
- Subscription-pagina van de manager: knop "Abonnement beheren" toont nette foutboodschap bij `NO_STRIPE_CUSTOMER`. Toon `cancel_at_period_end` ("eindigt op …") als dat true is.

### 5. Periodieke fallback-sync (`stripe-sync-subscriptions` edge function)
- Nieuw, `verify_jwt = true`, ook callable via cron.
- Voor elk `companies` met `stripe_customer_id` (of fallback billing_email): `stripe.subscriptions.list({customer})`, neem hoogste-priority status, run `applySubscriptionToCompany` (gedeelde helper, geëxporteerd uit `_shared/stripe-sync.ts`).
- Schrijft run-resultaat in `stripe_sync_runs`; per company `last_stripe_sync_at`.
- Schedule via `pg_cron` (elke 6 uur) — apart insert (geen migration) zodat secrets/url niet in repo komen.

### 6. Admin-diagnostiek tab "Stripe Health"
- Nieuwe sub-tab in admin dashboard:
  - Totaal events afgelopen 24u/7d, % success, lijst van `error`-events met payload-preview.
  - Laatste sync-run + drift-tabel: bedrijven waarvoor lokale status ≠ Stripe (op basis van `stripe_webhook_events.status='error'` of `last_stripe_sync_at` > 24u).
  - Knop "Force sync now" → roept `stripe-sync-subscriptions` aan met `triggered_by='admin'`.
- Hooks: `useStripeWebhookEvents`, `useStripeSyncRuns` (paginated query).

### 7. Tests (Vitest, naast de bestaande `mrr.test.ts`)
Pure unit tests voor de gedeelde helpers in `supabase/functions/_shared/stripe-sync.ts` (gemockte Stripe + Supabase clients):
- `applySubscriptionToCompany` — active, trialing, past_due, canceled, incomplete.
- `resolveCompanyForEvent` — alle 4 lookup-paden + niet-gevonden.
- `webhook idempotency` — duplicate `event_id` overslaat side-effects.
- `cancel_at_period_end` — billing-velden blijven tot `subscription.deleted`.
- `failed payment` → status `suspended`.
- `missing webhook → sync` herstelt `stripe_subscription_id`/MRR.
- `customer-portal lookup`-helper — alle fallback-paden.
- `checkout.session.completed` persisteert `stripe_customer_id`.

### 8. Communicatie & rollout
- Eenmalig backfill-script (insert tool, geen migration) dat voor elk bedrijf met bestaande `company_billing_details.stripe_customer_id` deze ook in `companies.stripe_customer_id` zet en `stripe-sync-subscriptions` één keer draait. Idempotent.
- Geen `verify_jwt` of CORS-wijzigingen voor de webhook (`verify_jwt=false` blijft, signature blijft de check).

---

## Technische details

```text
Resolutie-volgorde (bedrijf zoeken op Stripe-event)
  metadata.company_id
        │ miss
        ▼
  companies.stripe_customer_id = event.customer
        │ miss
        ▼
  company_billing_details.stripe_customer_id = event.customer
        │ miss
        ▼
  stripe.customers.retrieve → email → companies.contact_email
        │ miss
        ▼
  log to stripe_webhook_events with status='error', return 200
```

Velden die `applySubscriptionToCompany` schrijft (één centrale plek):
- `stripe_subscription_id`, `subscription_status`, `cancel_at_period_end`, `current_period_end`
- `billing_plan_name`, `billing_vehicle_count`, `billing_price_per_unit`, `billing_mrr`, `billing_cycle`
- `billing_activated_at` (alleen als nog NULL en status active/trialing)
- `status` via mapping (zie boven)
- `last_stripe_sync_at = now()`

Bij `subscription.deleted` of status `canceled`/`incomplete_expired`: alle billing_*-velden + `stripe_subscription_id` worden expliciet op NULL gezet zodat MRR-aggregatie en CompaniesTab `—` tonen.

Welkomst-/admin-mail wordt verstuurd vóór processed-vlag flip, maar gegated op `was_first_activation` (afgeleid uit OLD vs NEW). Idempotency: tweede run ziet `processed_at IS NOT NULL` en stuurt niets meer.