## Doel
Eén duidelijke admin-flow om een **user + company + manual subscription** correct toe te kennen, met user-creatie via reset/set-password email en strikte validatie vóór submit.

## UX-flow: 3 stappen in één dialog

`AdminGrantSubscriptionDialog` (toegankelijk vanuit `CompaniesTab` via knop "Abonnement toekennen", of standalone vanuit Dashboard).

### Stap 1 — User & Company
Twee tabs:

**A. Bestaande user koppelen**
- Combobox met server-side zoek (email/naam) via nieuwe RPC `admin_search_managers(query)` (SECURITY DEFINER, alleen `platform_admin`).
- Toont per resultaat: email · naam · huidige company (indien aanwezig).
- Bij selectie:
  - Heeft user al een `company_manager` rol met company → company auto-geselecteerd & gelocked, label "Bestaande company gebruikt".
  - Heeft user géén company → company-keuze veld verschijnt (bestaande company selecteren OF nieuwe company aanmaken: naam + KBO).
  - Tonen "Email niet geactiveerd" badge wanneer `auth.users.email_confirmed_at` null → optie "Reset-mail opnieuw sturen".

**B. Nieuwe user aanmaken**
- Velden: email (required, uniek-check live via debounce naar nieuwe edge function `admin-check-email`), contactnaam, telefoon (optioneel).
- Company-keuze: bestaande selecteren OF nieuwe (naam + KBO + optioneel BTW).
- Geen wachtwoord-veld — user stelt zelf in via reset-mail.

### Stap 2 — Abonnement
- Plan-select (uit `pricing_plans`, alleen `is_active`).
- Aantal voertuigen (number input; default 1; min 1).
- Startdatum (default `now`).
- Einddatum (optioneel; "Onbeperkt" of datepicker).
- Reden (textarea, optioneel; opgeslagen in audit).
- Live samenvatting kaart: "Plan X · N voertuigen · loopt van DD/MM tot DD/MM (of onbeperkt)".

### Stap 3 — Bevestiging
- Samenvatting alle gegevens.
- Submit-knop **disabled** zolang:
  - geen user (bestaand óf nieuw met geldige email),
  - geen company,
  - geen plan,
  - vehicle_count < 1.
- Submit roept nieuwe edge function `admin-grant-subscription` aan (atomic).

## Backend

### Nieuwe edge function `admin-grant-subscription` (verify_jwt = true)
Validatie: caller is `platform_admin`.

Zod input:
```
{
  user: { mode: 'existing', userId } | { mode: 'new', email, name, phone? },
  company: { mode: 'existing', companyId } | { mode: 'new', name, kboNumber, btwNumber? },
  subscription: { planId, vehicleCount, startsAt, endsAt?, reason? }
}
```

Atomische uitvoering (alles in 1 transactie via RPC `admin_grant_manual_subscription(_input jsonb)`):
1. **Pre-checks**
   - Bij nieuwe user: email niet in `auth.users` (anders 409 `email_exists`).
   - Bij bestaande user: bestaat in `auth.users`.
   - Bij gekozen company: heeft geen actieve Stripe sub (`stripe_subscription_id` + `subscription_status in active/trialing/past_due`) → 409 `stripe_active`.
   - Bij gekozen company met bestaand actief `manual_status='active'` → 409 `manual_active` (bied "Bestaand manual abonnement vervangen" toggle in UI; bij true → audit `update` ipv `create`).

2. **User**
   - Mode `new`: `supabaseAdmin.auth.admin.createUser({ email, email_confirm: false, user_metadata:{ name } })`.
   - Daarna **altijd** (nieuw én bestaand-onbevestigd): `supabaseAdmin.auth.admin.generateLink({ type: 'recovery', email, options:{ redirectTo: `${SITE_URL}/reset-password` } })` en email sturen via bestaande `send-manager-credentials-email` (of `send-transactional-email` als beschikbaar). Bij faal → response `email_failed` met `retry_token` zodat UI retry-knop kan tonen zonder user opnieuw aan te maken.

3. **Company**
   - Mode `new`: insert in `companies` met `status='active'`, `contact_email=user.email`, `admin_verification_status='verified'`.
   - Mode `existing`: gebruik bestaande.

4. **Linking**
   - Upsert `user_roles (user_id, company_id, role='company_manager')` met `ON CONFLICT (user_id, role) DO UPDATE` om duplicaten te voorkomen.

5. **Manual subscription** (zie eerdere plan-iteratie)
   - Update `companies`: `subscription_source='manual'`, `manual_plan_id`, `manual_vehicle_count`, `manual_starts_at`, `manual_ends_at`, `manual_status='active'`, `manual_granted_by=auth.uid()`.
   - Insert `manual_subscription_audit` (action=`create` of `update`).

6. **Response**
   ```
   {
     ok: true,
     user_id, company_id,
     email_sent: boolean,
     email_error?: string,
     subscription: { plan_name, vehicle_count, starts_at, ends_at }
   }
   ```

### Nieuwe edge function `admin-check-email` (verify_jwt = true)
- Admin-only. Input `{ email }`. Returnt `{ exists, user_id?, confirmed?, has_company?, company_name? }`. Voor live uniek-check in UI.

### RPC `admin_search_managers(_query text)` (SECURITY DEFINER)
- Admin-only. Zoek `auth.users` join `user_roles` + `companies`. Limit 20.

## Frontend componenten
- `src/components/admin/dialogs/GrantSubscriptionDialog.tsx` — 3 steps, gebruikt shadcn Tabs/Stepper.
- `src/components/admin/dialogs/AdminUserCombobox.tsx` — async search via RPC.
- `src/hooks/useAdminGrantSubscription.ts` — wrapper rond edge function met retry op `email_failed`.
- Toevoegen knop in `CompaniesTab` rij-acties én algemene "+ Abonnement toekennen" in subscription-sectie.

## Foutboodschappen (specifiek, niet generiek)
| Code | UI-tekst |
|---|---|
| `email_exists` | "Een gebruiker met dit e-mailadres bestaat al — kies 'Bestaande user koppelen'." |
| `stripe_active` | "Dit bedrijf heeft een actief Stripe-abonnement. Manual abonnement niet mogelijk." |
| `manual_active` | "Bestaand handmatig abonnement actief. Vervangen?" + toggle. |
| `email_failed` | "Account aangemaakt maar reset-mail mislukte." + "Opnieuw verzenden"-knop. |
| `plan_inactive` | "Gekozen plan is niet langer actief." |
| `forbidden` | "Alleen platform admins kunnen dit uitvoeren." |

## Success-state
Banner: **"Account aangemaakt · Reset-mail verzonden naar `email` · Abonnement actief tot DD/MM/YYYY"** met knoppen "Sluiten" en "Open bedrijf".

## Acceptatiecriteria mapping
- Eén flow user+sub → 3-step dialog ✓
- Nieuwe users krijgen altijd reset-mail → stap 2 backend ✓
- Sub gekoppeld aan company → linking + manual_* op `companies` ✓
- Geen incomplete states → atomische RPC + rollback bij fout ✓
- Volledig valideerbaar vóór submit → live email-check + disabled submit + pre-checks ✓

## Niet in scope (los van deze taak)
- DB-velden `subscription_source` / `manual_*` + audit-tabel + cron expire + effective-status functie zijn al gepland in de vorige plan-iteratie en blijven prerequisite voor deze flow.
