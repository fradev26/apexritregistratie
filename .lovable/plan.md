
# Plan: Onboarding Terugkeerders en Vertaling Fix

## Probleemanalyse

### Probleem 1: Vertalingen werken niet in OnboardingStepCard
In de screenshot zijn de i18n sleutels zichtbaar (bijv. `manager.onboardingProgress.steps.company.title`) in plaats van de vertaalde tekst.

**Oorzaak**: In `OnboardingStepCard.tsx` worden `title` en `description` direct weergegeven zonder de `t()` vertaalfunctie te gebruiken:
```typescript
// Regel 57 - Huidige code:
<h4 className="font-semibold text-foreground">{title}</h4>

// Regel 62 - Huidige code:
<p className="text-sm text-muted-foreground mb-3">{description}</p>
```

### Probleem 2: Terugkerende gebruikers landen altijd op eerste tab
Wanneer een manager opnieuw inlogt na het verlaten van een onvoltooide onboarding, worden ze altijd naar de "Bedrijfsgegevens" tab geleid, zelfs als die stap al voltooid is.

**Oorzaak**: In `ManagerLayout.tsx` wordt `activeTab` altijd geïnitialiseerd op `'company'`:
```typescript
// Regel 38:
const [activeTab, setActiveTab] = useState('company');
```

---

## Oplossing

### Fix 1: Vertalingen doorvoeren in OnboardingStepCard.tsx

**Bestand**: `src/components/manager/OnboardingStepCard.tsx`

Pas de weergave van `title` en `description` aan om de `t()` functie te gebruiken:

```typescript
// Regel 57 - Nieuw:
<h4 className="font-semibold text-foreground">{t(title)}</h4>

// Regel 62 - Nieuw:
<p className="text-sm text-muted-foreground mb-3">{t(description)}</p>
```

### Fix 2: Initiële tab baseren op onboarding voortgang

**Bestand**: `src/components/manager/ManagerLayout.tsx`

Voeg een `useEffect` toe die de actieve tab instelt op de eerste onvolledige stap zodra de onboarding data geladen is:

```typescript
// Na de useOnboardingProgress hook (rond regel 84):

// Set initial tab to first incomplete step when returning to onboarding
useEffect(() => {
  if (!isLoadingOnboarding && steps.length > 0) {
    const firstIncompleteStep = steps.find(s => !s.isComplete);
    if (firstIncompleteStep) {
      setActiveTab(firstIncompleteStep.tab);
    }
  }
}, [isLoadingOnboarding, steps]);
```

**Let op**: We gebruiken een `useRef` om te voorkomen dat de tab steeds opnieuw wordt ingesteld bij elke refresh:

```typescript
// Toevoegen aan bestaande imports/state:
const hasSetInitialTab = useRef(false);

// De useEffect:
useEffect(() => {
  if (!isLoadingOnboarding && steps.length > 0 && !hasSetInitialTab.current) {
    hasSetInitialTab.current = true;
    const firstIncompleteStep = steps.find(s => !s.isComplete);
    if (firstIncompleteStep) {
      setActiveTab(firstIncompleteStep.tab);
    }
  }
}, [isLoadingOnboarding, steps]);
```

---

## Visuele Impact

```text
VOOR (Terugkerende gebruiker met voltooide stappen 1 en 2):
┌─────────────────────────────────────────────────────────────┐
│  [✓] Bedrijf  [✓] Abonnement  [3] Vloot  [ ] API           │
│       ↑                                                     │
│  ACTIEF (maar al voltooid!)                                │
└─────────────────────────────────────────────────────────────┘

NA (Zelfde gebruiker):
┌─────────────────────────────────────────────────────────────┐
│  [✓] Bedrijf  [✓] Abonnement  [3] Vloot  [ ] API           │
│                                    ↑                        │
│                               ACTIEF (eerste onvolledige)   │
└─────────────────────────────────────────────────────────────┘
```

---

## Technische Details

### Wijzigingen per bestand

| Bestand | Wijziging |
|---------|-----------|
| `src/components/manager/OnboardingStepCard.tsx` | `t(title)` en `t(description)` toevoegen op regels 57 en 62 |
| `src/components/manager/ManagerLayout.tsx` | `useRef` + `useEffect` toevoegen voor initiële tab selectie |

### Imports die toegevoegd moeten worden

**ManagerLayout.tsx**: `useRef` moet worden geïmporteerd (controleren of dit al aanwezig is).
