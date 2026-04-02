

## Plan: Gekozen pakket tonen bij demo/interne accounts in admin preview

### Probleem
Bij interne/demo accounts toont de SubscriptionTab alleen de "Internal Account - Unlimited" kaart. De admin preview toont niet welk pakket het bedrijf oorspronkelijk heeft gekozen (`selected_plan_id` / `estimated_vehicles`).

### Oplossing
Wanneer `isAdminPreview && isInternal`, toon naast de bestaande "Internal Account" kaart óók een read-only overzicht van het gekozen pakket (als `selectedPlanId` beschikbaar is).

### Wijziging

**`src/components/manager/tabs/SubscriptionTab.tsx`** (regels 274-292)

Na de bestaande Internal Account kaart, voeg een extra kaart toe wanneer `isAdminPreview && selectedPlanId`:
- Toont het gekozen plan (naam, prijs/voertuig), aantal voertuigen, en berekende maandkosten incl. BTW
- Hergebruikt exact dezelfde read-only layout als de bestaande admin preview kaart (regels 416-477)
- Badge "Demo Account" in plaats van "Wacht op betaling"

Dit vereist het verplaatsen van de `isAdminPreview && selectedPlanId` check zodat deze ook triggert binnen de `isInternal` branch, of het toevoegen van een aparte sectie na de Internal Account kaart.

