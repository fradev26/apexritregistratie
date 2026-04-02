

## Fix: SettingsTab toont abonnement van gepreviewde manager

### Probleem
In `src/components/manager/dashboard/tabs/SettingsTab.tsx` regel 38 wordt `useSubscription()` aangeroepen zonder `companyId`. Hierdoor toont het de abonnementsgegevens van de ingelogde admin in plaats van het bekeken bedrijf.

### Oplossing
Geef `companyId` door aan `useSubscription(companyId)` op regel 38. De hook en edge function ondersteunen dit al (eerder geïmplementeerd).

### Wijziging

**Bestand**: `src/components/manager/dashboard/tabs/SettingsTab.tsx`

Regel 38 wijzigen van:
```typescript
const { subscribed, tierName, vehicleCount, subscriptionEnd, openCustomerPortal, isLoading } = useSubscription();
```
naar:
```typescript
const { subscribed, tierName, vehicleCount, subscriptionEnd, openCustomerPortal, isLoading } = useSubscription(companyId);
```

Eén regel, één bestand.

