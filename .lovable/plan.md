# SEPA-mandaat verplicht maken in onboarding

Doel: na inloggen moet een manager eerst zijn SEPA-mandaat activeren. Zolang er geen actief mandaat is, worden er geen `manual_invoices` naar Billit/Peppol verstuurd.

## 1. Nieuwe onboarding-stap "billing"

`src/hooks/useOnboardingProgress.ts` — 5e stap toevoegen tussen `subscription` en `fleet`:

```ts
{ id: 3, key: 'billing', title: '…steps.billing.title',
  description: '…steps.billing.description', tab: 'billing' }
```

Stap is `isComplete = true` zodra `sepa_mandates` rij bestaat met `status='active'` voor de company (of `is_internal=true` → skip). Query wordt toegevoegd aan de bestaande `OnboardingStatusResult`:
- DB-functie `get_company_onboarding_status` uitbreiden met `has_sepa_mandate boolean`.
- Mapping naar `billing` step: `is_internal || has_sepa_mandate`.

## 2. Nieuwe view 'billing' in dashboard

`ManagerDashboardLayout.tsx` switch-case `'billing'`:

```tsx
case 'billing':
  return (
    <div className="space-y-6 max-w-3xl">
      <h2 className="text-2xl font-bold">{t('manager.layout.menu.billing')}</h2>
      <SepaMandateCard companyId={companyId}
        defaultCompanyName={companyName}
        source="apex_onboarding_ui" />
    </div>
  );
```

Sidebar-item "Domiciliëring" toevoegen en in `VALID_VIEWS` opnemen. `SettingsTab` houdt dezelfde kaart als shortcut.

## 3. Onboarding-banner / lock

`OnboardingActivationBanner` of `LifecycleHealthBanners` krijgt een nieuwe variant "mandate_missing" die toont:
- Titel: "Activeer je SEPA-mandaat"
- CTA → `setActiveView('billing')`
- Verschijnt zodra subscription actief is **en** er geen actief mandaat bestaat.
- Verdwijnt zodra mandaat actief is.

Bij eerste login na subscription-activering opent automatisch view `billing` (in de bestaande logica die naar `api` redirect, voorrang geven aan ontbrekend mandaat).

## 4. Server-side gate op facturatie

`supabase/functions/send-manual-invoice-to-billit/index.ts`:
- Vóór de `assert_billing_complete` check: laad actief mandaat. Als ontbreekt **én** `payment_method='sepa_direct_debit'` is verwacht (default voor nieuwe companies, zie 5), markeer invoice als `billit_status='blocked'`, `billit_last_error='SEPA-mandaat ontbreekt'` en stop. Geen Billit-call.
- Wanneer mandaat aanwezig: ongewijzigd (we koppelen `MandateReference` automatisch via bestaande code).

Edge case: bestaande klanten zonder mandaat die `payment_method='manual'` willen blijven gebruiken → blijven werken; gate triggert enkel op `sepa_direct_debit`.

## 5. Default payment_method

Migratie:
- `companies` krijgt `default_payment_method TEXT NOT NULL DEFAULT 'sepa_direct_debit'`.
- Nieuwe `manual_invoices` rijen kopiëren dit van companies via trigger `set_invoice_payment_method_default` (BEFORE INSERT) — bestaande rijen ongemoeid.
- Bestaande companies blijven `manual` als ze geen mandaat hebben (UPDATE bij migratie zet `default_payment_method='manual'` wanneer er nog geen mandaat is op deploy-moment).

## 6. UI: completion in SepaMandateCard

Na succesvolle activering wordt `onComplete` prop aangeroepen → in onboarding-context navigeren we automatisch door naar de volgende stap (`fleet`). In settings-context geen navigatie.

## 7. i18n (NL/EN/FR)

Nieuwe keys:
- `manager.onboardingProgress.steps.billing.{title,description}`
- `manager.layout.menu.billing`
- `manager.healthBanners.mandateMissing.{title,description,cta}`
- `manager.sepaMandate.errors.blocked` (server-error mapping in UI bij gefaalde verzending)

## 8. Tests

- Unit: `useOnboardingProgress` met `has_sepa_mandate=false/true` → stap-status klopt.
- Edge function: nieuwe Deno-test in `send-manual-invoice-to-billit/idempotency_test.ts` of nieuwe `mandate_gate_test.ts` → bij `payment_method='sepa_direct_debit'` zonder actief mandaat: 0 fetch-calls, status `blocked`.
- Bestaande idempotency-tests blijven groen.

## 9. Rollout

1. Migratie: kolom `companies.default_payment_method`, trigger, uitbreiding `get_company_onboarding_status`.
2. Edge function gate + tests.
3. `useOnboardingProgress` + nieuwe view + sidebar item + i18n.
4. Banner-variant `mandate_missing` + auto-redirect.
5. `SepaMandateCard` `onComplete` callback.

## Open vragen

1. **Bestaande betalende klanten** zonder mandaat: bij deploy hard verplichten (banner + invoice-blok) of soft (alleen banner, facturen blijven werken via `payment_method='manual'`)? Voorstel: soft voor reeds-actieve subscriptions, hard voor nieuwe onboarding.
2. Moet de manager kunnen kiezen tussen "later betalen" en "domiciliëring" tijdens onboarding (huidige `SepaMandateCard` toggle), of dwingen we domiciliëring af zonder opt-out? Jouw vorige prompt suggereerde een toggle met aanbeveling — bevestig.
