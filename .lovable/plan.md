

## Doel
Bij elke nieuwe Stripe-subscription:
1. **Admin-notificatie** naar `taxi@frades.be` met pakket + voertuigen + MRR + ARR
2. **Admin UI Bedrijven-tabel** toont per bedrijf: pakket, voertuigen, MRR — backend-driven, sorteerbaar
3. **Backend persistentie**: MRR-velden opgeslagen op `companies` zodat email + UI dezelfde bron gebruiken

## Architectuur

### 1. DB-migratie — billing snapshot op `companies`
Eén canonieke bron voor pakket + MRR (geen frontend-berekening, geen on-the-fly Stripe-calls bij elke admin-pageload).

```sql
ALTER TABLE companies
  ADD COLUMN billing_plan_name text,           -- bv "APEX Team"
  ADD COLUMN billing_vehicle_count integer,    -- billed quantity (na min-clamp)
  ADD COLUMN billing_price_per_unit numeric(10,2), -- € excl BTW per voertuig/maand
  ADD COLUMN billing_mrr numeric(10,2),        -- vehicles × price (maand-equivalent ook bij yearly)
  ADD COLUMN billing_cycle text,               -- 'monthly' | 'yearly'
  ADD COLUMN billing_activated_at timestamptz,
  ADD COLUMN stripe_subscription_id text;
```

### 2. `stripe-webhook` — schrijf snapshot + stuur admin-mail

In `handleSubscriptionChange` (na `companies.update`):
- Bereken `pricePerUnit = unit_amount / 100` (bij yearly: `unit_amount / 12 / 100` om MRR-equivalent te krijgen — Stripe slaat yearly prijzen op als jaarbedrag)
- `mrr = billedQuantity × pricePerUnitMonthly`
- `arr = mrr × 12`
- Schrijf alle 7 nieuwe kolommen in `companies` update payload
- **Bij `isNewSubscription === true` én status `active`/`trialing`**: stuur extra Resend-mail naar `taxi@frades.be`:
  - **Onderwerp**: `Nieuwe subscription — {company.name} — {tierName}`
  - **HTML body**: bedrijfsnaam, company_id, KBO, contact_email, pakket+cycle, voertuigen, prijs/voertuig, **MRR (vet)**, ARR, activatie-tijdstip (Europe/Brussels), link naar admin dashboard
  - Verzending in dezelfde try/catch als bestaande customer-mail (faalt onafhankelijk van DB-update)
  - Logging via `email_send_log` met `template_name='admin_subscription_created'` en metadata `{company_id, mrr, tier}` voor audit

### 3. Backfill bestaande actieve subscriptions
Migratie loopt eenmalig: voor companies met `selected_plan_id IS NOT NULL` → join met `pricing_plans`, vul `billing_plan_name = pricing_plans.name`, `billing_vehicle_count = estimated_vehicles`, `billing_price_per_unit = pricing_plans.price_per_vehicle`, `billing_mrr = estimated_vehicles × price_per_vehicle`, `billing_cycle = 'monthly'`. Zorgt dat admin-tabel direct waarden toont voor bestaande klanten zonder te wachten op nieuwe Stripe-events.

### 4. Admin UI — `CompaniesTab.tsx`

**Query uitbreiden** (regel 117-162): selecteer extra `billing_plan_name, billing_vehicle_count, billing_mrr, billing_cycle` mee in de `companies.select('*')` (gebeurt automatisch met `*`); toevoegen aan `Company` interface.

**Tabel-kolommen** (na `Verificatie`, vóór `Onboarding`):
- **Pakket**: badge met `billing_plan_name` (kort, bv "Team") + kleine cycle-indicator (`/jaar` of `/maand`). Leeg → grijze "—".
- **Voertuigen**: `billing_vehicle_count` getal, of "—".
- **MRR**: `€{billing_mrr}/m` rechts uitgelijnd, vetgedrukt. Leeg → "—".

**Sortering**: voeg client-side sort toe op MRR-kolom (klikbare header met chevron icon, default geen sort). Gebruik `useState<{key, dir}>` en `.sort()` op `filteredCompanies`. Geen URL-state nodig.

**Stats card extra** (in de bestaande grid van 6 cards): vervang of voeg toe — **Totaal MRR**: som van `billing_mrr` over alle companies waar `status='active'`. Toon als `€X.XXX/m`.

**Geen detailpagina-historiek** in deze iteratie (sectie 4 plan = "optioneel"). Bestaand details-dialog krijgt wel een nieuwe sectie "Abonnement" met dezelfde 4 velden uit de snapshot.

### 5. types.ts
`src/integrations/supabase/types.ts` regenereert automatisch bij migratie — niet handmatig editen.

## Te wijzigen / nieuwe bestanden
1. **Nieuwe migratie**: kolommen + backfill UPDATE
2. `supabase/functions/stripe-webhook/index.ts`: 
   - bereken MRR/ARR + cycle-detectie via `price.recurring.interval`
   - persist 7 nieuwe velden in update
   - admin-notificatie email-block (na bestaande klantmail)
3. `src/components/admin/tabs/CompaniesTab.tsx`:
   - `Company` interface uitbreiden
   - nieuwe tabel-kolommen + headers
   - sort-state op MRR
   - Totaal-MRR stat-card
   - Abonnement-sectie in details-dialog

## Validatie
- Nieuwe checkout op test-account → webhook → DB toont snapshot, admin krijgt mail met juiste MRR
- Stripe-dashboard quantity wijzigen (3 → 5 voertuigen) → `customer.subscription.updated` → MRR in admin-tabel update
- Yearly plan: unit_amount = €755.40/jr → MRR-equivalent = €62.95 (correcte deling door 12)
- Min-vehicles enforcement: 1 voertuig op Team → `billed_quantity=2` → MRR = 2×59.95
- Admin-mail naar `taxi@frades.be`: onderwerp + body matchen UI-tabel exact
- Sorteren op MRR-kolom: hoog→laag werkt, ook met null-waarden onderaan
- Backfill: bestaande Frades BV / Demo Taxi BV tonen correcte MRR direct na migratie

## Wat ik NIET doe
- Geen aparte `subscriptions`/`billing_summary` tabel — snapshot op `companies` is voldoende en houdt UI simpel
- Geen MRR-historiek/grafiek (sectie 4 plan = optioneel, buiten scope)
- Geen wijziging aan klant-welkomstmail (blijft zoals is)
- Geen handmatige update van `types.ts`

