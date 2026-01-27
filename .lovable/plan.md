
# 7-Daagse Trial Integratie met Stripe

## Overzicht

De 7-daagse gratis proefperiode moet volledig via Stripe worden afgehandeld. Dit betekent:

1. **Bij registratie**: Automatisch een Stripe subscription aanmaken met 7 dagen trial
2. **Tijdens trial**: Gebruiker heeft volledige toegang (subscribed = true, status = "trialing")
3. **Na trial**: Automatische betaling via eerder opgegeven betalingsmethode, of abonnement geannuleerd als geen betalingsmethode

---

## Huidige Situatie

- `create-checkout` maakt een Stripe checkout sessie ZONDER trial
- `check-subscription` controleert alleen op `status: "active"`, niet op `status: "trialing"`
- Webhook handler verwerkt al `"trialing"` status correct (lijn 177)
- Er is geen automatische subscription bij registratie

---

## Aanpak: Trial bij Checkout

De meest robuuste aanpak is om een 7-daagse trial toe te voegen aan de Stripe checkout sessie. Dit betekent:

1. Gebruiker registreert → komt in dashboard
2. Gebruiker selecteert plan → gaat naar Stripe Checkout
3. Stripe Checkout vraagt betalingsmethode, maar belast pas na 7 dagen
4. Gebruiker heeft direct toegang tijdens trial periode

### Voordelen
- Stripe beheert de volledige trial lifecycle
- Automatische conversie na trial
- Duidelijke communicatie naar klant
- Geen custom trial logica nodig

---

## Technische Wijzigingen

### 1. Edge Function: `create-checkout/index.ts`

Toevoegen van `trial_period_days: 7` aan de checkout session:

```typescript
const session = await stripe.checkout.sessions.create({
  customer: customerId,
  customer_email: customerId ? undefined : user.email,
  line_items: [
    {
      price: tier.price_id,
      quantity: vehicleCount,
    },
  ],
  mode: "subscription",
  subscription_data: {
    trial_period_days: 7, // ← NIEUW: 7 dagen gratis trial
    metadata: {
      company_id: companyId,
      vehicle_count: vehicleCount.toString(),
      billing_cycle: billingCycle,
    },
  },
  payment_method_collection: 'always', // Betalingsmethode verplicht
  success_url: `${origin}/manager?payment=success&session_id={CHECKOUT_SESSION_ID}`,
  cancel_url: `${origin}/manager?payment=canceled`,
  metadata: {
    company_id: companyId,
    vehicle_count: vehicleCount.toString(),
    tier_name: tier.name,
    billing_cycle: billingCycle,
  },
});
```

### 2. Edge Function: `check-subscription/index.ts`

Uitbreiden om ook `trialing` subscriptions te herkennen en trial informatie terug te geven:

```typescript
// Huidige code: zoekt alleen op "active"
const subscriptions = await stripe.subscriptions.list({
  customer: customerId,
  status: "active", // ← WIJZIGEN naar beide statussen
  limit: 1,
});

// Nieuwe code: zoekt op "active" EN "trialing"
const activeSubscriptions = await stripe.subscriptions.list({
  customer: customerId,
  limit: 10,
});

// Filter naar active of trialing
const validSubscription = activeSubscriptions.data.find(
  sub => sub.status === 'active' || sub.status === 'trialing'
);
```

Toevoegen aan response:
```typescript
return new Response(JSON.stringify({
  subscribed: !!validSubscription,
  is_trialing: validSubscription?.status === 'trialing', // ← NIEUW
  trial_end: validSubscription?.trial_end 
    ? new Date(validSubscription.trial_end * 1000).toISOString() 
    : null, // ← NIEUW
  product_id: productId,
  tier_name: tierName,
  vehicle_count: vehicleCount,
  subscription_id: subscriptionId,
  subscription_end: subscriptionEnd,
  is_internal: false,
  is_admin: false
}), ...);
```

### 3. Frontend Hook: `useSubscription.ts`

Uitbreiden met trial status:

```typescript
interface SubscriptionState {
  isLoading: boolean;
  subscribed: boolean;
  isTrialing: boolean;      // ← NIEUW
  trialEnd: string | null;  // ← NIEUW
  tierName: string | null;
  vehicleCount: number | null;
  subscriptionEnd: string | null;
  subscriptionId: string | null;
  isInternal: boolean;
  isAdmin: boolean;
}
```

### 4. Frontend: `SubscriptionTab.tsx`

Trial status visueel weergeven:

```text
┌─────────────────────────────────────────────────────┐
│  🎁 Proefperiode Actief                             │
│  ─────────────────────────────────────────────────  │
│                                                     │
│  Plan: Starter             Voertuigen: 3            │
│                                                     │
│  ⏰ Uw trial eindigt op: 3 februari 2025            │
│     Na de trial wordt uw eerste factuur verstuurd   │
│                                                     │
│  [ Abonnement beheren ]  [ Status vernieuwen ]      │
└─────────────────────────────────────────────────────┘
```

### 5. i18n Updates

Nieuwe vertalingen toevoegen:

```json
{
  "manager.subscription.trialActive": "Proefperiode Actief",
  "manager.subscription.trialEnds": "Uw trial eindigt op",
  "manager.subscription.trialInfo": "Na de proefperiode wordt uw eerste factuur automatisch verstuurd.",
  "manager.subscription.trialDaysRemaining": "Nog {{days}} dagen over"
}
```

---

## Stripe Webhook Updates

De bestaande webhook handler (`stripe-webhook/index.ts`) verwerkt al correct de `"trialing"` status op lijn 177:

```typescript
if (subscription.status === "active" || subscription.status === "trialing") {
  updateData.status = "active";
  // ...
}
```

Aanvulling nodig voor trial-specifieke emails:

### Nieuwe Email Templates

1. **Trial Start Email** - Wanneer subscription met trial wordt aangemaakt:
   - Welkomstbericht
   - Trial einddatum
   - Uitleg over automatische betaling
   - Link naar dashboard

2. **Trial Ending Soon Email** (3 dagen voor einde) - Via webhook `customer.subscription.trial_will_end`:
   - Herinnering dat trial bijna eindigt
   - Eerste factuur info
   - CTA om betalingsmethode te controleren

---

## Database Updates

Geen database wijzigingen nodig. De trial status wordt volledig door Stripe beheerd. De bestaande `status = 'active'` in de companies tabel werkt voor zowel trial als betaalde subscriptions.

---

## Bestanden Te Wijzigen

| Bestand | Wijzigingen |
|---------|-------------|
| `supabase/functions/create-checkout/index.ts` | `trial_period_days: 7` toevoegen |
| `supabase/functions/check-subscription/index.ts` | Trialing status herkennen + teruggeven |
| `supabase/functions/stripe-webhook/index.ts` | Trial emails + trial_will_end event handler |
| `src/hooks/useSubscription.ts` | Trial state properties toevoegen |
| `src/components/manager/tabs/SubscriptionTab.tsx` | Trial UI weergeven |
| `src/i18n/locales/nl.json` | Trial vertalingen |
| `src/i18n/locales/en.json` | Trial vertalingen |
| `src/i18n/locales/fr.json` | Trial vertalingen |

---

## Flow Diagram

```text
REGISTRATIE               CHECKOUT                  TRIAL PERIODE              BETALING
    │                         │                           │                        │
    ▼                         ▼                           ▼                        ▼
┌─────────┐              ┌─────────┐               ┌────────────┐           ┌───────────┐
│ Manager │──────────────│ Stripe  │──────────────│ Subscribed │───────────│ Eerste    │
│ account │  Kies plan   │Checkout │  7 dagen     │ (trialing) │  Dag 8    │ betaling  │
│ gemaakt │              │ + trial │  gratis      │            │           │           │
└─────────┘              └─────────┘               └────────────┘           └───────────┘
                              │                           │
                              │                           │ Dag 4
                              │                           ▼
                              │                    ┌────────────┐
                              │                    │ Herinnering│
                              │                    │ email      │
                              │                    └────────────┘
```

---

## Voordelen van deze Aanpak

1. **Zero custom trial logic** - Stripe beheert alles
2. **Automatische conversie** - Geen manuele actie nodig
3. **Betalingszekerheid** - Kaart wordt bij checkout gevalideerd
4. **Transparant voor klant** - Duidelijke communicatie over trial einddatum
5. **Consistente ervaring** - Zelfde checkout flow, met trial bonus
