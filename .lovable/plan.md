# Instant access for new customers (no email confirmation, no approval)

## Inventory: what stops a new customer today

| # | Where | What it blocks |
|---|---|---|
| 1 | `supabase/functions/create-manager-user/index.ts` ~251-285 | New account is created via `signUp` (anon key) with a password, or `inviteUserByEmail` without one. Both leave `email_confirmed_at` NULL, so the backend refuses sign-in ("Email not confirmed") until the link is clicked. **This is the actual block.** |
| 2 | `src/components/manager/ManagerLoginScreen.tsx` ~124-136 | After a successful registration it switches to the login tab and shows "Bevestig eerst je e-mailadres…". It never signs in. |
| 3 | `src/components/onboarding/RegistrationForm.tsx` ~84-132 | No password field, so the server takes the invite path. The customer only gets a mail and can't do anything until they click it. |
| 4 | `create_registration_company` (latest: `drizzle/migrations/0000_registration_pending_and_unique_kbo.sql` l.35-38) | Inserts `admin_verification_status = 'pending'`. **Nothing in the app reads this value to block access**: no RLS policy, ProtectedRoute, ManagerLayout, onboarding, driver app or billing gate uses it. It is only a filter and badge in the admin Companies tab. Example: rolstoeltaxi24.be is already `verified` in the database, so something set it after insert. |
| 5 | `company_registrations.status` | Set to `auto_approved` and only used for statistics (`get_admin_stats`). Doesn't block anything. |
| 6 | Auth config (Lovable Cloud) | Email confirmation is on (auto-confirm off). That's why #1 blocks. We'll leave this setting alone and confirm only the server-created manager accounts. |
| 7 | `useAuth.ts` l.159 / `AuthContext.tsx` l.287 `signUp` | Generic signUp helpers. Not used by manager registration; left unchanged. |
| 8 | Driver accounts (`create-driver-user`, invite) | The invite *is* the activation link (the driver sets a password through it). That's on purpose and isn't an extra approval step, so it stays unchanged. |
| 9 | Admin tools (`admin-full-onboarding`, `admin-grant-subscription`: `email_confirm:false` + invite) | Staff flow with invite links, unchanged. |
| 10 | Billing gate | Self-registered customers (`subscription_source='none'`, lifecycle `onboarding_*`, needs a payment method) are already excluded from the gate. Unchanged. |

Database check: no policy or function (other than admin RPCs, stats and the guard trigger) refers to `confirmed_at` or verification status. Stuck accounts today: **1** (rolstoeltaxi24.be, registered 10 Nov 10:11 UTC).

## Target flow

```text
Form (/manager tab OR landing page) with password
  -> create-manager-user: checks (rate limit, KBO, neutral existing-email error)
  -> admin.createUser({ email, password, email_confirm: true })
  -> role + company + attribution + admin notification + welcome mail
  -> client: trackRegistrationCompleted -> signInWithPassword -> /manager (onboarding wizard)
```

## Changes

1. **create-manager-user**
   - Public registration requires a password (the invite path goes away for public signup; the legacy/admin `companyId` mode stays as it is).
   - Replace `signUp` with `supabaseAdmin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata })`. Any create error gives the existing neutral message.
   - Keep the rollback: if the role insert fails, delete the user. Also roll back the company if user creation fails, so a KBO number isn't left locked.
   - Rate limit, KBO uniqueness, attribution, admin notification and welcome mail stay unchanged. The response still contains no tokens or links.
2. **ManagerLoginScreen**: after `success`, call `trackRegistrationCompleted`, then `signInWithPassword`, then go to the onboarding. If sign-in fails, fall back to the login tab with the email filled in and a neutral message. Remove the "confirm first" text (NL/EN/FR).
3. **RegistrationForm (landing page)**: add a password and confirm-password field with the same `PasswordRequirements` and validation as ManagerLoginScreen. Same success flow (sign in, then `/manager`). The admin notification call stays where it is now.
4. **Email confirmation is non-blocking**: accounts are confirmed at creation, so no banner is needed. The welcome mail stays the "check that your address is correct" signal. (A soft banner adds no value once the address counts as confirmed, so I won't add one. Tell me if you still want one.)
5. **Migration `0016_registration_verified_by_default.sql`**: `CREATE OR REPLACE create_registration_company` with `'verified'`, everything else identical (KBO uniqueness, grants). Admins can still set `flagged` through `admin_update_company_verification`.
6. **One-time unlock of stuck accounts**: a service-role step (one-off run, not a permanent endpoint) that, for auth users with `email_confirmed_at IS NULL` **and** a `company_manager` role **and** a company with `is_demo=false` created through self-registration, sets `email_confirm: true` through the Admin API. No password is set or shared. The customer signs in with the password they chose at registration, or uses "wachtwoord vergeten" (recovery link to their own address). I'll list the affected companies before running it (today: rolstoeltaxi24.be) and need your OK before I do.
7. **Docs/rules**: update AGENTS.md K1 to: "Public manager registration creates confirmed accounts server-side; existing emails get a neutral error and are never linked or modified". Save the owner decision in memory.

## Risks
- **K1 / AGENTS.md "account flows never choose or return passwords"**: still holds. The password is chosen by the customer, goes only to the server once and is never logged, returned or mailed. The server doesn't pick one.
- **Typo or someone else's address**: someone can register with an address they don't own and get instant access. Impact is limited: the account only sees its own empty company, and the KBO is reserved. Mitigation: the welcome mail goes to the address, and the admin can flag the company. Hijacking an *existing* account is impossible: existing email means a neutral refusal and no changes.
- **Spam signups**: the existing rate limit and KBO uniqueness stay. Without the confirmation step, fake signups are a bit easier.
- **Auth setting**: we don't turn on global auto-confirm, so other flows (drivers, staff) keep their links.
- **Ads**: `trackRegistrationCompleted` fires once before sign-in, with the existing dedupe, so there's no double count.

## Tests
- Edge (Deno) for create-manager-user: `createUser` is called with `email_confirm: true`; an existing email gives the neutral error and no create; a password is required for public signup; a failed role insert deletes the user; duplicate KBO returns 409.
- Vitest ManagerLoginScreen/RegistrationForm: success leads to `signInWithPassword` and then navigation; a failed submit means no conversion and no sign-in; password rules match.
- SQL test: `create_registration_company` inserts `admin_verification_status='verified'`; a duplicate KBO still raises `kbo_already_registered`.

`ios/` stays untouched, nothing changes in Stripe and nothing is published.
