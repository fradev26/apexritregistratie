# Plan: Dedicated "Pricing" tab in manager dashboard

## Status van bestaande logica

Veel is al **production-ready** aanwezig:

- **Tabel `public.company_pricing_config`** bestaat met `company_id`, `start_fee_eur`, `price_per_km`, `price_per_min`, `min_price_eur`, `is_active`, timestamps + CHECK-constraints (0–9999) + RLS strikt tenant-scoped (managers/admins van eigen company; drivers read-only via `get_driver_company_id`).
- **Hook `useCompanyPricing`** doet load + upsert (manueel update-of-insert), gebruikt `.maybeSingle()`, geeft `isFallback` wanneer geen config bestaat en logt 1× per tenant.
- **Component `PricingConfigCard`** bevat al alle gevraagde features: 4 numerieke inputs, zod-validatie (≥0, ≤9999, max 2 decimalen, komma/punt), live preview "10 km / 15 min", expliciete Opslaan-knop, toast feedback, fallback-waarschuwing.
- **Formule `calculateRidePrice`** in `src/lib/pricing.ts` is single source of truth en wordt al gebruikt door:
  - publieke booking-pagina (estimate)
  - driver Quick Book + completion modal
  - manager dispatch / NewRideDialog
  - DB-opslag (`rides.price_eur`) krijgt exact dezelfde waarde
- **Multi-tenant isolatie**: RLS policies filteren op `company_id = get_user_company_id(auth.uid())`; geen cross-tenant lookup mogelijk. Hook geeft alleen `companyId` mee uit de auth-context.

Wat **ontbreekt** is enkel een eigen sidebar-ingang: de `PricingConfigCard` is nu verstopt in de Settings-tab.

## Wijzigingen

### 1. Sidebar uitbreiden — `src/components/manager/dashboard/DashboardSidebar.tsx`
- Voeg menu-item `{ id: 'pricing', title: t('manager.layout.menu.pricing'), icon: Calculator }` toe (Calculator van lucide-react), tussen `booking` en `settings`.

### 2. Layout switch — `src/components/manager/dashboard/ManagerDashboardLayout.tsx`
- Voeg case `pricing` toe in `renderContent()`:
  ```tsx
  case 'pricing':
    return (
      <div className="space-y-6 max-w-3xl">
        <h2 className="text-2xl font-bold">{t('manager.layout.menu.pricing')}</h2>
        <PricingConfigCard companyId={companyId} />
      </div>
    );
  ```
- Voeg `pricing` toe aan `getViewLabel`.
- Importeer `PricingConfigCard` direct (verplaatst geen logica).

### 3. Settings-tab — `src/components/manager/dashboard/tabs/SettingsTab.tsx`
- Verwijder de dubbele `<PricingConfigCard companyId={companyId} />` block (regels ~131–134) zodat er één canonieke ingang is. Import schoonmaken.

### 4. i18n — `src/i18n/locales/{nl,en,fr}.json`
- Voeg `manager.layout.menu.pricing` toe: "Tarieven" / "Pricing" / "Tarifs".

### 5. Geen DB-migratie nodig
- Tabel + RLS + constraints staan correct.
- Eén kleine sanity-check tijdens implementatie: bevestig of er een `UNIQUE`/partial-unique-index op `company_id WHERE is_active=true` bestaat. Zo niet: niet kritisch (de hook upsert via `rowId`-pad), maar we kunnen optioneel een migratie toevoegen voor extra defense-in-depth. Ik beslis dat tijdens implementatie op basis van `pg_indexes`.

## Output

- **Database**: bestaande `company_pricing_config` (RLS tenant-scoped, CHECK 0–9999, `is_active` flag).
- **UI flow**: Sidebar → "Tarieven" → `PricingConfigCard` (formulier + preview + save).
- **Koppeling met `calculateRidePrice`**: pricing wordt geladen via `useCompanyPricing(companyId)` op alle plekken (publieke booking, driver, manager). Backend slaat de berekende `price_eur` op zoals client meegeeft → identiek aan facturatie.
- **Tenant isolatie**: RLS gebruikt `get_user_company_id(auth.uid())`; manager kan nooit pricing van ander bedrijf lezen of schrijven; driver kan alleen lezen (read-only) van eigen bedrijf voor estimate.
- **Wijzigingen beïnvloeden bestaande ritten niet**: `rides.price_eur` is een gefreeze waarde per rit; nieuwe pricing geldt vanaf eerstvolgende boeking.

## Bestanden

- `src/components/manager/dashboard/DashboardSidebar.tsx`
- `src/components/manager/dashboard/ManagerDashboardLayout.tsx`
- `src/components/manager/dashboard/tabs/SettingsTab.tsx` (cleanup)
- `src/i18n/locales/nl.json`, `en.json`, `fr.json`
