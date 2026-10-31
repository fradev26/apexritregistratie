# Phase B — billing setup

## Result

`billing_gate_status` is the authoritative eligibility/deadline function. The exact deployed definition, evaluated in isolated PostgreSQL against a read-only snapshot of current companies, returns **grace with no deadline** for:

- Ashour, Yasser
- DAYBREAK BV
- DMI Trans
- Ibrahim Omar
- Ionmobiliteitplus
- Kombe Group
- Miqdad Groep
- RIDE & BITE BV
- S-Line Taxi
- Support Hand
- Vitacore Proxy

No notice has been sent, and no notice timestamp or override deadline has been set.

## Behavior

- Demo/internal/exempt and qualifying live subscriptions are `ok`; standard self-registration remains on existing onboarding checkout.
- First manually queued notice starts fourteen days of grace. An admin override takes precedence. Suppressed/failed mail is not recorded as sent. Queue acceptance, not final delivery, is recorded; per-email delivery confirmation is not available in the existing mail service.
- Manager grace screen is dismissible for the current login session, including refreshes. Blocked managers see only setup, logout and contact.
- Ride INSERT and online/offline start are server-gated with `BILLING_BLOCKED`. Completion authorization returns before billing checks; arrived/completed updates and the existing outbox remain unaffected.
- The previous immediate `PAYMENT_OVERDUE` start check was replaced. `cancelled` is not a route-level block; remediation recipients can access the dashboard during grace rather than being stranded in subscription onboarding.
- Hosted checkout reuses current packages and defaults to active vehicle quantity (minimum one), card/SEPA, monthly, no trial. Existing billing address/VAT is reused and editable. Test customer IDs cause creation of a new customer, never reuse.
- Only a verified live subscription with remediation metadata and eligible status switches `subscription_source` to Stripe. Redirect verification and webhooks share this logic; incomplete subscriptions do not unlock.
- Mail template supports NL/EN/FR; companies currently have no persisted language field, so the defined Dutch fallback is used. If a language field becomes available, the sender already accepts EN/FR values from the company record.
- Terms article 3 updated in all three languages; Draft labels unchanged.

## Changed files

### Database
- `drizzle/migrations/0014_billing_remediation_gate.sql`
- Drizzle-generated migration journal/snapshot
- `src/integrations/supabase/types.ts` (generated)

### App
- `src/hooks/useBillingGate.ts`
- `src/lib/billingSession.ts`
- `src/lib/__tests__/billingSession.test.ts`
- `src/components/manager/BillingSetupScreen.tsx`
- `src/components/manager/ManagerLayout.tsx`
- `src/components/manager/PricingPlanSelector.tsx`
- `src/components/admin/tabs/BillingSetupTab.tsx`
- `src/components/admin/AdminLayout.tsx`
- `src/components/driver/DispatchDashboard.tsx`
- `src/components/driver/RideCard.tsx`
- `src/hooks/useRideActions.ts`
- `src/i18n/locales/{nl,en,fr}.json`
- `src/lib/legalContent.ts`

### Functions and tests
- `supabase/functions/create-trial-checkout/index.ts`
- `supabase/functions/verify-checkout-session/index.ts`
- `supabase/functions/_shared/stripeSync.ts`
- `supabase/functions/_shared/billingRemediation.ts`
- `supabase/functions/_shared/billingRemediation_test.ts`
- `supabase/functions/notify-company-event/index.ts`
- `supabase/functions/_shared/transactional-email-templates/billing-setup-required.tsx`
- `supabase/functions/_shared/transactional-email-templates/registry.ts`
- `supabase/config.toml`
- `supabase/tests/billing_gate.sql`
- `supabase/tests/run_billing_gate.cjs`
- `AGENTS.md`, `roadmap.md`, this report

## Verification and limitations

- 173 app tests pass; backend test runner exits successfully (142 tests visible in output).
- Isolated PostgreSQL tests pass twelve eligibility/deadline rules plus blocked INSERT, online/offline start and completion authorization/update exceptions, using exported deployed definitions.
- Live function grants inspected: anonymous gate access denied; authenticated gate access allowed; remediation confirmation service-role-only.
- Invalid-token HTTP calls to deployed checkout, verification and notice functions return 401.
- Browser presentation test: desktop/mobile screen, plan/quantity selection and Later callback verified; no mobile horizontal overflow.
- Latest automatic build: OK.
- Authenticated real customer/admin/driver end-to-end flow remains unverified: requester has no matching app account and no preview session. No live checkout, payment or reminder was triggered.
- No existing ride/outbox data changed; `ios/` untouched; no Stripe configuration/object mutations executed and no publishing.

## Local SQL test command

Export `billing_gate_status`, `enforce_ride_billing_gate`, `_chiron_ride_gate`, `start_ride` and `confirm_billing_remediation` definitions into `gate.sql`, `ride_gate.sql`, `chiron_gate.sql`, `start.sql`, `confirm.sql` in a temporary directory. Optionally add a read-only `companies.json` snapshot. Install PGlite in a temporary location, then run:

```text
node supabase/tests/run_billing_gate.cjs <temporary-pglite-module-path> <definitions-directory>
```