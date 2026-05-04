## Doel

Maak facturatiegegevens verplicht **vóór** elke Stripe checkout/subscription start (ook bij trial), sla ze op per tenant, en synchroniseer ze naar Stripe Customer (incl. `address`, `tax_id`, `metadata`) zodat automatische facturatie + Peppol-ready data correct werken.

## Huidige situatie

- `SubscriptionTab.tsx` roept direct `create-checkout` aan zodra een plan + voertuigen gekozen zijn.
- `companies` tabel heeft enkel `name`, `kbo_number`, `btw_number`, `contact_email`, `contact_phone`. Géén adres-, contact-naam- of Peppol-velden.
- `create-checkout` edge function maakt/update een Stripe Customer met enkel `email`, `name`, en (als geldig) `tax_id_data`. Geen adres, geen contact name, geen Peppol metadata.
- Geen aparte `billing_details` opslag → bron van waarheid versplinterd.

## Architectuur

```text
[Plan kiezen]
      |
      v
[Billing Details Modal] --(zod validatie + BTW format check)--> required
      |
      v  upsert public.company_billing_details
[Edge: create-checkout]
      |--> validate billing_details bestaat & compleet (anders 400)
      |--> stripe.customers.create/update met name, email, address, tax_id, metadata
      |--> stripe.checkout.sessions.create (trial 7d)
      v
[Stripe Checkout] --webhook--> stripe-webhook bevestigt subscription
```

## 1. Database (migratie)

Nieuwe tabel `public.company_billing_details` (1-op-1 met `companies`):

| kolom | type | notes |
|---|---|---|
| `company_id` | uuid PK, FK companies ON DELETE CASCADE | |
| `company_name` | text NOT NULL | |
| `vat_number` | text NULL | gevalideerd format |
| `address_line1` | text NOT NULL | |
| `address_line2` | text NULL | |
| `postal_code` | text NOT NULL | |
| `city` | text NOT NULL | |
| `country` | text NOT NULL (ISO-2, default 'BE') | |
| `billing_email` | text NOT NULL | |
| `contact_name` | text NOT NULL | |
| `peppol_id` | text NULL | optioneel (vb. `0208:<KBO>`) |
| `stripe_customer_id` | text NULL | bron-koppeling |
| `synced_to_stripe_at` | timestamptz NULL | |
| `created_at` / `updated_at` | timestamptz | trigger `update_updated_at_column` |

**RLS**:
- SELECT/INSERT/UPDATE: `get_user_company_id(auth.uid()) = company_id` OR `has_role(auth.uid(),'platform_admin')`.
- Geen DELETE policy (cascade via companies).

Geen CHECK met `now()`; gewone NOT NULLs volstaan. Trigger voor `updated_at`.

## 2. Validatie (frontend + backend)

Zod-schema in `src/lib/billingDetails.ts` (gedeeld als type, gespiegeld in edge function):

- `company_name`: trim, 1–200 chars
- `vat_number`: optioneel; indien aanwezig: regex per land (BE: `^BE0\d{9}$|^BE1\d{9}$`), default permissive `^[A-Z]{2}[A-Z0-9]{2,12}$`
- `billing_email`: email
- `contact_name`: 1–120 chars
- `address_line1`, `postal_code`, `city`: non-empty
- `country`: ISO-2, in EU-lijst (zacht), default 'BE'
- `peppol_id`: optioneel, regex `^\d{4}:[A-Za-z0-9]+$`

Backend (`create-checkout`) valideert exact hetzelfde schema en weigert (400) als data ontbreekt of ongeldig is. Geen subscription mag starten zonder geldige record.

## 3. UI flow (`SubscriptionTab.tsx`)

Vervang directe `handleCheckout` met:

1. Plan + voertuigen + cycle gekozen → klik "Start abonnement" / "Start gratis trial".
2. `BillingDetailsDialog` opent altijd, met:
   - Banner: *"Facturatiegegevens zijn vereist voor automatische facturatie, ook tijdens uw gratis proefperiode."*
   - Prefill via `select * from company_billing_details where company_id=...` (of fallback uit `companies` voor `company_name`, `vat_number`, `billing_email = contact_email`).
   - Compact 2-kolom formulier (Bedrijf | Adres | Contact | Peppol-collapsible).
3. Submit → upsert `company_billing_details` → vervolgens `supabase.functions.invoke('create-checkout', ...)`.
4. Bij Stripe-fout: rollback in edge function door géén `selected_plan_id` te muteren tot na succesvolle session-creatie (verplaats de `companies` update naar ná `stripe.checkout.sessions.create`). Frontend rollt UI-state terug.

Nieuw component: `src/components/manager/billing/BillingDetailsDialog.tsx` (shadcn Dialog + react-hook-form + zod).

## 4. Edge function `create-checkout` aanpassingen

- Lees `company_billing_details` via service role; als ontbreekt → return 400 `BILLING_DETAILS_REQUIRED`.
- Valideer met zod (mirror van frontend).
- Stripe customer create/update payload:
  ```ts
  {
    email: billing.billing_email.toLowerCase(),
    name: billing.company_name,
    address: {
      line1: billing.address_line1,
      line2: billing.address_line2 ?? undefined,
      postal_code: billing.postal_code,
      city: billing.city,
      country: billing.country,
    },
    metadata: {
      company_id, tenant_id: company_id,
      company_name: billing.company_name,
      peppol_id: billing.peppol_id ?? '',
      contact_name: billing.contact_name,
    },
  }
  ```
- Tax ID: alleen toevoegen als `vat_number` regex-OK; bij bestaande customer eerst `listTaxIds` → diff.
- Subscription metadata: voeg `contact_name`, `peppol_id` toe.
- Na succesvolle `checkout.sessions.create`: persist `stripe_customer_id` + `synced_to_stripe_at` in `company_billing_details`.

## 5. Single source of truth & sync

- `company_billing_details` is canoniek lokaal; Stripe Customer is de canoniek externe representatie.
- Iedere mutatie van billing details (UI of edge) → herhaalt Stripe customer update binnen dezelfde edge call (nieuwe edge fn `sync-billing-to-stripe` voor edits buiten checkout flow).
- `customer-portal` blijft beschikbaar voor klanten die zelf Stripe-side wijzigen; via webhook `customer.updated` (later iteratie) kan terug-sync gebeuren — buiten scope van deze plan, maar tabel ondersteunt het.

## 6. Edge cases

- **Bestaande klant zonder billing data**: `SubscriptionTab` toont blocker-card "Vul facturatiegegevens aan" voor elke subscription-actie (checkout, plan change, customer-portal trigger).
- **Legacy trial zonder data**: hook in `useSubscription` zet flag `requires_billing_completion = true` als `isTrialing && !billing_details_exists`. Banner top of dashboard met CTA.
- **Stripe call faalt**: edge function returnt 5xx, frontend toont fout, geen DB-mutatie van `selected_plan_id`/`stripe_subscription_id`.

## 7. Security & GDPR

- RLS strikt per tenant.
- Geen `console.log` van `vat_number`, `address`, `billing_email` in productie (volgt project policy: enkel errors, geen PII).
- Edge function logt enkel `company_id` + non-PII step labels.

## 8. i18n

Nieuwe keys in `nl/en/fr.json` onder `manager.billingDetails.*`:
- `title`, `requiredBanner`, veldlabels, validatie-errors, `peppolHelp`, `submit`, `saving`, `errorMissing`.

## 9. Bestanden

**Nieuw**
- migratie: tabel `company_billing_details` + RLS + trigger
- `src/lib/billingDetails.ts` (zod schema + types)
- `src/components/manager/billing/BillingDetailsDialog.tsx`
- `src/hooks/useBillingDetails.ts` (load/upsert)
- `supabase/functions/sync-billing-to-stripe/index.ts` (edits buiten checkout)

**Aangepast**
- `supabase/functions/create-checkout/index.ts` — billing fetch + validate + uitgebreide Stripe customer payload + DB-update verplaatsen na success
- `src/components/manager/tabs/SubscriptionTab.tsx` — dialog-trigger vóór checkout, blocker-state als billing ontbreekt
- `src/hooks/useSubscription.ts` — expose `requiresBillingCompletion` afgeleid van check
- `supabase/functions/check-subscription/index.ts` — return `requires_billing_completion` flag
- i18n bestanden (nl/en/fr)

## Out of scope (volgende iteratie)

- Webhook `customer.updated` terug-sync naar DB.
- Echte Peppol-verzending (enkel data verzamelen nu, klaar voor latere e-invoicing integratie).
- VIES live BTW-validatie (nu enkel format).
