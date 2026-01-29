
# Plan: Admin Dashboard Onboarding Weergave Fixes

## Gevonden Problemen

### Probleem 1: "Stap X van 6" in plaats van "van 4"
Op regel 468 in `CompaniesTab.tsx` toont de details dialog nog steeds 6 stappen terwijl het systeem 4 stappen heeft.

### Probleem 2: Onboarding weergave toont dashboard i.p.v. onboarding
Wanneer een admin op "Bekijk Onboarding" klikt voor een bedrijf, wordt het Manager Dashboard getoond in plaats van het onboarding proces. Dit komt omdat:
1. `ManagerLayout.tsx` controleert of `onboarding_completed_at` is ingesteld
2. Als deze waarde bestaat, wordt het dashboard getoond i.p.v. de onboarding flow
3. De admin preview heeft geen bypass voor deze logica

## Oplossing

### Bestand 1: `src/components/admin/tabs/CompaniesTab.tsx`

**Wijziging:** Update "van 6" naar "van 4" op regel 468

```typescript
// Was:
<span>Stap {selectedCompany.onboarding_step || 1} van 6</span>

// Wordt:
<span>Stap {selectedCompany.onboarding_step || 1} van 4</span>
```

### Bestand 2: `src/components/manager/ManagerLayout.tsx`

**Wijziging:** Voeg `isAdminPreview` toe aan de conditie die bepaalt of het dashboard of de onboarding wordt getoond

```typescript
// Was (regel 217):
if (onboardingCompletedAt && !isDevMode) {
  return (
    <div className="animate-fade-in">
      <ManagerDashboardLayout companyId={companyId} onLogout={onLogout} />
    </div>
  );
}

// Wordt:
if (onboardingCompletedAt && !isDevMode && !isAdminPreview) {
  return (
    <div className="animate-fade-in">
      <ManagerDashboardLayout companyId={companyId} onLogout={onLogout} />
    </div>
  );
}
```

Dit zorgt ervoor dat admins altijd de onboarding flow zien wanneer ze op "Bekijk Onboarding" klikken, ongeacht de status van `onboarding_completed_at`.

## Samenvatting

| Bestand | Regel | Wijziging |
|---------|-------|-----------|
| `CompaniesTab.tsx` | 468 | "van 6" → "van 4" |
| `ManagerLayout.tsx` | 217 | Voeg `&& !isAdminPreview` toe aan conditie |

## Impact
- Geen database wijzigingen nodig
- Admin kan nu altijd de onboarding stappen bekijken voor elk bedrijf
- Correcte weergave van 4 stappen in het details dialog
