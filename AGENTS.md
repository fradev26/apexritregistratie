# Architecture rules

- The Dutch startup guide shares its FAQ and package data between the page and JSON-LD, deriving recurring software pricing from central pricing config — visible and structured answers cannot drift.
- Customer contact runs only via WhatsApp (`WhatsAppLink` / `whatsappUrl` from `src/config/company.ts`, real `wa.me` anchors, prefilled i18n message per topic); there is no public contact form. Startup-assistance links use the `startup` topic. The e-mail address stays visible only as legally required company info.
- Public copy is binding sales information: support is WhatsApp for every plan, info@apextracker.be is the only public e-mail, availability/response times are targets (no guarantees or service credits), cancellation takes effect at the end of the paid month/year, prices come from `src/config/pricing.ts`, and no unsourced competitor claims; `publicConsistency.test.ts` guards this.
- Public WhatsApp/tel: clicks count once per day as the secondary Ads conversion `contactClick` via one delegated listener; app routes and subdomains never count. WhatsApp links with `data-whatsapp-topic="startup"` (set by `WhatsAppLink`) or any WhatsApp click on `/taxibedrijf-starten` count instead as `startupRequest` (once per day), never as both.

- Public status probes use only the anonymous read-only health endpoint, bypass probe error logging, and never simulate historical uptime — authentication failures are unknown, not outages.
- Public signup persists validated tier/cycle in existing company plan fields server-side; onboarding preselects those fields and Checkout keeps trial/no-trial options separate — shared links survive refresh without exposing protected writes.

- `billing_gate_status` alone decides billing grace/blocking; ride INSERT/start enforce it, never completion or outbox, and only verified remediation Stripe metadata can switch a manual source to Stripe.
- Driver billing refresh failures retain the last server decision, never become a block by themselves; confirmed deadlines expire locally while offline, and queued starts still pass the server gate on replay.
- `refresh_billing_grace` initializes/resets grace using the authoritative gate in subscription sync, daily reconciliation and exemption changes; admin RPCs allow only deadline extensions, and the transactional sender rejects the retired billing-reminder template.

- Customer cancellation runs only through the `cancel-subscription` edge function: Stripe subscriptions get `cancel_at_period_end` (trial: stops at trial end, no charge) and sync via `syncSubscription`; manual billing falls back to `cancel_my_subscription`. The UI shows success only on `{ ok: true }` and never cancels locally while Stripe keeps charging; no retention offer may promise discounts, pauses or calls that are not real.
- Daily Stripe reconciliation uses GET/list only, preserves manual source selection, shares webhook mapping, and records every run; duplicate subscriptions are reported, never cancelled.

- Driver arrival requests are protected database fields; get_my_pending_arrivals owns eligible driver selection and deadlines, driver_submit_arrival enforces expiry before any write, and onAppReturn plus deadline timers drive non-blocking prompts.

- Document generation receives normalized company/ride DTOs; database lookups and one-time geocoding stay in `documentData.ts` so PDF layout remains deterministic and testable.- Mail-sending edge functions accept only service-role calls; the app triggers mails via `notify-company-event`, which loads recipient and content from the database, so no endpoint can act as an open mail relay.
- Managers write `companies` only through column-granted fields; subscription, billing, status and admin fields change only via SECURITY DEFINER RPCs or service role, enforced by `guard_company_protected_fields`.
- Account lookups by e-mail use the service-role-only RPC `admin_find_user_by_email`, never `listUsers()` (paginated, misses users).
- Account flows never choose, return, mail or log passwords; staff-created users get an invite, public manager self-registration creates a confirmed account server-side from the customer's own password (existing e-mails get a neutral error, never linked), and resets go via a recovery link, so no credential passes through staff, logs or others' mailboxes.
- Demo companies (`companies.is_demo`) are short-circuited server-side before any Chiron/OAuth, billing or mail call (`_shared/demo.ts`, `simulateDemoSend` in the outbox), so a review account can never reach real external systems.

- Advertising uses Google Consent Mode v2 (advanced): on web the tag always loads once after the stored consent update, conversions always send and consent only gates cookies, persistent dedupe and attribution; isNative() guards everything and nothing is ever replayed; the shared consent module owns storage and the existing banner is the only editor.
- Signup attribution belongs to company_signup_attribution with manager/admin SELECT policies and service-role-only writes; never change companies SELECT grants for advertising isolation, so existing wildcard readers remain compatible.
- The manager sees one subscription state from `subscriptionCardState` (`src/lib/subscriptionDisplay.ts`): a trial never reads as "active, you pay automatically", a stopped trial or cancellation never mentions automatic payment, and the post-Checkout toast during a trial says no payment was taken.
- A new or changed edge function merged via GitHub is not deployed by a Lovable site deploy; deploy it explicitly and verify it answers before relying on it.
