

# Plan: Chauffeursstap Voltooien bij Navigatie naar Toewijzingen

## Probleem

Wanneer een gebruiker op "Volgende" klikt om van de chauffeursstap naar de toewijzingenstap te gaan, wordt de onboarding voortgang niet bijgewerkt. Dit komt omdat:
1. `onStepComplete()` alleen wordt aangeroepen wanneer een chauffeur wordt toegevoegd
2. Navigatie naar de volgende stap triggert geen herberekening van de voortgang

## Oplossing

Roep `refreshProgress()` aan wanneer de gebruiker navigeert van "personnel" naar "assignments", zodat de onboarding hook de actuele status uit de database herberekent.

## Wijzigingen

### Bestand: `src/components/manager/tabs/FleetTab.tsx`

**1. Nieuwe prop toevoegen voor progress refresh:**

```typescript
interface FleetTabProps {
  companyId: string;
  hasSelectedPlan?: boolean;
  onStepComplete?: () => void;
  onNextStep?: () => void;
  showOnboardingCard?: boolean;
  step?: OnboardingStep;
  onRefreshProgress?: () => Promise<void>;  // NIEUW
}
```

**2. Update de navigatie logica in de "Next" knop:**

```typescript
<Button
  onClick={async () => {
    const currentIndex = FLEET_STEPS.findIndex(s => s.key === activeStep);
    if (currentIndex < FLEET_STEPS.length - 1) {
      // Als we van personnel naar assignments gaan, refresh de progress
      if (activeStep === 'personnel') {
        await onRefreshProgress?.();
      }
      setActiveStep(FLEET_STEPS[currentIndex + 1].key);
    }
  }}
>
```

### Bestand: `src/components/manager/ManagerLayout.tsx`

**Pass de `refreshProgress` functie door naar FleetTab:**

```typescript
<FleetTab
  companyId={companyId}
  hasSelectedPlan={true}
  showOnboardingCard={true}
  step={getStepForTab('fleet')}
  onStepComplete={refreshProgress}
  onNextStep={() => navigateToTab('api')}
  onRefreshProgress={refreshProgress}  // NIEUW
/>
```

## Navigatie Terugkeren

De huidige implementatie ondersteunt al terugnavigatie:
- De "Vorige" knop op regel 211-222 blijft ongewijzigd
- Gebruikers kunnen altijd op de sub-navigatie knoppen klikken (Voertuigen, Personeel, Toewijzingen)
- Er zijn geen blokkades op eerdere stappen

## Samenvatting

| Bestand | Wijziging |
|---------|-----------|
| `src/components/manager/tabs/FleetTab.tsx` | Nieuwe `onRefreshProgress` prop + aanroep bij navigatie |
| `src/components/manager/ManagerLayout.tsx` | Doorgeven van `refreshProgress` |

## Technische Details

- Geen database wijzigingen nodig
- De `refreshProgress()` functie berekent de volledige onboarding status opnieuw uit de database
- Dit zorgt dat de chauffeursstap als voltooid wordt gemarkeerd zodra er chauffeurs met login bestaan
- De terugnavigatie blijft volledig functioneel

