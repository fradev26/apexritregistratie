# Automatic billing grace — 31 October 2026

## Applied
- Migration `0016_automatic_billing_grace.sql`: nullable protected `billing_grace_started_at`, authoritative gate, service-role refresh helper and extension-only admin RPC. Previous notice column retained and marked deprecated.
- Explicit owner-requested data update initialized exactly eleven companies once. No existing starts were overwritten.
- Subscription sync refreshes grace after applying verified Stripe state. The existing daily reconciliation refreshes all companies, including manual customers and failed/missing Stripe lookups. Existing cron remains `20 5 * * *` (05:20 UTC).
- Valid billing or exemption clears the start. Invalid billing initializes it only when missing; subsequent runs do not restart it.
- Deadline is the later of start + fourteen days and admin extension. No start means grace without deadline, regardless of notice/override. Admin cannot shorten or clear an extension.
- Admin screen now shows start, deadline, state, exemption and extension; no reminder button. Notification event removed; transactional sender explicitly refuses the retained preview template.
- Compact non-dismissible driver grace banner in NL/EN/FR, Belgian deadline time. Existing blocked create/start enforcement retained; arrival/completion paths unchanged. Manager deadline emphasized; blocked first login still only renders setup.
- Terms article 3 in NL/EN/FR now refers to platform notification. Draft labels unchanged.

## Actual dates (same for all eleven)
Start: **31 October 2026 11:35:01.78418 Belgian time** (10:35:01.78418 UTC).
Deadline: **14 November 2026 11:35:01.78418 Belgian time** (10:35:01.78418 UTC).

Ashour, Yasser; DAYBREAK BV; DMI Trans; Ibrahim Omar; Ionmobiliteitplus; Kombe Group; Miqdad Groep; RIDE & BITE BV; S-Line Taxi; Support Hand; Vitacore Proxy.

## Verification
- 175 app tests and 144 function tests passed.
- Isolated SQL tests use exported live function definitions: no deadline without start (even with historical notice), fourteen-day minimum, extensions only, time-based blocking without login, automatic initialization/preservation/reset.
- Isolated ride flow: create/start/arrival/completion available during grace; blocked creation and online/offline start refused; arrival/completion remain allowed.
- Applied column and actual dates read back; cron schedule confirmed; automatic app build OK.
- Updated functions deployed, but no Stripe calls, reminder emails or live rides were exercised. No iOS edits or website publishing.
- Authenticated visual end-to-end verification unavailable: requesting owner's email has no matching app auth account. No alternate customer account selected.

## Changed files
- `drizzle/migrations/0016_automatic_billing_grace.sql` and generated migration metadata/types
- `src/hooks/useBillingGate.ts`
- `src/components/admin/tabs/BillingSetupTab.tsx` and `.test.tsx`
- `src/components/driver/DispatchDashboard.tsx`
- `src/components/manager/BillingSetupScreen.tsx`
- `src/i18n/locales/{nl,en,fr}.json`
- `src/lib/legalContent.ts`
- `supabase/functions/_shared/stripeSync.ts` and `stripeSync_test.ts`
- `supabase/functions/reconcile-stripe-subscriptions/index.ts`
- `supabase/functions/notify-company-event/index.ts`
- `supabase/functions/send-transactional-email/index.ts`
- `supabase/tests/billing_gate.sql`, `billing_admin_deadline.sql`, `billing_grace_refresh.sql`, `run_billing_gate.cjs`
- `AGENTS.md`, `roadmap.md`, this report and billing requirements memory