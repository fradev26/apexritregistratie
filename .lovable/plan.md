## Doel

Verwijder de "Hoeveel voertuigen heeft u?"-slider uit de onboarding/abonnement-flow. Klanten kiezen direct een pakket door op een kaart te klikken.

## Probleem met simpel verwijderen

De slider bepaalde nu zowel het **geselecteerde plan** als de **vehicle_count** (gebruikt voor de prijsberekening en doorgestuurd naar `activate_manual_subscription`). Zonder count weten we niet wat we moeten factureren voor Team (2–5), Professional (6–10) en Enterprise (11+).

## Voorgestelde aanpak

### 1. `src/components/manager/tabs/SubscriptionTab.tsx`
- Verwijder het hele Slider-blok (regels ~340–358) en de `Slider`-import.
- Maak de plan-kaarten klikbaar (`onClick` → `setSelectedPlanId(plan.id)`); verwijder de afgeleide `getSelectedPlan()` via vehicleCount en gebruik state.
- Default `vehicleCount = selectedPlan.min_vehicles` zodra een plan gekozen wordt.
- Onder de geselecteerde kaart (of in het totaal-blok) toon een compacte **number stepper** "Aantal voertuigen", begrensd door `min_vehicles`/`max_vehicles` van het gekozen plan:
  - Starter (1–1): input verborgen / disabled op 1.
  - Team (2–5), Professional (6–10): stepper binnen bereik.
  - Enterprise (11+): stepper met min 11, geen max.
- Hover/focus states op kaarten (cursor-pointer, ring bij selected, geen `opacity-60` meer op niet-geselecteerde – of houden voor visuele hint).
- Totaalberekening en `activate_manual_subscription`-call blijven ongewijzigd, gebruiken nieuwe state.

### 2. `src/components/manager/PricingPlanSelector.tsx`
Zelfde behandeling (dit is de losse onboarding-variant). Slider eruit, kaarten klikbaar, stepper voor count binnen tier-bereik.

### 3. i18n
Sleutel `manager.pricing.howManyVehicles` blijft bruikbaar als label boven de stepper. Geen nieuwe vertalingen nodig tenzij we de stepper anders willen labelen (bv. "Exact aantal voertuigen").

### 4. Niet aanraken
- DB-schema, RPC `activate_manual_subscription`, MRR-berekening — die werken al op `vehicle_count`.
- Admin Companies-tab.

## Open vraag (optioneel)
Voor **Starter** kunnen we het count-veld helemaal verbergen (altijd 1). Voor **Enterprise** is een vrije input nodig. Akkoord met deze gedraging, of wil je ook bij Team/Professional alleen het minimum gebruiken zonder stepper?
