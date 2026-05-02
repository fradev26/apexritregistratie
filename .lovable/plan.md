## Doel

Managers krijgen in het tabblad **Instellingen → Prijsconfiguratie** een eenvoudige editor voor het tarief van hun bedrijf. Diezelfde tarieven worden centraal gebruikt om ritprijzen automatisch te berekenen — bij driver quick‑book, manager bookings én bij het afronden van een rit.

## 1. Datamodel — tabel `company_pricing_config`

Nieuwe tabel, één actieve config per company (tenant):

```text
company_pricing_config
  id               uuid PK
  company_id       uuid NOT NULL  -- tenant
  start_fee_eur    numeric(6,2) NOT NULL DEFAULT 0     -- starttarief
  price_per_km     numeric(6,2) NOT NULL DEFAULT 0
  price_per_min    numeric(6,2) NOT NULL DEFAULT 0
  min_price_eur    numeric(6,2) NOT NULL DEFAULT 0     -- minimumprijs
  is_active        boolean NOT NULL DEFAULT true
  created_at       timestamptz NOT NULL DEFAULT now()
  updated_at       timestamptz NOT NULL DEFAULT now()

  CHECK (start_fee_eur  >= 0 AND start_fee_eur  <= 9999)
  CHECK (price_per_km   >= 0 AND price_per_km   <= 9999)
  CHECK (price_per_min  >= 0 AND price_per_min  <= 9999)
  CHECK (min_price_eur  >= 0 AND min_price_eur  <= 9999)
```

**Geen duplicaten — exact 1 actieve rij per tenant:**

```sql
CREATE UNIQUE INDEX ux_pricing_active_per_company
  ON company_pricing_config (company_id) WHERE is_active = true;
```

**RLS** (mirror van bestaande customers/api-credentials policies):
- SELECT: managers van eigen company + drivers van eigen company (zodat de driver-app kan rekenen) + platform_admin.
- INSERT/UPDATE/DELETE: alleen managers van eigen company + platform_admin.

**Trigger** `set_updated_at` op UPDATE (hergebruikt `update_updated_at_column`).

**Geen migratie van bestaande companies vereist:** de RPC hieronder geeft veilige defaults wanneer er nog geen rij is, en de UI doet een `upsert` op (`company_id`, `is_active=true`).

## 2. Centrale prijsberekening

Eén bron van waarheid in `src/lib/pricing.ts`:

```ts
export interface PricingConfig {
  startFeeEur: number;
  pricePerKm: number;
  pricePerMin: number;
  minPriceEur: number;
}

export const DEFAULT_PRICING: PricingConfig = {
  startFeeEur: 0, pricePerKm: 0, pricePerMin: 0, minPriceEur: 0,
};

export function calculateRidePrice(
  cfg: PricingConfig,
  distanceKm: number,
  durationMin: number,
): number {
  const km   = Math.max(0, Number.isFinite(distanceKm) ? distanceKm : 0);
  const min  = Math.max(0, Number.isFinite(durationMin) ? durationMin : 0);
  const raw  = cfg.startFeeEur + km * cfg.pricePerKm + min * cfg.pricePerMin;
  const final = Math.max(raw, cfg.minPriceEur);
  return Math.round(final * 100) / 100;        // altijd 2 decimalen
}
```

**Edge cases die deze functie afdekt:**
- Alle tarieven 0 → `0.00` (gratis ritten blijven mogelijk).
- Onvolledige GPS (km=0, min>0 of omgekeerd) → telt alleen het component dat data heeft.
- NaN / negatief → geclamped naar 0.
- Grote bedragen → numeriek geldig, maar UI toont waarschuwing wanneer config-velden boven 9999 gaan (zod max).

## 3. Hook `useCompanyPricing`

`src/hooks/useCompanyPricing.ts`:
- Laadt actieve config voor `companyId` via `.maybeSingle()`.
- Geeft `{ config, isLoading, isFallback, save(input) }` terug.
- Wanneer geen rij gevonden:
  - `config = DEFAULT_PRICING`, `isFallback = true`.
  - Stuurt `console.warn('[pricing] using fallback for company', companyId)` éénmalig — zo per tenant detecteerbaar in `client_error_logs` (de bestaande fetch-interceptor pikt dit op via Sentry-stijl logging die we al hebben).
- `save()` doet een **upsert** met `onConflict: 'company_id'` waar `is_active=true`. Door de unique partial index is een tweede actieve rij onmogelijk, dus race-conditions tussen twee tabbladen falen netjes met een DB-fout in plaats van duplicate data.

## 4. UI — `PricingConfigCard`

Nieuw component in `src/components/manager/dashboard/tabs/PricingConfigCard.tsx`, gerenderd binnen `SettingsTab` boven de subscription card.

- 4 numerieke inputs (start-tarief, €/km, €/min, minimumprijs) met `inputMode="decimal"`, `step="0.01"`.
- Komma → punt normalisatie bij `onBlur`.
- Validatie via **zod** (zelfde patroon als CustomerFormDialog):
  ```
  z.object({
    start_fee_eur:  z.number().min(0).max(9999),
    price_per_km:   z.number().min(0).max(9999),
    price_per_min:  z.number().min(0).max(9999),
    min_price_eur:  z.number().min(0).max(9999),
  })
  ```
  - Lege velden → fout “Veld is verplicht”.
  - Negatief / niet‑numeriek → fout “Ongeldige waarde”.
  - >2 decimalen → afgekapt naar 2 decimalen vóór opslag.
- Inline error per veld; **expliciete “Opslaan” knop** (geen autosave — voorkomt onbedoelde opslag tijdens typen).
- **Live preview** onder de inputs:
  > “Voorbeeld: 10 km / 15 min → **€{calculateRidePrice(form,10,15)}**”
  Reageert direct op invoer, ook vóór opslag.
- i18n‑keys NL/EN/FR onder `manager.pricing.*`.

## 5. Integratie met ritcreatie & afronding

Alle drie de plekken die nu een prijs vragen worden gekoppeld aan `useCompanyPricing(companyId)`:

| Plek | Gedrag |
|------|--------|
| `src/components/driver/NewRideDialog.tsx` (Quick Book) | Prijs‑input wordt **vóórgevuld** met `calculateRidePrice(cfg, 0, 0)` (= start_fee of min_price). Driver kan overschrijven. |
| `src/components/manager/dispatch/ManagerNewRideDialog.tsx` | Idem: voorvulling + handmatige overschrijving toegestaan. |
| `src/components/driver/RideCompletionDialog.tsx` | Bij open: bereken `durationMin` uit `start_time → now`, gebruik `afstandKm` uit GPS-tracking, en vul `priceEur` voor met `calculateRidePrice(cfg, km, min)`. Toont onder het veld: “Berekend op basis van uw tarieven (10,2 km × €{km} + 18 min × €{min})”. |

Belangrijk: de driver/manager mag het bedrag handmatig wijzigen (cash hails, kortingen, contracten) — de configurator levert een **suggestie**, niet een lock. Hierdoor verandert er niets aan bestaande flows voor klanten zonder config (regressievrij).

## 6. Validatie & beveiliging samengevat

- **Frontend**: zod + komma/punt normalisatie + max 2 decimalen + verplicht veld.
- **DB**: NOT NULL + CHECK (>=0, <=9999) + unique partial index op actieve rij + RLS per tenant.
- **Edge cases**: 0‑waarden, ontbrekende GPS, afronding, multi‑tab races: alle gedekt door de hierboven beschreven `Math.max`/clamp/unique‑index aanpak.

## 7. Testen

1. **Bestaande klanten zonder config**: openen ritcreatie, prijs blijft leeg/0, geen crash, console toont `[pricing] using fallback`.
2. **Nieuwe tenant** maakt config aan (€2 start, €1.5/km, €0.40/min, €5 min) → quick‑book toont voorvulling, completion na 10 km / 15 min toont **€23.00** en min‑clamp activeert wanneer km=0/min=0.
3. **Race**: twee tabbladen die tegelijk opslaan → tweede insert faalt door unique index, UI toont toast “Configuratie inmiddels gewijzigd, herlaad”.
4. **Multi‑tenant isolatie**: SELECT vanuit company A levert nooit data van company B (RLS).
5. **Frontend ↔ formule**: dezelfde `calculateRidePrice` draait in alle drie de dialogen — geen risico op afwijkingen.

## Bestanden

**Nieuw**
- `supabase/migrations/<ts>_company_pricing_config.sql` (tabel, index, RLS, trigger)
- `src/lib/pricing.ts`
- `src/hooks/useCompanyPricing.ts`
- `src/components/manager/dashboard/tabs/PricingConfigCard.tsx`

**Aangepast**
- `src/components/manager/dashboard/tabs/SettingsTab.tsx` (PricingConfigCard inhaken)
- `src/components/driver/NewRideDialog.tsx` (voorvulling + preview)
- `src/components/manager/dispatch/ManagerNewRideDialog.tsx` (voorvulling + preview)
- `src/components/driver/RideCompletionDialog.tsx` (auto‑bereken voorvulling)
- `src/i18n/locales/{nl,en,fr}.json` (`manager.pricing.*`)

**Memory**
- `mem://features/manager-dashboard/pricing-config.md` (nieuw)
- `mem://index.md` (verwijzing toevoegen)
