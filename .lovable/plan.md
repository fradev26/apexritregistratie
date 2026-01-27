
# Plan: Automatische Tab Navigatie bij Stap-voltooiing

## Overzicht
Wanneer een manager een onboarding stap voltooit, moet automatisch het tablad van de volgende stap geopend worden. Dit verbetert de gebruikerservaring door een vloeiende flow door het onboarding-proces.

## Huidige Situatie
- Elke tab roept `onStepComplete` aan na voltooiing (bijv. na opslaan bedrijfsgegevens, plan selectie, etc.)
- `onStepComplete` triggert `refreshProgress()` die de stappen opnieuw controleert
- Er is al een `navigateToNextTab` functie in ManagerLayout, maar deze wordt alleen handmatig aangeroepen

## Oplossing
Uitbreiden van de `useOnboardingProgress` hook met een callback systeem dat detecteert wanneer een stap net voltooid is. De ManagerLayout kan dan automatisch naar de volgende tab navigeren.

## Wijzigingen

### 1. useOnboardingProgress.ts - Stap-voltooiing detectie

De hook uitbreiden met:
- Een `onStepCompleted` callback parameter die wordt aangeroepen met de step key wanneer een stap net voltooid is
- Tracking van vorige stap-statussen om te detecteren wanneer een stap van incomplete naar complete gaat

```typescript
export function useOnboardingProgress(
  companyId: string, 
  onComplete?: () => void,
  onStepCompleted?: (stepKey: string) => void  // Nieuwe parameter
): OnboardingProgress
```

De logica:
1. Bij elke `checkStepCompletion` call, vergelijk nieuwe status met vorige
2. Als een stap van `false` naar `true` gaat, roep `onStepCompleted(step.key)` aan
3. Gebruik een ref om de vorige statussen bij te houden

### 2. ManagerLayout.tsx - Automatische navigatie

- Pas de `useOnboardingProgress` aanroep aan met een `onStepCompleted` callback
- De callback navigeert automatisch naar de volgende tab wanneer een stap voltooid wordt

```typescript
const handleStepCompleted = useCallback((stepKey: string) => {
  // Kleine delay voor smooth UX
  setTimeout(() => {
    navigateToNextTab(stepKey);
  }, 500);
}, []);

const { 
  steps, 
  currentStep, 
  isComplete, 
  tourDismissed, 
  isLoading: isLoadingOnboarding,
  refreshProgress,
  dismissTour 
} = useOnboardingProgress(companyId, handleOnboardingComplete, handleStepCompleted);
```

## Tab Navigatie Flow

```text
┌─────────────────────────────────────────────────────────────────┐
│  Gebruiker vult bedrijfsgegevens in → Klik "Opslaan"           │
│                        │                                        │
│                        ▼                                        │
│  CompanyTab: onStepComplete() → refreshProgress()               │
│                        │                                        │
│                        ▼                                        │
│  useOnboardingProgress: detecteert step1 = true                │
│  ├── Was step1 al complete? → Nee                               │
│  └── Roep onStepCompleted('company') aan                       │
│                        │                                        │
│                        ▼                                        │
│  ManagerLayout: handleStepCompleted('company')                  │
│  └── setTimeout(500ms) → setActiveTab('subscription')          │
└─────────────────────────────────────────────────────────────────┘
```

## Bestanden die worden gewijzigd

| Bestand | Wijziging |
|---------|-----------|
| `src/hooks/useOnboardingProgress.ts` | Toevoegen `onStepCompleted` callback met detectie logica |
| `src/components/manager/ManagerLayout.tsx` | Implementeren `handleStepCompleted` callback voor auto-navigatie |

## Technische Details

### Detectie Logica (useOnboardingProgress.ts)
```typescript
// Nieuwe ref om vorige statussen bij te houden
const previousStepStatuses = useRef<Record<string, boolean>>({});

// In checkStepCompletion, na het bepalen van completionStatus:
const newSteps = ONBOARDING_STEPS.map((s, i) => ({
  ...s,
  isComplete: completionStatus[i],
}));

// Detecteer nieuw voltooide stappen
newSteps.forEach((step) => {
  const wasComplete = previousStepStatuses.current[step.key] ?? false;
  if (step.isComplete && !wasComplete) {
    onStepCompleted?.(step.key);
  }
});

// Update vorige statussen
previousStepStatuses.current = Object.fromEntries(
  newSteps.map(s => [s.key, s.isComplete])
);
```

### Navigatie Mapping (ManagerLayout.tsx)
```typescript
// De bestaande navigateToNextTab functie werkt al correct:
const navigateToNextTab = (currentTab: string) => {
  const tabOrder = ['company', 'subscription', 'fleet', 'api'];
  const currentIndex = tabOrder.indexOf(currentTab);
  if (currentIndex < tabOrder.length - 1) {
    setActiveTab(tabOrder[currentIndex + 1]);
  }
};
```

## UX Overwegingen

- **500ms delay**: Kleine vertraging zodat de gebruiker ziet dat de actie succesvol was voordat de navigatie plaatsvindt
- **Toast feedback**: De bestaande toast notificaties blijven behouden
- **Geen dubbele navigatie**: De ref voorkomt dat dezelfde stap meerdere keren als "nieuw voltooid" wordt gedetecteerd
- **API stap**: Als laatste stap is er geen navigatie nodig - de completion modal verschijnt in plaats daarvan
