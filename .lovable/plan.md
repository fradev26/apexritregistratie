

## Plan: Admin Preview Toont Exacte Gebruikerservaring

### Probleem

De admin preview heeft drie tekortkomingen:
1. **Altijd onboarding getoond**: Zelfs als een bedrijf de onboarding heeft voltooid, wordt het dashboard niet getoond
2. **Abonnement onjuist**: `useSubscription` controleert het abonnement van de ingelogde admin, niet dat van het bekeken bedrijf
3. **Geen demo-indicatie**: Er is geen visuele aanduiding of een bedrijf een demo/intern account is
4. **API-gegevens**: De admin ziet de credentials, maar er is geen extra overzicht voor snelle controle

### Aanpak

#### 1. ManagerLayout: Dashboard tonen als onboarding voltooid is

**Bestand**: `src/components/manager/ManagerLayout.tsx`

Wijzig regel 242: verwijder de `!isAdminPreview` voorwaarde. In plaats daarvan toont de admin preview altijd exact wat de gebruiker ziet — als onboarding voltooid is, ziet de admin het dashboard; zo niet, de onboarding flow.

```
// WAS:
if (onboardingCompletedAt && !isDevMode && !isAdminPreview) {
// WORDT:
if (onboardingCompletedAt && !isDevMode) {
```

#### 2. Abonnementsgegevens op basis van companyId (niet admin-sessie)

**Bestand**: `src/hooks/useSubscription.ts`

Voeg een optionele `companyId` parameter toe. Wanneer meegegeven, stuurt de hook dit door naar de `check-subscription` edge function.

**Bestand**: `supabase/functions/check-subscription/index.ts`

Voeg ondersteuning toe voor een `company_id` parameter in de request body. Als meegegeven door een platform_admin, gebruik dat bedrijf in plaats van het bedrijf van de ingelogde gebruiker. Beveilig dit met een admin-rolcheck.

**Bestand**: `src/components/manager/tabs/SubscriptionTab.tsx`

Geef `companyId` door aan `useSubscription(companyId)` zodat het juiste abonnement wordt opgehaald.

#### 3. Demo/intern account badge

**Bestand**: `src/components/manager/ManagerLayout.tsx`

Haal `is_internal` op uit de company data. Als het bedrijf intern is, toon een opvallende badge "Demo Account" in de header (naast de bedrijfsnaam). Dit is zichtbaar voor zowel de admin preview als het bedrijf zelf.

#### 4. Admin Preview Banner op Dashboard

**Bestand**: `src/components/manager/dashboard/ManagerDashboardLayout.tsx`

Voeg een `isAdminPreview` prop toe. Wanneer true, toon de `AdminPreviewBanner` bovenaan het dashboard, zodat de admin altijd weet dat het om een preview gaat — ook op het dashboard.

**Bestand**: `src/components/admin/AdminCompanyOnboardingView.tsx`

Geef `isAdminPreview={true}` door aan `ManagerLayout`.

#### 5. API-credentials overzicht voor admin

**Bestand**: `src/components/manager/tabs/ApiTab.tsx`

De admin kan al credentials zien (RLS staat dit toe). Voeg een read-only modus toe wanneer `isAdminPreview` is ingeschakeld: toon de credentials, environment, status en test phase status, maar verberg bewerkingsknoppen.

### Bestanden die gewijzigd worden

| Bestand | Wijziging |
|---|---|
| `src/components/manager/ManagerLayout.tsx` | Dashboard tonen bij voltooide onboarding; `is_internal` ophalen; `isAdminPreview` doorgeven aan dashboard; demo badge |
| `src/hooks/useSubscription.ts` | Optionele `companyId` parameter |
| `supabase/functions/check-subscription/index.ts` | Admin company_id override ondersteuning |
| `src/components/manager/tabs/SubscriptionTab.tsx` | `companyId` doorgeven aan subscription hook |
| `src/components/manager/dashboard/ManagerDashboardLayout.tsx` | `isAdminPreview` prop + AdminPreviewBanner |
| `src/components/admin/AdminCompanyOnboardingView.tsx` | Geen wijzigingen nodig (geeft al `isAdminPreview` door) |

### Veiligheid

- De `check-subscription` override is beveiligd: alleen `platform_admin` rollen mogen een ander `company_id` opgeven
- API credentials zijn al beschermd door RLS (admin heeft volledige leestoegang)
- Geen gevoelige gegevens worden extra blootgesteld

