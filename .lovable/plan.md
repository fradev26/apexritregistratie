## Probleem

Na een geslaagde Stripe-betaling blijft stap 3 "Abonnement" zonder vinkje staan, ook al is de betaling verwerkt.

**Oorzaak (geverifieerd in DB + logs)**: Bedrijf `d7d8b9b0…` heeft na betaling:
- `companies.stripe_subscription_id = sub_1Tl…` en `billing_activated_at` ingevuld ✓
- `companies.lifecycle_state = 'onboarding_free'` ✗ (had `active_paid_subscription` moeten worden)
- `subscriptions`-tabel: 0 rijen ✗

De gedeelde `stripeSync.ts` roept de RPC `apply_stripe_subscription` aan, maar die RPC zet enkel billing-metadata op `companies`. Hij **transitioneert de lifecycle niet** en schrijft **geen rij in `public.subscriptions`**. Daardoor:

- `useOnboardingProgress` (stap 3 controleert `subscriptions.status='active'`) ziet niets → geen vinkje.
- `useSubscription` (afhankelijk van `lifecycle_state='active_paid_subscription'`) blijft `subscribed=false`.
- Polling in `ManagerLayout` na de redirect loopt 30 s, eindigt in "Activatie duurt iets langer…".

## Oplossing

### 1. DB-migratie — `apply_stripe_subscription` uitbreiden

In dezelfde RPC, na de bestaande UPDATE op `companies`:

- Wanneer `_patch->>'subscription_status'` in `('active','trialing')` zit: zet ook
  `lifecycle_state = 'active_paid_subscription'`, `payment_status = 'ok'`, `billing_blocker_reason = NULL`, `subscription_source = COALESCE(subscription_source,'stripe')`.
- Wanneer status `past_due` is: `payment_status = 'past_due'` (lifecycle ongemoeid).
- Wanneer status `canceled`/`unpaid`: `lifecycle_state = 'cancelled'`.
- Upsert een rij in `public.subscriptions` met `(company_id, plan_id resolved via billing_plan_name → pricing_plans.name, vehicle_count, billing_cycle, status='active', stripe_subscription_id, started_at)` zodat de bestaande UI (incl. `useOnboardingProgress` stap 3) ook werkt voor Stripe-klanten. `ON CONFLICT (stripe_subscription_id)` doet update.
- Klein toegevoegd veld nodig op `subscriptions.stripe_subscription_id` (unique index als die nog niet bestaat — checken en toevoegen).

### 2. Frontend — `useOnboardingProgress.ts`

Stap 3 ook complete maken als `companies.lifecycle_state = 'active_paid_subscription'` (extra OR), zodat we niet afhankelijk zijn van de subscriptions-rij voor zowel Billit als Stripe.

### 3. Auto-doorschakelen naar Vloot na activatie

In `ManagerLayout.tsx` (de `verifyAndPoll`-handler): wanneer `activated === true`, na `refreshProgress()`:

```ts
setActiveTab('fleet');
```

De tab "Abonnement" blijft zichtbaar/clickbaar in de sidebar — gebruikers kunnen er handmatig naar terugkeren om aanpassingen (plan/aantal voertuigen wijzigen) te doen. Geen extra logica nodig; alle tabs zijn al altijd bereikbaar via de sidebar.

### 4. (Geen UI-werk verder)

Geen wijzigingen aan Billit-flow, geen wijzigingen aan webhook-flow zelf (die gebruikt al dezelfde `syncSubscription` → krijgt de fix automatisch). Geen wijziging aan visuele copy.

## Bestanden

- **Nieuw**: `supabase/migrations/<timestamp>_apply_stripe_subscription_activate_lifecycle.sql`
- **Edit**: `src/hooks/useOnboardingProgress.ts` (extra OR-check op lifecycle_state)
- **Edit**: `src/components/manager/ManagerLayout.tsx` (`setActiveTab('fleet')` na succesvolle activatie)

## Acceptatiecriteria

- Voor het bestaande bedrijf met `sub_1TlvP7…`: na opnieuw triggeren van `verify-checkout-session` (of door re-run van de webhook) wordt lifecycle `active_paid_subscription`, verschijnt een rij in `subscriptions`, en krijgt stap 3 een vinkje zonder pagina-refresh.
- Na een nieuwe geslaagde Stripe-checkout: binnen ~10 s vinkje op "Abonnement", tab springt automatisch naar "Vloot", succes-toast verschijnt.
- Klant kan via de sidebar terug naar "Abonnement" en aanpassingen doen — geen redirect-loops.
- Billit-flow blijft ongewijzigd werken (RPC `activate_company_subscription` blijft de bron voor handmatige activatie).