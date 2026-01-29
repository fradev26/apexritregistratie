
# Plan: Onboarding Voortgang Synchronisatie

## Analyse van de Huidige Situatie

De onboarding voortgang is **al persistent** in de database. Alle onderliggende data wordt opgeslagen:
- Bedrijfsgegevens (companies tabel)
- Abonnementen (via Stripe)
- Voertuigen en chauffeurs (vehicles/drivers tabellen)
- API credentials (company_api_credentials tabel)

De `useOnboardingProgress` hook berekent de voltooiing van elke stap uit deze data. Terugkerende gebruikers worden al automatisch naar hun eerste incomplete stap geleid.

**Wat nog verbeterd kan worden:**

## Wijzigingen

### 1. Synchroniseer `onboarding_step` met werkelijke voortgang

De `onboarding_step` kolom in de database wordt momenteel niet gebruikt. We synchroniseren deze zodat:
- Admins een accuraat overzicht hebben in het CompaniesTab
- Externe systemen/rapportages kunnen zien in welke stap een bedrijf zit

**Bestand:** `src/hooks/useOnboardingProgress.ts`

```typescript
// Na het berekenen van completion status, update onboarding_step in database
const newCurrentStep = completionStatus.findIndex(c => !c) + 1 || 4;

// Sync to database (fire and forget, don't block UI)
supabase
  .from('companies')
  .update({ onboarding_step: newCurrentStep })
  .eq('id', companyId)
  .then(() => {
    console.log('Onboarding step synced:', newCurrentStep);
  });
```

### 2. Fix Admin Dashboard weergave (4 stappen i.p.v. 6)

Het admin dashboard toont nog "Stap X/6" terwijl we nu 4 stappen hebben.

**Bestand:** `src/components/admin/tabs/CompaniesTab.tsx`

```typescript
// Update van 6 naar 4 stappen
const getOnboardingProgress = (company: Company) => {
  if (company.onboarding_completed_at) return 100;
  return Math.round(((company.onboarding_step || 1) / 4) * 100);
};

// Update weergave
<span>Stap {company.onboarding_step || 1} van 4</span>
```

### 3. Voeg "Welkom terug" indicator toe voor terugkerende gebruikers

Toon een vriendelijke melding aan gebruikers die terugkeren naar een incomplete onboarding.

**Bestand:** `src/components/manager/ManagerLayout.tsx`

```typescript
// State voor welkom terug notificatie
const [showWelcomeBack, setShowWelcomeBack] = useState(false);

// Detecteer terugkerende gebruiker
useEffect(() => {
  if (!isLoadingOnboarding && steps.length > 0) {
    const hasAnyProgress = steps.some(s => s.isComplete);
    const isIncomplete = !steps.slice(0, 3).every(s => s.isComplete);
    
    if (hasAnyProgress && isIncomplete) {
      setShowWelcomeBack(true);
      // Auto-hide na 5 seconden
      setTimeout(() => setShowWelcomeBack(false), 5000);
    }
  }
}, [isLoadingOnboarding, steps]);
```

**Nieuwe component:** Toast notificatie met bericht zoals "Welkom terug! U was bezig met stap 2: Abonnement"

## Samenvatting van Bestanden

| Bestand | Wijziging |
|---------|-----------|
| `src/hooks/useOnboardingProgress.ts` | Sync `onboarding_step` naar database |
| `src/components/admin/tabs/CompaniesTab.tsx` | Fix 4-stappen weergave |
| `src/components/manager/ManagerLayout.tsx` | "Welkom terug" logica |
| `src/i18n/locales/*.json` | Nieuwe vertalingen |

## Technische Details

- De `onboarding_step` synchronisatie is "fire and forget" - geen wachten op resultaat
- De huidige redirect naar incomplete stap blijft behouden (regels 90-98 in ManagerLayout)
- Geen database migratie nodig - de kolom bestaat al
