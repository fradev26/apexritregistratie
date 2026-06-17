# Sprint 3.5 — "Pay-on-API-completion" billing model

Doel: de 7-dagen trial vervalt. Klanten zitten zo lang ze willen gratis in `onboarding_free`. Zodra de Chiron-credentials zijn gevalideerd (volledige testbatch geslaagd) wordt de status automatisch `active_paid_subscription`, wordt het abonnement geactiveerd in Stripe en wordt de eerste factuur gegenereerd.

---

## 1. Lifecycle state machine

Nieuwe `enum company_lifecycle_state` op `companies.lifecycle_state` (vervangt informele afleidingen uit `subscription_status` + `manual_status` + `onboarding_step`):

```text
        ┌─────────────────────────┐
        │   onboarding_free       │ ← initial na registratie (geen einddatum)
        └───────────┬─────────────┘
                    │  manager start eerste step
                    ▼
        ┌─────────────────────────┐
        │ onboarding_in_progress  │ ← bedrijf+vloot+plan ingevuld
        └───────────┬─────────────┘
                    │ navigeert naar API-step
                    ▼
        ┌─────────────────────────┐
        │  api_not_configured     │ ← credentials nog niet ingevoerd
        └───────────┬─────────────┘
                    │ credentials ingevoerd + chiron-test-batch start
                    ▼
        ┌─────────────────────────┐
        │  api_validating         │ ← testbatch loopt
        └───────────┬─────────────┘
        ┌───────────┴──────────────┐
        ▼ (alle 10 OK)             ▼ (fout)
┌──────────────────┐      ┌──────────────────┐
│ api_configured   │──┐   │ api_not_configured│ (terug)
└──────────────────┘  │   └──────────────────┘
                      │ atomisch in zelfde transactie
                      ▼
        ┌─────────────────────────┐
        │ active_paid_subscription│ ← trigger: invoice + Stripe sub
        └───┬────────────┬────────┘
            │            │
            ▼            ▼
       ┌──────┐     ┌──────────┐
       │paused│     │cancelled │
       └──────┘     └──────────┘
```

Terminale states: `cancelled` (def. dood), `paused` (auto-resume). Vanuit `active_paid_subscription` kan API tijdelijk stuk gaan — dat heeft géén invloed op de lifecycle (status blijft `active_paid_subscription`, maar `api_health = 'broken'` als aparte indicator zodat we geen revenue stoppen door een tijdelijke MOW-storing).

## 2. Activation trigger ("revenue moment")

Eén enkele server-side bron van waarheid: RPC `activate_paid_subscription(company_id)`. Hij wordt **enkel** aangeroepen door de bestaande `chiron-test-batch` edge function nadat de batch met succes is voltooid (alle 10 testritten http 200 + geen `error_codes`).

Volgorde binnen `activate_paid_subscription` (idempotent, één SQL-transactie):

1. Guard: huidige `lifecycle_state` ∈ {`api_configured`, `api_not_configured`, `api_validating`, `onboarding_in_progress`, `onboarding_free`}. Anders → no-op.
2. Guard: `companies.billing_plan_name`, `billing_vehicle_count`, `billing_cycle` en `company_billing_details` (BTW, adres, contact) zijn ingevuld. Anders → blokkeer en zet `billing_blocker_reason`.
3. Guard: `exploitatievergunning_nummer` aanwezig (al verplicht voor Chiron START).
4. Zet `lifecycle_state = 'active_paid_subscription'`, `billing_activated_at = now()`, `current_period_end = now() + interval (cycle)`.
5. Insert in `subscription_activations` (audit, één rij per activatie).
6. Schedule `pg_notify('billing.activate', company_id)` → edge function `billing-activate` pickt op, maakt Stripe customer/subscription + eerste invoice (zie §3).
7. Schrijf welkom-event in `ux_events` en queue `subscription_activated` email.

"API-setup voltooid" = **testbatch_status = 'completed' AND failures = 0 AND environment = 'production'**. Test-omgeving telt nooit als activatie.

Foutpaden:
- Batch faalt (≥1 error) → `lifecycle_state = 'api_not_configured'`, `billing_activated_at` blijft null, geen factuur.
- Partial failure tijdens batch → afgevangen door bestaande `chiron-test-batch` retry; pas RPC bij volledige success.
- Manager wijzigt credentials nadien → `lifecycle_state` blijft `active_paid_subscription`, maar als nieuwe testbatch faalt → `api_health = 'broken'` + proactive intervention (Sprint 3 mechanisme), géén automatische downgrade.

## 3. Billing & invoicing

Nieuwe edge function `billing-activate` (`verify_jwt = false`, triggered via DB webhook/notify):

1. Lees company + billing details + selected plan (uit `pricing_plans` op basis van `manual_vehicle_count` / `billing_vehicle_count`).
2. `stripe.customers.search({email})` → reuse of create. Adres + BTW vanuit `company_billing_details`.
3. `stripe.subscriptions.create({ customer, items:[{price: plan.stripe_price_id}], collection_method:'charge_automatically' OF 'send_invoice' afhankelijk van of er PaymentMethod is, billing_cycle_anchor=now, proration_behavior='none', metadata:{company_id, activation_source:'api_completion'} })`.
4. Sla `stripe_customer_id`, `stripe_subscription_id`, `current_period_end` op in `companies`.
5. Eerste factuur: Stripe genereert die automatisch bij subscription create. We trekken hem op via webhook `invoice.created` en mirroren in `manual_invoices` (bestaande tabel) voor de UI.

Factuurinhoud (verplichte velden, al beschikbaar in `company_billing_details`): bedrijfsnaam, BTW-nr, KBO, adres, contact, planregel ("APEX Tracker — X voertuigen, maandelijks/jaarlijks"), bedrag excl. + BTW + totaal, factuurdatum = `billing_activated_at`, vervaldatum +14 dagen, betalingslink.

Retries / failed payments:
- Stripe Smart Retries actief (3 pogingen over 21 dagen) — al default.
- Bij `invoice.payment_failed` webhook: zet `payment_status='past_due'` (aparte kolom, NIET `lifecycle_state`), banner in dashboard "Betaling mislukt — werk je betaalmethode bij".
- Na finale failure (`subscription.deleted` of `unpaid` na 21 dagen): `lifecycle_state = 'paused'` (read-only modus, ritten zichtbaar maar START geblokkeerd in `chiron-proxy` zoals exploitatievergunning-gate). Reactivate via portal / nieuwe PM.

## 4. UX flow

Onboarding wizard wordt herontworpen rond één duidelijk doel: **"Connecteer met Chiron om te starten"**. Geen tijdsdruk meer, wel waarde-druk.

Schermen / states:
- **Dashboard banner** (top, dismissible per sessie maar persistent in DB):
  - `onboarding_free` / `onboarding_in_progress`: gele banner "Je gebruikt APEX Tracker gratis. Voltooi de API-koppeling om ritten naar Chiron te sturen en je abonnement te activeren." + CTA "API koppelen".
  - `api_not_configured` (op API-step zelf): blauwe progress card met 4-checks (KBO ✓, Credentials ☐, Testbatch ☐, Activatie ☐).
  - `api_validating`: spinner card "Testbatch loopt… (X/10 ritten)" — live updates via realtime op `chiron_test_rides`.
  - `active_paid_subscription` (eerste 24u na transitie): groene success-modal one-shot "🎉 Je bent live! Eerste factuur (€XX) is verstuurd naar billing@…" + "Bekijk factuur" knop. Daarna verdwijnt het.
- **Onboarding progress indicator** (sidebar): 5 stappen Bedrijf → Vloot → Plan → Billing-gegevens → **API-koppeling (= activatie)**. Stap 5 is duidelijk gemarkeerd als "Activatie".
- **Subscription tab**:
  - In `onboarding_*` states: "Geen actief abonnement. Activeer door API te koppelen." + plan-preview (wat je gaat betalen). Géén "Trial eindigt over X dagen" meer.
  - In `active_paid_subscription`: normale weergave + facturen.
- **Driver app**: in onboarding-states wordt START-knop al geblokkeerd door bestaande exploitatie-gate; we voegen een tweede gate toe: `lifecycle_state` moet `active_paid_subscription` zijn (of testbatch loopt). Boodschap: "Bedrijf moet eerst Chiron-koppeling activeren."

Verwijderen: alle `trial*` i18n-strings, "7 dagen gratis" badges op landing/onboarding/CTA's, `trialEnd`/`isTrialing` velden in `useSubscription` (vervangen door `lifecycleState`).

## 5. Edge cases

| Case | Behandeling |
|---|---|
| User verlaat tijdens onboarding | Status blijft `onboarding_in_progress`. Reminder-mails dag 3 / 7 / 14 / 30 (uitbreiding `send-onboarding-reminders`). Geen verlies. |
| API gedeeltelijk werkt (8/10 OK) | `api_not_configured`, foutlijst getoond per ritnummer, "Probeer opnieuw" knop herstart batch. |
| API later stuk (na activatie) | `api_health='broken'`, proactive intervention high severity, géén billing-impact. |
| User probeert "downgraden" voor activatie | Niet mogelijk: subscription-acties zijn enkel zichtbaar in `active_paid_subscription`. Wel "Plan wijzigen" beschikbaar in onboarding (past `billing_vehicle_count` aan). |
| Dubbele testbatch / dubbele activatie call | `activate_paid_subscription` is idempotent: guard #1 weigert als al `active_paid_subscription`. Bovendien unique constraint op `subscription_activations(company_id) WHERE lifecycle_state='active_paid_subscription'`. |
| Manager wijzigt KBO/credentials na activatie | Nieuwe testbatch verplicht; succes = `api_health='ok'`, geen 2e factuur. |
| Stripe customer bestaat al (vorige poging) | Reuse via email-lookup; metadata.company_id check voorkomt mismatch. |
| Geen `company_billing_details` ingevuld | Activatie geblokkeerd, banner "Vul billing-gegevens in om te activeren" → forceert step 4 vóór step 5. |
| Internal company (`is_internal=true`) | `activate_paid_subscription` skipt Stripe-call, zet enkel state. Geen factuur. |
| Admin-grant subscription | Bypass: admin RPC zet rechtstreeks `lifecycle_state='active_paid_subscription'` + `subscription_source='manual'`. |

## 6. Retentie & funnel-analytics

Nudges (bouwen op Sprint 3 infrastructuur):
- Dag 1 na registratie: in-app tooltip "Volgende stap: API-credentials" als `lifecycle_state='onboarding_in_progress'` ≥ 24u.
- Dag 3 / 7 / 14: email reminder met directe deep-link naar API-step. Inhoud verschilt per stap (Bedrijf nog niet ingevuld → ander script dan API ontbreekt).
- Proactive intervention (Sprint 3): `onboarding_idle` trigger drempel verlaagd naar 24u (was 48u).
- In-app contextual help (`HelpHint`) op elk credential-veld: waar vind ik client_id, hoe vraag ik MOW productie aan, etc.
- "Hulp nodig?" CTA op API-step → boekt 15-min support-call (CalCom embed of `support_ticket` insert).

Funnel events in `ux_events`:
```
registration_completed
onboarding_step_completed { step: 1|2|3|4 }
billing_details_completed
api_credentials_submitted { environment }
api_testbatch_started
api_testbatch_succeeded
api_testbatch_failed { error_codes }
subscription_activated { plan, vehicles, cycle }
first_invoice_paid
```
Admin "Activation Funnel" view: counts + dropoff per stap, gemiddelde tijd registratie → activatie.

## 7. Technische implementatie

### 7.1 Database
```sql
CREATE TYPE public.company_lifecycle_state AS ENUM (
  'onboarding_free','onboarding_in_progress','api_not_configured',
  'api_validating','api_configured','active_paid_subscription',
  'paused','cancelled'
);
ALTER TABLE public.companies
  ADD COLUMN lifecycle_state public.company_lifecycle_state NOT NULL DEFAULT 'onboarding_free',
  ADD COLUMN api_health text NOT NULL DEFAULT 'unknown' CHECK (api_health IN ('unknown','ok','broken')),
  ADD COLUMN payment_status text,                 -- ok | past_due | failed
  ADD COLUMN billing_blocker_reason text,
  ADD COLUMN activation_attempted_at timestamptz;

CREATE TABLE public.subscription_activations (
  id uuid PK,
  company_id uuid REFERENCES companies NOT NULL,
  activated_at timestamptz DEFAULT now(),
  plan_name text, vehicle_count int, cycle text, amount_eur numeric,
  stripe_subscription_id text, stripe_invoice_id text,
  source text CHECK (source IN ('api_completion','admin_grant','manual'))
);
-- + GRANT + RLS (admins read, service_role all)
CREATE UNIQUE INDEX one_active_activation
  ON subscription_activations(company_id)
  WHERE source='api_completion';
```

Backfill: `lifecycle_state` afleiden uit huidige (`onboarding_completed_at`, `subscription_status`, `manual_status`) — eenmalig in dezelfde migratie.

### 7.2 RPC's
- `activate_paid_subscription(company_id)` SECURITY DEFINER — single source of truth.
- `transition_lifecycle(company_id, new_state, reason)` — interne helper met guard-tabel.

### 7.3 Edge functions (nieuw / aangepast)
- `chiron-test-batch` (bestaand): bij volledig succes en `environment='production'` → call `activate_paid_subscription`.
- `billing-activate` (nieuw): luistert op Postgres NOTIFY of via `pg_net` direct in RPC; doet Stripe-werk.
- `stripe-webhook` (nieuw, indien nog niet bestaand): handelt `invoice.payment_succeeded`, `invoice.payment_failed`, `customer.subscription.deleted`. Verify_jwt = false, signature check verplicht.

### 7.4 Frontend
- `useSubscription`: vervang `isTrialing/trialEnd` door `lifecycleState` en `apiHealth`. Backward-compat layer (1 sprint): `isTrialing = lifecycleState.startsWith('onboarding')` zodat oude consumers niet breken; daarna verwijderen.
- Nieuw `useLifecycleState(companyId)` met realtime channel zodat de transitie naar `active_paid_subscription` instant in alle tabs zichtbaar is.
- Verwijder/vervang i18n keys: `trial*` → `onboarding*` / `activation*` in nl/en/fr.
- Nieuwe component `<ActivationSuccessModal />` (one-shot, gemarkeerd via `ux_events`).
- Verwijder "7 dagen" + "trial" copy uit landing, pricing-sectie, hero-CTA's.

### 7.5 State-machine guard (server-side)
Validatie van toegestane transities in één tabel (`lifecycle_transitions(from, to, allowed bool)`) zodat client nooit een ongeldig state-pad kan triggeren — alle writes lopen via `transition_lifecycle`.

### 7.6 Migratiestrategie (rollout)
1. Migratie + backfill (nieuw kolom, alle bestaande klanten krijgen `active_paid_subscription` of `onboarding_*` afhankelijk van historiek).
2. Edge functions deployen, webhook URL in Stripe configureren.
3. UI uitrollen (banners + verwijderen trial-copy).
4. Feature-flag `ACTIVATION_VIA_API=true` zodat nieuwe registraties direct het nieuwe pad volgen; bestaande betalende klanten ongemoeid.
5. Na 14 dagen: trial-i18n-keys en `isTrialing` veld definitief verwijderen.

---

## Niet in scope (later)
- Prepaid credits / pay-as-you-go.
- Multi-currency.
- Marketplace tax compliance (Stripe Tax) — toevoegen wanneer EU buiten BE.
- A/B test "activate na 1 ride" vs "activate na testbatch".

## Deliverables overzicht
- 1 migratie (enum, kolommen, tabel, RPC's, backfill, RLS, GRANTs).
- 2 edge functions (`billing-activate`, `stripe-webhook`).
- 1 update aan `chiron-test-batch` (hook naar activate RPC).
- ~10 frontend files (banners, hook refactor, modal, i18n purge, sidebar progress).
- Update aan `send-onboarding-reminders` schedule (dag 3/7/14/30 in plaats van dag 5 fixed).

## Volgorde van implementatie (Sprint 3.5 ≈ 1 build-cyclus)
1. DB-migratie + backfill + RPC's.
2. `chiron-test-batch` hook + `billing-activate` edge function + Stripe webhook.
3. `useSubscription` refactor + realtime + nieuwe banners.
4. i18n purge + landing/onboarding copy.
5. Reminders + funnel events + admin Activation Funnel widget.

Goedkeuring nodig op:
- (a) Activatie pas bij **productie-testbatch** (niet test-env). ✓ aannemen tenzij anders.
- (b) Paused = read-only voor betalend-stuk, ritten blijven zichtbaar.
- (c) Geen creditcard vereist bij registratie (cf. huidig).
- (d) `billing_cycle` keuze + billing-details verplicht vóór activatie kan slagen (forceert step 4).
