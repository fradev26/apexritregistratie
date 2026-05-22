## Doel
MRR-kolom in `CompaniesTab` toont nu nog de oude `billing_mrr` van Stripe-tijdperk, gegate op `stripe_subscription_id`. Vervangen door dynamische waarde uit de nieuwe `subscriptions` tabel.

## Bron van waarheid
- Tabel `subscriptions` (status = `active`, uniek per company)
- Join met `pricing_plans.price_per_vehicle`
- Berekening:
  - `monthly`: `price_per_vehicle * vehicle_count`
  - `yearly`: `price_per_vehicle * vehicle_count * (1 - 0.10)` (10% korting, conform `YEARLY_DISCOUNT` in `src/config/pricing.ts`)
- Internal companies (`is_internal = true`): MRR = `null` (toont "—" / "intern")
- Geen actief abonnement: MRR = `0` met label "Geen abonnement"

## Implementatie

### 1. Data fetch in `CompaniesTab.tsx`
Eén extra query naast de companies-loop (performant, één call):
```ts
supabase
  .from('subscriptions')
  .select('company_id, vehicle_count, billing_cycle, pricing_plans:plan_id(price_per_vehicle)')
  .eq('status', 'active');
```
Resultaat indexeren per `company_id`. Per company:
```ts
const sub = subsByCompany[company.id];
const mrr = sub
  ? sub.billing_cycle === 'yearly'
    ? sub.vehicle_count * sub.pricing_plans.price_per_vehicle * 0.9
    : sub.vehicle_count * sub.pricing_plans.price_per_vehicle
  : null;
```
Veld `billing_mrr` op de row vervangen door deze berekende waarde. `billing_cycle` en `billing_vehicle_count` ook uit subscription halen (fallback op companies-velden voor backward compat).

### 2. UI aanpassingen
- Regel 619: gate niet meer op `stripe_subscription_id`. Toon:
  - `fmtEur(billing_mrr)/m` als actief abonnement
  - `Geen abonnement` (muted) als `billing_mrr === null` en niet internal
  - `Intern` (badge) als internal
- Detail-sheet (regel 775): zelfde logica.
- Sortering blijft werken (nulls onderaan).
- `computeTotalMrr` blijft compatibel — sommeert niet-null waarden.

### 3. `src/lib/mrr.ts`
Comment + `hasActiveSubscription` aanpassen: actief = `billing_mrr !== null` (status-check eruit, want we vullen `billing_mrr` enkel als er een active sub is). 

### 4. Geen DB-migratie nodig
Pure read-side join. Geen schemawijziging.

## Edge cases
- Subscription bestaat maar `pricing_plans` join faalt → behandeld als `null`
- Internal bedrijf met sub → toon "Intern", excludeer uit totaal MRR
- Meerdere actieve subs per company onmogelijk dankzij `uniq_active_subscription_per_company` index

## Bestanden
- `src/components/admin/tabs/CompaniesTab.tsx` (fetch + render)
- `src/lib/mrr.ts` (kleine helper-tweak)
