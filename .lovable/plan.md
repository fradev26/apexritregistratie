## Probleem

In admin onboarding-preview toont de Vloot-tab "Selecteer eerst een abonnement…", ook al staat Abonnement als voltooid. Oorzaak: `ManagerLayout.fetchPlanStatus` bepaalt `hasSelectedPlan` enkel via `companies.selected_plan_id` of `is_internal`. Manual (admin-granted) abonnementen vullen alleen `manual_plan_id` / `manual_status` / `subscription_source='manual'`, niet `selected_plan_id`. Resultaat: FleetTab blokkeert.

Dit raakt zowel admin preview als echte klanten die enkel een manual subscription kregen — zelfde fix, één bron van waarheid.

## Fix

Gebruik de bestaande `get_effective_subscription` RPC (één bron van waarheid, conform eerdere afspraak) in `ManagerLayout.fetchPlanStatus`. Plan = "geselecteerd" zodra `subscribed === true` (manual active, stripe active/trialing/past_due, of internal).

### Wijzigingen

**`src/components/manager/ManagerLayout.tsx`** — `fetchPlanStatus`:

```ts
const { data } = await supabase.rpc('get_effective_subscription', {
  p_company_id: companyId,
});
setHasSelectedPlan(!!(data as any)?.subscribed);
setIsLoadingPlan(false);
```

Verwijder de directe `companies.select('selected_plan_id, is_internal')` query.

`handlePlanSelected` blijft `refreshProgress()` + `setHasSelectedPlan(true)` aanroepen (optimistisch); de volgende mount/refresh haalt de RPC opnieuw.

## Scope / out of scope

- Alleen UI-unlock logica in ManagerLayout. Geen wijziging aan RLS, FleetTab, of edge functions.
- `useOnboardingProgress` (bepaalt de stap-checks bovenaan) volgt z'n eigen logica en toont Abonnement al correct als voltooid (zoals zichtbaar in screenshot), dus blijft ongemoeid.

## Acceptatie

- Admin opent onboarding-preview voor klant met manual subscription → Vloot tab toont vehicles/personnel/assignments secties i.p.v. blokkerende boodschap.
- Klanten met manual subscription (zonder Stripe) kunnen zelf ook vloot beheren.
- Stripe-flow blijft werken (RPC dekt beide bronnen).
