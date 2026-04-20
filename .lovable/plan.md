

## Analyse — wat is er werkelijk aan de hand

Na een grondige vergelijking blijkt: **de prijzen zelf komen wel degelijk overeen** tussen frontend, database en Stripe. Maar er zijn 4 reële problemen die op termijn tot mismatches en verkeerde rapportering leiden:

### Bevindingen

| Bron | Starter | Team | Pro | Enterprise |
|---|---|---|---|---|
| Frontend `PricingSection.tsx` (monthly) | 69.95 | 59.95 | 49.95 | 39.95 |
| Frontend yearly (= -10%) | 62.96 | 53.96 | 44.96 | 35.96 |
| DB `pricing_plans` | 69.95 | 59.95 | 49.95 | 39.95 |
| Stripe monthly (`price_1Sv2W*`) | 6995¢ | 5995¢ | 4995¢ | 3995¢ |
| Stripe "yearly" (`price_1Sv37*`) | 6296¢ | 5396¢ | 4496¢ | 3596¢ |

### Reële problemen

1. **De "yearly" Stripe prijzen hebben `interval: "month"`** (geverifieerd via Stripe API). Dat betekent: een klant op het "jaarpakket" wordt elke maand €62.96 gefactureerd, niet jaarlijks. De `subscription_data.description` zegt wel "Jaarcontract - 12 maanden commitment" maar Stripe dwingt geen 12-maand commitment af. → De UX/contract-belofte komt niet overeen met de Stripe-config.

2. **Webhook MRR-logica is incorrect voor "yearly"**: code in `stripe-webhook` doet `if (interval === 'year') divide by 12`. Maar onze yearly prices hebben interval `month`, dus de divide-by-12 wordt nooit toegepast. MRR-berekening is **toevallig correct** (omdat €62.96/m al een maandbedrag is), maar `billing_cycle` wordt foutief opgeslagen als `'monthly'` voor yearly-klanten → admin-email zegt "/maand" en UI labelt het verkeerd.

3. **`get-subscription-stats` gebruikt verlopen product-IDs** (`prod_SQBnZ1qvlJiGIq` etc.) die niet meer in Stripe bestaan. Huidige actieve products zijn `prod_Tso8*` (monthly) en `prod_Tso9*`/`prod_Tsok*` (yearly). → Admin MRR-stats zijn stuk.

4. **Hardcoded prijzen op 6 plekken** (frontend × 3, edge functions × 2, DB, AI-prompt). Risico op divergentie.

5. **Oude verlaten Stripe products nog actief** (`prod_Tso91z4fgyDHzX` met €755.46/jaar etc.) — gemaakt maar niet gebruikt door checkout. Vervuilen Stripe-dashboard.

## Aanpak — Frontend prijzen blijven leidend (Optie A)

### 1. Centrale config (single source of truth)

Nieuwe file `src/config/pricing.ts`:
```ts
export const PRICING_TIERS = {
  starter: { monthly: 69.95, minVehicles: 1, maxVehicles: 1 },
  team:    { monthly: 59.95, minVehicles: 2, maxVehicles: 5 },
  professional: { monthly: 49.95, minVehicles: 6, maxVehicles: 10 },
  enterprise: { monthly: 39.95, minVehicles: 11, maxVehicles: null },
} as const;
export const YEARLY_DISCOUNT = 0.10;
```

Edge-function spiegel (Deno-compatibel) `supabase/functions/_shared/pricing.ts` met identieke waarden. Beide files krijgen een commentaar: "Source of truth — wijzig hier én in DB én in Stripe via sync-script."

Refactor (verwijdert duplicatie):
- `PricingSection.tsx` → importeer `PRICING_TIERS` ipv `planPrices` array
- `PricingPlanSelector.tsx` → vervang `MOCK_PRICING_PLANS` door config-derived array
- `SubscriptionTab.tsx` → idem
- `create-checkout/index.ts` → tier-resolver gebruikt `_shared/pricing.ts` voor `min_vehicles/max_vehicles`; price IDs blijven gemapped per tier in dezelfde file (ze móéten Stripe-IDs blijven, maar staan náást de waarheid)

### 2. Stripe-config corrigeren

**Stap A — Yearly prices krijgen écht `interval: year`.** Reden: contract-belofte ("12 maanden commitment") moet door Stripe afgedwongen kunnen worden. Maak 4 nieuwe yearly prices aan met:
- `interval: year`, `interval_count: 1`
- `unit_amount = round(monthly × 0.90 × 12 × 100)` (in cents)
- gekoppeld aan **bestaande monthly products** (geen aparte "Yearly"-products meer, scheelt admin-overhead)

Bedragen:
- Starter yearly: 69.95 × 0.90 × 12 = €755.46 → `75546`
- Team yearly: 59.95 × 0.90 × 12 = €647.46 → `64746`
- Pro yearly: 49.95 × 0.90 × 12 = €539.46 → `53946`
- Enterprise yearly: 39.95 × 0.90 × 12 = €431.46 → `43146`

(Toeval: de oude `prod_Tso9*` yearly products hebben exact deze bedragen al. We hergebruiken die NIET — we maken nieuwe prices op de monthly products voor cleane mapping.)

**Stap B — Update `create-checkout` price IDs** naar de nieuwe yearly price IDs.

**Stap C — Deactiveer oude verkeerde prices**: alle 4 `price_1Sv37*` (de €62.96/m "yearly maar eigenlijk monthly") + de 4 `price_1Sv2W*Wm/Wl/Wj/Wi` op de oude `prod_Tso9*` products → `active: false`. Bestaande subscriptions die hieraan hangen blijven werken (Stripe staat dat toe), maar nieuwe checkouts gebruiken ze niet meer.

**Stap D — Archiveer ongebruikte yearly products** `prod_Tso9*` (4 stuks).

### 3. Webhook — billing_cycle correct opslaan

`stripe-webhook/index.ts` regels 168-178: logica blijft hetzelfde maar werkt nu **correct** omdat yearly prices écht `interval: year` retourneren. Voor yearly: `unit_amount = 75546` (cents) → `pricePerUnitMonthly = 75546 / 12 / 100 = 62.955` → MRR = `62.96 × vehicleCount` ✅. `billingCycle = 'yearly'` ✅.

### 4. Fix `get-subscription-stats`

Vervang hardcoded `TIER_PRICES` lookup-dict door directe gebruik van `subscription.items.data[0].price.unit_amount` + `interval` (zelfde patroon als webhook). Verwijdert afhankelijkheid van product-IDs volledig.

### 5. DB `pricing_plans`

Geen wijziging nodig — bedragen kloppen al. Wel: voeg een seed-comment toe in een nieuwe migratie dat dit gesynchroniseerd moet zijn met `src/config/pricing.ts`. (Geen functionele migratie.)

### 6. Mismatch-detectie (preventie)

Nieuwe edge function `verify-pricing-sync` (admin-only, on-demand):
- Leest `_shared/pricing.ts`
- Haalt huidige Stripe price-bedragen op via Stripe API (per `price_id` uit `create-checkout`)
- Haalt DB `pricing_plans.price_per_vehicle`
- Retourneert JSON met per tier: `{ config, stripe_monthly, stripe_yearly_per_month, db, mismatch: bool }`
- Logt mismatches naar `client_error_logs` met severity `'warning'` zodat admin-dashboard alert toont

UI-knop in `AdminCompanyOnboardingView` of `MonitoringTab`: "Controleer prijssynchronisatie" → toont resultaat-tabel.

## Te wijzigen / nieuwe bestanden

**Nieuw:**
1. `src/config/pricing.ts` — single source of truth (frontend)
2. `supabase/functions/_shared/pricing.ts` — spiegel voor edge functions
3. `supabase/functions/verify-pricing-sync/index.ts` — drift-detectie
4. (geen DB-migratie — bedragen kloppen al)

**Wijzigen:**
5. `src/components/onboarding/PricingSection.tsx` — gebruik config, verwijder hardcoded array
6. `src/components/manager/PricingPlanSelector.tsx` — `MOCK_PRICING_PLANS` uit config
7. `src/components/manager/tabs/SubscriptionTab.tsx` — idem
8. `supabase/functions/create-checkout/index.ts` — gebruik `_shared/pricing.ts` voor min/max-vehicles + nieuwe yearly price IDs
9. `supabase/functions/stripe-webhook/index.ts` — geen logica-wijziging, alleen verwijder ongebruikte product-name-map entries voor oude yearly products
10. `supabase/functions/get-subscription-stats/index.ts` — vervang `TIER_PRICES` dict door directe `unit_amount`-lezing
11. `src/components/admin/tabs/MonitoringTab.tsx` — knop + paneel voor pricing-sync-check
12. `supabase/config.toml` — nieuwe function `verify-pricing-sync` (default config)

**Stripe API calls (uitvoering tijdens implementatie):**
- 4× `prices.create` (yearly met echte `interval: year` op bestaande monthly products)
- 4× `prices.update` om oude `price_1Sv37*` te deactiveren
- 4× `products.update` om oude `prod_Tso9*` te archiveren

## Validatie

- Nieuwe **monthly** checkout (Team, 3 voertuigen) → factuur €179.85/m, webhook schrijft `billing_mrr=179.85`, `billing_cycle='monthly'`, admin-mail toont "Team /maand"
- Nieuwe **yearly** checkout (Team, 3 voertuigen) → factuur €1942.38/jr, webhook schrijft `billing_mrr=179.85` (62.955 × 3 ≈ 179.87 — kleine afronding documenteren), `billing_cycle='yearly'`, admin-mail toont "Team /jaar" met "Jaarlijkse facturatie"
- `verify-pricing-sync` met intacte config → alle 8 rijen `mismatch: false`
- Wijzig `src/config/pricing.ts` Team naar 60.00 zonder Stripe-update → sync-check toont mismatch + log in `client_error_logs`
- `get-subscription-stats` → toont MRR-totaal niet meer 0
- Bestaande Frades BV / Demo Taxi BV subscriptions blijven werken (oude prices niet verwijderd, enkel gedeactiveerd)
- Min-vehicles enforcement: 1 voertuig op Team → Stripe-quantity = 2 → MRR = 119.90 (ongewijzigd)

## Wat ik NIET doe

- **Geen** dynamische Stripe-fetch op elke pageload (Optie B verworpen — frontend = leidend, prestatie + offline-ready)
- **Geen** automatische sync-back van Stripe → frontend
- **Geen** verwijdering van bestaande Stripe prices/subscriptions (alleen deactivering, om bestaande klanten niet te breken)
- **Geen** wijziging aan DB-prijzen (kloppen al)
- **Geen** AI-prompt of blog-tekst aanpassing (separate copy, low risk)

