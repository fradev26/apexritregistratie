
# Dual-Role Ondersteuning (Manager + Chauffeur op één e-mailadres)

## 1. Waarom de beperking vandaag bestaat

In `supabase/functions/create-driver-user/index.ts` zit een expliciete guard:

```ts
// Prevent linking a driver account to an existing company_manager
if (matchingUser && managerRoleConflict.some(r => r.user_id === matchingUser.id)) {
  return 400 'email_belongs_to_manager'
}
```

Reden waarom deze guard er destijds is gezet:

- `public.get_current_user_auth_info()` selecteert de rol via `LEFT JOIN user_roles ... LIMIT 1`. Bij twee `user_roles`-rijen (manager + driver) krijgt de gebruiker een **willekeurige** rol bij login → onvoorspelbare routering naar `/manager` of `/driver`.
- `get_user_company_id(_user_id)` doet eveneens `SELECT ... LIMIT 1` op `user_roles` — kan de verkeerde `company_id` teruggeven als iemand ooit bij twee bedrijven actief zou zijn.
- `AuthContext` cachet één `{role, companyId, driverId}` per user — geen concept van "actieve rol".
- `ProtectedRoute` vergelijkt één `role` met `requiredRoles[]` → werkt niet als de gebruiker beide moet kunnen openen.
- `drivers.user_id` is UNIQUE en `user_roles (user_id, role)` is UNIQUE → datamodel ondersteunt technisch al meerdere rollen per user, maar de **lees-laag** doet dat niet.

Conclusie: de DB ondersteunt dual-role; de auth-resolver, frontend-router en de create-driver guard niet. De guard is een symptoombestrijding.

## 2. Kan één gebruiker meerdere rollen hebben zonder conflicten?

Ja, mits:

- `get_current_user_auth_info` alle rollen retourneert (array i.p.v. single).
- De frontend een **actieve rol** kiest (op basis van route of expliciete switcher) i.p.v. te vertrouwen op één globale rol.
- RLS-helpers (`has_role`, `get_user_company_id`, `get_driver_company_id`) blijven per rol bevragen — die zijn al correct geschreven en hebben geen wijziging nodig.

## 3. Voorgestelde aanpassingen (Optie A — aanbevolen)

### 3.1 Database
- `get_current_user_auth_info()` herschrijven naar `RETURNS TABLE(role app_role, company_id uuid, driver_id uuid)` met **alle rijen** (manager-rij + driver-rij). Driver-fallback (op `drivers`-tabel zonder `user_roles`) behouden.
- `get_user_company_id(_user_id)` bestaat al — geen wijziging, maar documenteren dat hij alleen de manager-company teruggeeft (driver-company komt uit `drivers`).
- Geen schemawijziging nodig: `user_roles` PK `(user_id, role)` staat al twee rollen toe; `drivers.user_id` UNIQUE blijft.

### 3.2 Supabase Auth
- Geen wijziging. Eén `auth.users`-rij per e-mailadres blijft de bron.
- Wel: in `create-driver-user` moet de password-reset van een bestaande manager-user **niet** stilzwijgend gebeuren. Bij koppelen aan bestaande user → wachtwoord ongemoeid laten en de manager via UI laten weten dat zijn bestaand wachtwoord blijft gelden voor beide rollen. (Belangrijke UX-keuze, zie §5.)

### 3.3 RLS / policies
- Geen wijzigingen. Alle bestaande policies gebruiken `has_role(auth.uid(), '...')` of `get_user_company_id` / `get_driver_company_id` — die werken correct per rol naast elkaar.

### 3.4 Edge functions
- `create-driver-user/index.ts`: 
  - **Verwijder** de `email_belongs_to_manager` guard.
  - Behoud de "user bestaat al en is gekoppeld aan andere driver"-check.
  - Bij bestaande manager-user: skip de `updateUserById({password})` call (anders overschrijf je het manager-wachtwoord). In plaats daarvan: link `drivers.user_id`, insert `user_roles('driver', company_id)`, retourneer `{linked: true, passwordKept: true}`.
  - Veiligheidscheck: alleen toestaan als de bestaande manager-user tot **hetzelfde** `company_id` behoort als de driver (cross-company manager mag geen driver-rol erbij krijgen zonder admin-actie).
- `create-manager-user`: idem omgekeerd — als e-mail bestaat én reeds gekoppeld is aan een driver van hetzelfde bedrijf, voeg manager-rol toe i.p.v. blokkeren.
- `admin-check-email`: response uitbreiden met `existingRoles[]` zodat de UI context kan tonen ("Dit adres is al manager van X — chauffeur-rol toevoegen?").

### 3.5 Auth-laag frontend
- `AuthContext` / `useAuth`: state wordt `roles: AppRole[]`, `companyIds: Record<role, uuid>`, `activeRole: AppRole`. `activeRole` afgeleid uit:
  1. URL-prefix (`/manager` → manager; `/driver` → driver; `/admin` → platform_admin), 
  2. fallback: laatst gebruikte rol uit `localStorage`,
  3. fallback: enige rol.
- `ProtectedRoute`: check `requiredRoles.some(r => roles.includes(r))`. Bij toegang context-switch zetten naar de gevraagde rol.
- Login-flow: na sign-in, als user >1 rol heeft en geen route-hint → toon **rol-kiezer** scherm. Anders direct doorrouteren.
- Nieuw component: `RoleSwitcher` in header (alleen zichtbaar bij meerdere rollen) → wisselt `activeRole` + navigeert naar `/manager` of `/driver`.

### 3.6 Gebruikersbeheer
- Manager UI `DriverFormDialog` + "Inloggegevens aanmaken"-flow: backend-fout `email_belongs_to_manager` is weg. UI moet wel de nieuwe response `{linked: true, passwordKept: true}` afhandelen met een duidelijke toast: *"Chauffeur-rol toegevoegd aan bestaand account. Bestaand wachtwoord blijft geldig."*
- Admin views (`AdminCompanyOnboardingView`, manager search): toon badges per rol per user.

## 4. Risico's & neveneffecten

| Domein | Risico | Mitigatie |
|---|---|---|
| Autorisatie | Rol-verwarring (manager opent per ongeluk driver-context met manager-bevoegdheden) | `activeRole` strikt afleiden uit route-prefix; RLS blijft per rol checken |
| Driver-app | `useDriverConfig`, `useActiveTrip`, GPS-tracking gaan ervan uit dat `driverId` bestaat. Manager zonder driver-rij krijgt nu correct `driverId=null` | Bewaar nullable `driverId`; guard al aanwezig in `NoVehicleScreen`/`NoApiConnectionScreen` |
| Manager-functies | Geen — RLS gebruikt `get_user_company_id` ongewijzigd | n.v.t. |
| Rapportering | Dashboard-aggregaties draaien op `company_id`, niet op user — geen impact | n.v.t. |
| Chiron-integratie | `chiron_api_calls` en `rides.driver_id` verwijzen naar `drivers.id`, niet `auth.users.id` → ongewijzigd | n.v.t. |
| Sessietimeout | `SessionTimeoutProvider` werkt per user → blijft correct | n.v.t. |
| Audit/logging | `errorLogger` zet één `role` in context — moet `activeRole` worden | Eén-regel wijziging |
| Wachtwoord | Bij het toevoegen van een rol aan een bestaand account werd voorheen het wachtwoord overschreven (zie `create-driver-user`) → datalek-/lockout-risico | In nieuwe flow: wachtwoord nooit overschrijven bij linken; toon "Bestaand wachtwoord blijft geldig" |
| Onboarding-trigger | `get_onboarding_status` gebruikt `company_id` → ongewijzigd | n.v.t. |

## 5. Vergelijking Optie A vs Optie B

### Optie A — Eén `auth.users` + meerdere `user_roles`-rijen
**Voordelen**
- Eén login, één wachtwoord, één 2FA-token (toekomstig).
- Schaalbaar: model ondersteunt straks ook bv. `sales` + `company_manager`.
- Geen duplicatie van e-mail in Supabase Auth (Supabase staat dat ook niet toe).
- Past op bestaand schema; minimale DB-migratie.
- Standaard patroon in multi-tenant SaaS.

**Nadelen**
- Frontend-router moet "actieve rol" beheren (rol-kiezer + RoleSwitcher).
- Wachtwoord-reset raakt beide rollen.
- Logout = uit beide contexts.

### Optie B — Twee aparte profielen met hetzelfde e-mailadres
**Voordelen**
- Volledige scheiding manager-/driver-sessies (aparte wachtwoorden mogelijk).
- Geen frontend role-switcher nodig.

**Nadelen**
- **Niet ondersteund door Supabase Auth**: e-mail UNIQUE in `auth.users`. Vereist een hack (e-mail-suffix `+driver@…`, of een 2e auth-provider) → breekt e-mailcommunicatie, Peppol, password-reset, en is niet conform de standaard.
- Twee wachtwoorden om te onthouden → meer support tickets.
- Twee user_id's = dubbele audit-trails, dubbele logging-context.
- Geen toekomstpad voor extra rollen.
- Verwarrend voor SSO/Google-login indien later toegevoegd.

### Aanbeveling
**Optie A.** Het datamodel ondersteunt het al, de RLS-policies zijn er klaar voor, en de aanpassing concentreert zich in 1 RPC + auth-context + 2 edge functions. Optie B vereist een workaround op Supabase Auth die op lange termijn meer technische schuld oplevert.

## 6. Implementatie-volgorde (na goedkeuring)

1. Migratie: `get_current_user_auth_info()` → meerdere rijen.
2. `AuthContext` + `ProtectedRoute` + `RoleSwitcher` + rol-kiezer login-scherm.
3. Edge functions `create-driver-user` & `create-manager-user`: guards weg, wachtwoord-preserve-flow, cross-company check.
4. UI-toasts + admin-badges.
5. Regressietest: manager-only user, driver-only user, dual-role user, admin impersonatie — alle bestaande flows (Chiron testbatch, ritten, dispatch, dashboard).

Geen DB-schemawijziging (geen nieuwe kolommen/tabellen) en geen RLS-policy-aanpassingen nodig.
