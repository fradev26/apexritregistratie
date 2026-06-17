## Sprint 4 — "Lifecycle resilience"

Doel: alle nog openstaande punten uit het audit-plan afronden + één nieuwe server-side detectie. Na deze sprint is `useLifecycleState` de enige billing-bron, zijn er geen dubbele activaties mogelijk, en wordt een kapotte API ook gedetecteerd zonder dat de manager inlogt.

### Scope (alle items overgenomen uit `.lovable/plan.md`, plus de cron die je vroeg)

**1. Server-side api-broken cron + escalatie** *(nieuw)*
- Nieuwe edge function `monitor-api-health` (pg_cron, elke 15 min).
- Detecteert per `companies` met `lifecycle_state = 'active_paid_subscription'` of de laatste N Chiron-calls allemaal `success = false` zijn (definitie van `api_health = 'broken'`).
- Zet `companies.api_health = 'broken'` en logt event in `chiron_api_calls`-derived state.
- Stuurt `api-broken-alert` (Fase 4) éénmalig per 24u; bij `> 72u` nog steeds broken → 2e mail (`api-broken-escalation`) naar zowel `contact_email` als `support@frades.be`.
- Idempotency via nieuwe kolom `companies.last_api_alert_sent_at` (+ `last_api_alert_level smallint`).

**2. A1 + A6 — `useSubscription` afleiden uit `useLifecycleState`** *(refactor)*
- Hook teruggebracht tot puur afgeleide: `subscribed = lifecycleState === 'active_paid_subscription' || isInternal`.
- Toevoegen `isPaused`, `isCancelled`, `accessUntil`.
- Verwijder lees-calls op `subscriptions.status` als billing-bron; `subscriptions`-tabel blijft enkel voor invoice history.
- `SettingsTab` + admin-views opnieuw door dit hook laten draaien zodat "Actief"/"Gepauzeerd"/"Opgezegd" overal hetzelfde zegt.

**3. C4 — Activation source guard**
- Migratie: kolom `subscription_activations.activation_source TEXT` (`'api_completion' | 'admin_grant' | 'manual'`).
- RPC `activate_paid_subscription` zet de waarde.
- `get_lifecycle_state` retourneert `activation_source`.
- `ActivationSuccessModal` toont enkel als `activation_source === 'api_completion'` (admin-grant pop-ups verdwijnen).

**4. C5 — Idempotency hard maken**
- Migratie: `CREATE UNIQUE INDEX ... ON subscription_activations(company_id) WHERE status = 'active'` (partial).
- RPC vangt `unique_violation` af en logt zonder fout.

**5. C6 — Admin: Lifecycle-kolom i.p.v. `trialing`**
- `CompaniesTab` toont badge met `lifecycle_state` (kleuren consistent met `LifecycleStatusBadge`).
- Filter dropdown van `subscription_status` → `lifecycle_state`.
- `GrantSubscriptionDialog`: status-input verwijderen, vervangen door read-only "Forceert lifecycle naar `active_paid_subscription` met `activation_source = 'admin_grant'`".

**6. D2 — Status-badge tooltip**
- `LifecycleStatusBadge` krijgt tooltip met:
  - Volgende factuur-datum + bedrag excl./incl. BTW (uit `useCompanyPricing`).
  - Voor `paused` / `cancelled`: "Toegang tot dd/mm/jjjj".

**7. D4 — Factuur deep-link**
- `ActivationSuccessModal` knop "Bekijk factuur" → `setActiveView('settings')` + `searchParams.set('invoice', latestInvoiceId)`.
- `SettingsTab` opent automatisch de invoice-detail-dialog wanneer `?invoice=<id>` aanwezig is.

**8. D5 — HelpHint op status-badges & banners**
- Bestaande `HelpHint`-component op `LifecycleStatusBadge`, `OnboardingActivationBanner` en `LifecycleHealthBanners` plaatsen.
- Korte tekst + link naar betreffende blog/help-artikel (Chiron, billing, activatie).

### Technische details

- **Cron registratie**: aparte `INSERT` via insert-tool (geen migration), want bevat project-URL + anon key (per skill `schedule-jobs-supabase-edge-functions`).
- **Migrations samengevoegd in één bestand**: kolom `subscription_activations.activation_source`, partial unique index, `companies.last_api_alert_sent_at` + `last_api_alert_level`, en RPC-update.
- **Email templates**: `api-broken-escalation.tsx` toegevoegd aan registry (verstuurd naar support + klant).
- **Geen wijziging aan**: Chiron-state-machine, dispatch-flow, driver-app, tenant-branding.

### Buiten scope (volgende sprint indien gewenst)
- Cancellation/Pause flow herschrijven (audit C-sectie restant).
- Admin lifecycle-override tooling (handmatige state-transities + audit log).
- Refund-policy copy in `TermsPage`.

### Implementatievolgorde (om interrupties te vermijden)
1. Migratie (kolommen + partial unique + RPC).
2. Email-template + registry-deploy.
3. Edge function `monitor-api-health` + pg_cron job.
4. `useSubscription` refactor + verbruikende UI bijwerken (`SettingsTab`, admin-tabs).
5. `LifecycleStatusBadge` tooltip + `HelpHint` plaatsing.
6. `ActivationSuccessModal` deep-link + `SettingsTab` invoice-auto-open.

Akkoord om dit als Sprint 4 in dit volgorde uit te voeren?