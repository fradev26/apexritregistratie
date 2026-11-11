# Roadmap

- [x] Add Dutch taxi-business startup guide using only supplied facts, packages and FAQ/schema
- [x] Prefill localized startup-assistance contact subject; preserve contact conversion; success/failure tests pass without sending mail
- [x] Add footer/blog links and sitemap priority 0.9; existing lastmod sources unknown, preserved and new date omitted; 225 tests pass, build OK; desktop/mobile and NL/EN/FR prefill verified; not published

- [x] Public site: genuine health checks, remove simulated uptime and probe error logs; public endpoint 200 and browser operational
- [x] Preserve seven-day signup trial/no-trial remediation; carry public plan and billing selection into onboarding checkout using existing company fields
- [x] Localize Flemish FAQ, seven-year retention, branded favicon/404 and one-business-day activation terms
- [x] Run regression tests and public desktop/mobile flows; 217 app tests and eight trial tests pass, build OK
- [ ] Real signup-to-Stripe verification — creates a real account and payment session; not executed; test existing selection flow and server mapping instead

- [x] Monitoring: restore offline driver billing behavior without bypassing confirmed blocks; 183 app tests pass, build OK; authenticated screen verification requires preview sign-in
- [x] Monitoring: append 0017 company SELECT restoration migration preserving RLS and attribution isolation; isolated migration replay and live grants verified

- [x] Automatic billing grace: schema/gate, one-time start for eleven companies, sync/daily start and reset, extension-only admin controls
- [x] Remove billing reminder send paths; localized driver banner and manager deadline, platform-notification terms
- [x] SQL tests, 175 app tests and 144 function tests pass; eleven starts 2026-10-31 10:35:01.78418 UTC and deadlines 2026-11-14 10:35:01.78418 UTC; no mails, Stripe writes, iOS edits or publishing

- [x] Phase B corrections: require sent notice before deadline/blocking, enforce fourteen-day minimum in gate, admin controls and reminder email; SQL, app and function tests pass
- [x] Re-read live Stripe webhook subscriptions: all four checkout/subscription events enabled and all eighteen prior events retained; no Stripe writes

- [x] Phase B: authoritative billing gate and protected admin controls; eleven affected companies
- [x] Phase B: no-trial Checkout and verified source switch, manual localized notice and terms
- [x] Phase B: manager/driver gate, replace conflicting lifecycle blocks, preserve completions
- [x] Phase B: isolated SQL tests, regression tests, deployment and unauthorized HTTP checks; no publishing
- [ ] Phase B: authenticated real customer checkout/admin controls/driver completion verification — requesting user has no matching app auth account; preview sign-in required; billing notice sending retired by owner

- [x] Inspect Stripe webhook event configuration without modifying Stripe
- [x] Repair invoice fallback and subscription event synchronization
- [x] Run and schedule read-only-Stripe daily reconciliation; report every customer
- [x] Verify, run and schedule manual subscription expiry; report Miqdad
- [x] Run regression tests and verify deployed access and data
- [ ] Resolve DAYBREAK real Stripe linkage — stored customer/subscription IDs do not exist; verified account identifier needed

- [x] Enforce arrival deadlines in one authenticated RPC and submission, without clearing expired markers
- [x] Refresh driver dialog/banner at expiry, localize Belgian deadline and manager expiry status
- [x] Recheck push and manager notifications at sending and run regression tests

- [x] Add protected driver arrival request/submission and flag historic auto-closed rides (9 requests)
- [x] Add non-blocking driver arrival dialog, return checks and manager status
- [x] Set privacy/DPA retention periods in NL/EN/FR and verify tests and ride creation permissions
- [ ] Verify authenticated arrival submission and NewRideDialog end-to-end — requesting user has no matching auth account; preview sign-in needed

- [x] Move signup attribution to an isolated table without changing companies grants
- [x] Correct registration writes, wildcard reads, Google queue and consent-history limit
- [x] Verify generated auth-file history and tests; report deployment checks
- [ ] Remove deprecated companies attribution columns — blocked by destructive-migration permission
- [x] Neutralize historical 0004 grant logic with additive migration 0017; applied history remains unchanged
- [ ] Restore previous previewAuthStorage — managed generated file cannot be edited directly

- [x] Implement web-only Google Ads basic consent and attribution
- [x] Extend existing banner, translations, public footers and legal disclosures
- [x] Connect confirmed registration, checkout and contact conversions; add protected signup fields
- [x] Run consent/native/deduplication tests and browser checks; report deployment limitations

- [x] Extend document data fields and secure address cache
- [x] Add company, vehicle, and driver inputs
- [x] Rebuild shared document data preparation and both PDFs
- [x] Update live and test download flows with validation and caching
- [x] Make test-batch rides sequential
- [x] Add and run focused tests; verify PDFs visually
- [x] Standardize the public 7-day trial copy in NL/EN/FR
- [x] Correct public sanctions copy and official source links
- [x] Remove unsupported statistics, testimonials, and review schema
- [x] Verify public pages, metadata, translations, and tests
