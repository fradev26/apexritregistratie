# Stripe verwijderen → Manueel facturatieproces

## 1. Doelbeeld

- Geen enkele Stripe-call, webhook of UI meer in de codebase.
- Klant kiest een abonnement, gaat akkoord met voorwaarden en is direct actief — geen betaalflow.
- Alle bestaande facturatiegegevens (bedrijfsnaam, BTW, adres, contact, e-mail, Peppol) blijven behouden in `company_billing_details` en worden hergebruikt.
- Admin krijgt een nieuwe module **“Te versturen facturen”** voor manuele opvolging.

## 2. Stripe verwijderen (refactor)

**Edge functions verwijderen:**
`stripe-webhook`, `stripe-admin-tools`, `stripe-env-check`, `stripe-sync-subscriptions`, `check-subscription`, `create-checkout`, `customer-portal`, `verify-pricing-sync` (Stripe-deel), `get-subscription-stats` (Stripe-deel).

**Frontend verwijderen/aanpassen:**
- `src/lib/stripeSync.ts` + tests, `src/lib/mrr.ts` (refactor zonder `stripe_subscription_id`-gating), `src/hooks/useSubscription.ts` (vervangen door simpele `useSubscriptionStatus` op basis van DB).
- `src/components/admin/tabs/StripeHealthTab.tsx` → verwijderen + uit `AdminLayout` halen.
- `src/components/manager/tabs/SubscriptionTab.tsx` → herwerken: toont gekozen plan + facturatiestatus, geen Stripe-portal.
- `src/components/manager/PricingPlanSelector.tsx` → "Kies plan" knop roept nieuwe RPC `activate_manual_subscription` aan i.p.v. `create-checkout`.
- `MonitoringTab`, `CompaniesTab`, `GrantSubscriptionDialog`, `AdminFullOnboardingDialog`, `BillingPeppolSection`, `OnboardingPage`: alle Stripe-knoppen/badges weghalen, MRR-weergave baseren op `pricing_plans` + `subscriptions`.
- Legal-pagina’s (Privacy, Cookie, DPA, SLA): verwijzingen naar Stripe als verwerker schrappen.

**Secrets opruimen:** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` deleten via secrets-tool nadat code weg is.

## 3. Database-migraties

### 3a. Nieuwe tabellen

```sql
-- abonnement per company (vervangt Stripe sub)
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies(id) on delete cascade,
  plan_id uuid not null references pricing_plans(id),
  vehicle_count int not null default 1,
  billing_cycle text not null check (billing_cycle in ('monthly','yearly')),
  status text not null default 'active'
    check (status in ('active','paused','cancelled')),
  terms_accepted_at timestamptz not null default now(),
  terms_version text,
  started_at timestamptz not null default now(),
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- manuele facturen
create type invoice_status as enum ('to_send','sent','paid','cancelled');

create table public.manual_invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text unique, -- gevuld bij 'sent'
  company_id uuid not null references companies(id) on delete restrict,
  subscription_id uuid references subscriptions(id) on delete set null,
  plan_name text not null,
  vehicle_count int not null,
  billing_cycle text not null,
  period_start date not null,
  period_end date not null,
  amount_excl_vat numeric(10,2) not null,
  vat_rate numeric(5,2) not null default 21.00,
  amount_incl_vat numeric(10,2) not null,
  billing_snapshot jsonb not null,  -- snapshot van company_billing_details
  status invoice_status not null default 'to_send',
  sent_at timestamptz,
  paid_at timestamptz,
  cancelled_at timestamptz,
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on manual_invoices(status);
create index on manual_invoices(company_id);
```

### 3b. RLS

- `subscriptions`: manager ziet eigen company, admin alles, drivers via `get_driver_company_id`.
- `manual_invoices`: enkel `platform_admin` (manager kan optioneel eigen facturen lezen — later).

### 3c. Stripe-velden op `companies`

Niet droppen in eerste migratie (data preserveren). Wel:
- `subscription_source` default `'manual'`, check uitbreiden naar `('none','manual')` na cleanup.
- Stripe-kolommen markeren als deprecated in comment; droppen in vervolgmigratie zodra geen code ze nog leest.

### 3d. RPC's

- `activate_manual_subscription(_company_id, _plan_id, _vehicle_count, _cycle, _terms_version)` — security definer, manager-only voor eigen company. Maakt `subscriptions`-rij, update `companies.status='active'` + billing-velden, en genereert eerste `manual_invoices`-rij met `billing_snapshot` uit `company_billing_details`.
- `admin_update_invoice_status(_invoice_id, _status, _note)` — admin-only, vult `sent_at` / `paid_at` / `cancelled_at` + `invoice_number` bij overgang naar `sent`.
- `generate_invoice_number()` — `INV-{YYYY}-{seq}` via sequence.

## 4. Bedrijfslogica

- Bij **plan-keuze**: terms-checkbox verplicht, knop "Activeer abonnement" → RPC. Toast: “Abonnement actief — eerste factuur wordt manueel verstuurd.”
- Bij **plan-wijziging** (upgrade/downgrade): cancel huidige sub (status=cancelled), nieuwe sub aanmaken, nieuwe invoice met pro-rata berekening (period_start = vandaag).
- **Dubbele-factuur-bescherming**: unique constraint op `(subscription_id, period_start)`.
- **Recurring facturatie** (out of scope eerste release): cron-edge function die maandelijks nieuwe `to_send` facturen aanmaakt per actieve sub. Voorzien als losse follow-up (`generate-recurring-invoices` edge fn + pg_cron).

## 5. Admin module "Te versturen facturen"

Nieuwe tab in `AdminLayout` (vervangt `StripeHealthTab`): `InvoicesTab.tsx`.

**Lijst:**
- Kolommen: factuurnr, bedrijf, contactpersoon, plan, bedrag incl. BTW, aangemaakt, status-badge.
- Filters: status (default `to_send`), bedrijf-search, datumrange.
- Sortering op `created_at desc`.

**Detail (Sheet/Dialog):**
- Volledige facturatie-snapshot tonen (kopieerbaar blok: bedrijfsnaam, BTW, adres, e-mail, Peppol).
- Bedragen + periode.
- Actieknoppen: “Markeer als verstuurd”, “Markeer als betaald”, “Annuleer”, vrij `admin_note`-veld.
- “Kopieer naar klembord” (alle facturatiedata als tekstblok).
- Export: CSV-download van gefilterde lijst; "PDF-klare data" = JSON download voor eerste release (echte PDF later).

## 6. UX-aanpassingen klantkant

- `SubscriptionTab` (manager): toont actief plan, startdatum, factuurstatus laatste invoice, “Wijzig plan”-knop. Geen Stripe-portal.
- `PricingPlanSelector`: terms-checkbox + “Activeer”-knop. Geen redirect.
- `OnboardingPage` stap subscription: idem.
- `useSubscription` vervangen door eenvoudige hook die `subscriptions` + `companies` leest (subscribed = bestaat actieve sub of `is_internal`).

## 7. Edge cases

- Bestaande companies met `stripe_subscription_id`: migratie maakt voor elke actieve company een `subscriptions`-rij + initiële `manual_invoices`-rij met status `paid` (Stripe heeft ze al geïnd) op basis van huidige `billing_*`-velden.
- Internal accounts (`is_internal=true`): geen invoice aanmaken, sub krijgt status `active` zonder facturatie.
- Abonnement wijzigen tijdens lopende periode: oude sub cancellen, nieuwe sub + pro-rata invoice.
- Company zonder volledige `company_billing_details`: RPC `activate_manual_subscription` faalt met duidelijke foutboodschap → UI dwingt eerst billing-details-stap af.

## 8. Stappenplan

1. **Migratie 1**: nieuwe tabellen, types, RPC's, RLS, backfill van bestaande actieve subs.
2. Refactor `useSubscription` → `useActiveSubscription` (DB-only).
3. Vervang `PricingPlanSelector` + `SubscriptionTab` met manuele flow.
4. Bouw `InvoicesTab` + detail-Sheet + status-acties + CSV-export.
5. Verwijder edge functions, Stripe UI-componenten, `stripeSync.ts`, `StripeHealthTab`, Stripe-badges in `CompaniesTab`/`MonitoringTab`.
6. Update legal pages (verwijder Stripe als verwerker).
7. Delete secrets `STRIPE_*`.
8. **Migratie 2** (na merge): drop ongebruikte Stripe-kolommen op `companies` (`stripe_subscription_id`, `stripe_customer_id`, `cancel_at_period_end`, `current_period_end`, `last_stripe_sync_at`, `subscription_status`) + tabel `company_stripe_snapshot` + `stripe_webhook_events`.
9. Tests: update `mrr.test.ts`, verwijder `stripeSync.test.ts`, voeg test toe voor RPC `activate_manual_subscription`.

## 9. Open vragen voor jou

- **Recurring facturatie**: nu meteen meebouwen (maandelijkse cron) of pure MVP (admin maakt manueel volgende factuur aan via knop "Nieuwe periode")?
- **PDF-generatie**: in scope? Zo ja, mag ik `jspdf` hergebruiken (zoals voor ritdocumenten) of liever server-side via edge function?
- **Backfill bestaande Stripe-subs**: facturen voor reeds betaalde periodes aanmaken als `paid` (audit-trail) of overslaan?
