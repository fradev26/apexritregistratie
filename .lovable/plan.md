
# Plan: Admin Super-Access & Manager Onboarding View Mode

## Overzicht
Dit plan implementeert drie gerelateerde functionaliteiten:
1. **Admins zonder abonnement**: Platform admins hoeven geen Stripe abonnement te hebben
2. **Admin super-access**: Admins kunnen alle pagina's bekijken (driver, manager, admin)
3. **Manager onboarding toggle**: Admins kunnen het manager onboarding-proces bekijken via een toggle in het admin dashboard

---

## Architectuur

```text
┌─────────────────────────────────────────────────────────────────┐
│                     ProtectedRoute                               │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │ requiredRoles: ['driver']                                   ││
│  │                                                              ││
│  │  platform_admin?  ────YES────> Toegang (super-access)       ││
│  │        │                                                     ││
│  │        NO                                                    ││
│  │        ↓                                                     ││
│  │  role in requiredRoles? ──YES──> Toegang                    ││
│  │        │                                                     ││
│  │        NO                                                    ││
│  │        ↓                                                     ││
│  │  AccessDenied                                                ││
│  └─────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────┘
```

---

## Wijzigingen

### 1. ProtectedRoute.tsx - Admin Super-Access

**Bestand**: `src/components/ProtectedRoute.tsx`

De `ProtectedRoute` component wordt aangepast zodat gebruikers met de rol `platform_admin` automatisch toegang krijgen tot alle beschermde routes, ongeacht de `requiredRoles`.

**Huidige logica**:
```typescript
if (!role || !requiredRoles.includes(role)) {
  return <AccessDenied ... />
}
```

**Nieuwe logica**:
```typescript
// Platform admins have super-access to all routes
const hasAccess = role === 'platform_admin' || (role && requiredRoles.includes(role));

if (!hasAccess) {
  return <AccessDenied ... />
}
```

---

### 2. check-subscription Edge Function - Admin Bypass

**Bestand**: `supabase/functions/check-subscription/index.ts`

De subscription check wordt aangepast om platform admins te herkennen en hen een "unlimited" status te geven zonder Stripe-verificatie.

**Nieuwe logica** (toe te voegen na user authenticatie):
```typescript
// Check if user is a platform admin (they don't need subscriptions)
const { data: adminRole } = await supabaseClient
  .from('user_roles')
  .select('role')
  .eq('user_id', user.id)
  .eq('role', 'platform_admin')
  .maybeSingle();

if (adminRole) {
  logStep("Platform admin detected - returning unlimited access", { email: user.email });
  return new Response(JSON.stringify({
    subscribed: true,
    tier_name: "Admin",
    vehicle_count: null,
    subscription_end: null,
    subscription_id: null,
    product_id: null,
    is_admin: true
  }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status: 200,
  });
}
```

---

### 3. DriverApp.tsx - Admin Company Context

**Bestand**: `src/pages/DriverApp.tsx`

Wanneer een admin de driver pagina bekijkt, moet er een speciale "preview mode" zijn. De admin heeft geen eigen driver record, dus we tonen mock data of een preview indicator.

**Nieuwe logica**:
- Detecteer of de huidige gebruiker een `platform_admin` is
- Toon een preview banner
- Gebruik demo/mock data voor de driver interface

---

### 4. ManagerDashboard.tsx - Admin Preview Mode

**Bestand**: `src/pages/ManagerDashboard.tsx`

Wanneer een admin de manager pagina bekijkt, moet de interface werken met een preview/demo mode.

**Nieuwe logica**:
- Detecteer of de huidige gebruiker een `platform_admin` is zonder een bijbehorende `companyId`
- Toon een dropdown/selector om een bedrijf te kiezen om te bekijken
- Of toon een preview mode indicator

---

### 5. Admin Dashboard - Manager Onboarding Toggle

**Bestand**: `src/components/admin/tabs/CompaniesTab.tsx`

Een nieuwe toggle switch wordt toegevoegd waarmee admins het manager onboarding-proces kunnen bekijken.

**UI Toevoegingen**:
- Toggle switch in de company details dialog: "Bekijk Onboarding"
- Wanneer ingeschakeld, opent de ManagerLayout component in onboarding mode voor dat specifieke bedrijf
- Of een nieuwe modal/view die de ManagerLayout rendert

---

### 6. Nieuwe Component: AdminPreviewBanner

**Nieuw bestand**: `src/components/admin/AdminPreviewBanner.tsx`

Een banner component die wordt getoond wanneer een admin een andere pagina bekijkt:

```typescript
interface AdminPreviewBannerProps {
  viewingAs: 'driver' | 'manager';
  companyName?: string;
  onExitPreview: () => void;
}
```

De banner toont:
- "Voorbeeld weergave als [Driver/Manager]"
- Bedrijfsnaam indien van toepassing
- "Terug naar Admin" knop

---

### 7. Nieuwe Component: AdminCompanyOnboardingView

**Nieuw bestand**: `src/components/admin/AdminCompanyOnboardingView.tsx`

Een dialog/modal component die de manager onboarding flow toont voor een geselecteerd bedrijf:

```typescript
interface AdminCompanyOnboardingViewProps {
  company: Company;
  open: boolean;
  onClose: () => void;
}
```

Dit component:
- Rendert de ManagerLayout in een fullscreen dialog
- Toont de AdminPreviewBanner bovenaan
- Stelt `companyId` in op het geselecteerde bedrijf

---

## Bestanden die worden aangemaakt

| Bestand | Beschrijving |
|---------|--------------|
| `src/components/admin/AdminPreviewBanner.tsx` | Banner voor admin preview mode |
| `src/components/admin/AdminCompanyOnboardingView.tsx` | Dialog om manager onboarding te bekijken |

---

## Bestanden die worden gewijzigd

| Bestand | Wijziging |
|---------|-----------|
| `src/components/ProtectedRoute.tsx` | Admin super-access logica |
| `supabase/functions/check-subscription/index.ts` | Admin subscription bypass |
| `src/pages/DriverApp.tsx` | Admin preview mode met mock data |
| `src/pages/ManagerDashboard.tsx` | Admin preview mode detectie |
| `src/components/admin/tabs/CompaniesTab.tsx` | "Bekijk Onboarding" toggle knop |
| `src/hooks/useSubscription.ts` | `is_admin` flag ondersteuning |

---

## Technische Details

### Admin Detectie Pattern
Overal waar admin preview mode nodig is, gebruiken we:
```typescript
const { role } = useAuthContext();
const isAdminPreview = role === 'platform_admin';
```

### Navigatie Flow
1. Admin gaat naar `/manager` of `/driver` → wordt niet geblokkeerd
2. Admin ziet preview banner met "Terug naar Admin" optie
3. Admin klikt op "Bekijk Onboarding" in CompaniesTab → modal opent met ManagerLayout

### Security Overwegingen
- Admins krijgen alleen **lees**toegang via preview mode
- Geen wijzigingen aan bedrijfsdata via preview mode
- De bestaande RLS policies blijven van kracht (admin heeft al platform-wide access)
