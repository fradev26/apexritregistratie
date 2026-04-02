

## Plan: Gekozen pakket tonen in admin preview

### Probleem
In de admin preview toont de SubscriptionTab altijd de pricing selector (kies een plan), ook wanneer het bedrijf al een plan heeft gekozen maar nog geen actief Stripe-abonnement heeft. De admin moet het gekozen pakket zien, niet de keuzewizard.

### Oplossing
Geef `isAdminPreview` door aan `SubscriptionTab` en toon bij admin preview een read-only weergave van het gekozen plan (uit `selected_plan_id` en `estimated_vehicles` in de companies tabel) wanneer er geen actief Stripe-abonnement is maar wel een plankeuze is opgeslagen.

### Wijzigingen

**1. `src/components/manager/ManagerLayout.tsx`** (regel 332-340)
- Voeg `isAdminPreview={isAdminPreview}` toe aan de `SubscriptionTab` props.

**2. `src/components/manager/tabs/SubscriptionTab.tsx`**
- Voeg `isAdminPreview?: boolean` toe aan de interface.
- Fetch `selected_plan_id` naast `estimated_vehicles` bij het laden.
- Wanneer `isAdminPreview && !subscribed && !isInternal && selectedPlanId`: toon een read-only kaart met het gekozen plan, aantal voertuigen en berekende kosten (i.p.v. de interactieve pricing selector met checkout-knop).
- Bij demo-accounts (isInternal): de bestaande "Internal Account" weergave blijft zoals die is.

### Read-only weergave bevat
- Gekozen tier naam en prijs per voertuig
- Aantal voertuigen (uit `estimated_vehicles`)
- Berekende maandelijkse kosten
- Een "Nog geen actief abonnement" indicatie als er geen Stripe subscription is
- Geen slider, geen checkout-knop

