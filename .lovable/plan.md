## Doel

Van APEX Tracker het eenvoudigste taxi-platform van België maken door (1) churn afremmen met een echte retentie-flow, (2) gestructureerde feedback verzamelen om beslissingen op data te baseren, en (3) gebruikers proactief helpen zodat support-tickets dalen.

De roadmap is opgesplitst in 5 sprints, elk afzonderlijk opleverbaar en testbaar. Na elke sprint kan je beslissen of de volgende mag starten.

---

## Sprint 1 — Retentie-cancel-flow (HOOG impact / MIDDEL kost)

Vervangt de huidige éénkliks-annulering in `SubscriptionTab.tsx` door een 4-staps wizard. Pas in stap 4 wordt effectief geannuleerd.

**Stappen**
1. **Reden kiezen** (verplicht, radio): te duur · te weinig ritten · technische problemen · ontbrekende functie · overstap naar concurrent · bedrijf gestopt · andere.
2. **Optionele toelichting** (textarea, max 1000 tekens) + checkbox "contact opnemen mag".
3. **Persoonlijk retentie-aanbod** — dynamisch op basis van reden:
   - *te duur* → jaarabonnement aan **−50%** (one-time deal, 12 m) + downgrade naar kleiner plan.
   - *te weinig ritten* → **pauzeren 1/2/3 maanden** (self-service, hervat automatisch).
   - *technisch probleem* → "Plan een gratis support-call" (maakt ticket + e-mail naar taxi@frades.be met reden + bedrijfscontext).
   - *ontbrekende functie* → feature-request formulier + tijdelijke korting.
   - *overstap/bedrijf gestopt* → enkel pauze als optie.
4. **Bevestiging** met expliciete waarschuwing: data-retentie, einddatum toegang, knop "Ja, definitief annuleren" (destructive, 3 sec disabled countdown).

**Backend**
- Nieuwe tabel `cancellation_reasons` (company_id, user_id, reason_code, comment, offer_shown, offer_accepted, accepted_offer_type, contact_consent, created_at) — RLS: eigen company + admin.
- Nieuwe RPC `pause_my_subscription(_company_id, _months)` — self-service variant van `admin_pause_subscription`, met `resumed_at = now() + interval`.
- Nieuwe RPC `apply_retention_offer(_company_id, _offer_type, _payload)` — logt aanbod, past discount/jaarplan toe via bestaande `activate_manual_subscription`-pad.
- Cron-edge-function `auto-resume-paused-subscriptions` (dagelijks) zet gepauzeerde abonnementen terug actief wanneer `resumed_at <= now()`.

**UI**: `CancelSubscriptionWizard.tsx` (shadcn Dialog met stepper), i18n in nl/en/fr.

---

## Sprint 2 — Feedback-infrastructuur (HOOG / LAAG)

Eigen tabellen in Lovable Cloud, RLS-geïsoleerd. Géén externe tool.

**Tabellen**
- `user_feedback` — type (`nps` | `csat` | `feature_request` | `bug`), score (1-10 of 1-5), comment, context (route + entity_id), user_id, company_id, created_at.
- `ux_events` — event_name (`stuck_detected`, `error_shown`, `feature_used`, `onboarding_step_completed`, `help_opened`), payload jsonb, route, user_id, company_id, session_id, created_at. Lichte client-side tracker (geen externe SDK).
- `feature_flags` (optioneel later) voor gestuurde uitrol.

**Triggers in UI**
- **NPS** na 30 dagen actief gebruik en daarna elke 90 dagen — slide-in onderaan, dismissible.
- **CSAT** na elke succesvolle support-chat-sessie en na onboarding-voltooiing.
- **In-app feedback-knop** (Lightbulb-icoon) permanent in sidebar — opent `FeedbackDialog` met type-keuze.
- **Onboarding-survey** (1 vraag): "Wat hoop je vooral met APEX te bereiken?" → segmentatie.

**Admin dashboard tab "Voice of Customer"**: NPS-trend, CSAT-score, top-3 cancel-redenen (30/90d), feature-requests gerangschikt op stem-aantal, recente bugmeldingen.

---

## Sprint 3 — Proactieve hulp & vastloop-detectie (HOOG / MIDDEL)

**Detectie via `ux_events`** (server-side analyse, edge function dagelijks):
- 3+ Chiron-fouten in 24u → automatische e-mail + in-app banner "We zien dat je API-fouten hebt — bekijk onze gids of plan een call".
- Onboarding-stap >48u onaangeraakt → reminder-mail met directe deeplink.
- 0 ritten 7 dagen na onboarding-completion → "Hulp nodig om je eerste rit te registreren?" banner met video.
- Manager opent `SubscriptionTab` 3× zonder actie → toon retentie-tooltip met support-link.

**Contextuele help-tooltips**
- Naast elke complexe instelling (Chiron-credentials, voertuig-toewijzing, prijsregels) een `?`-icoon dat een popover opent met uitleg + link naar relevante kennisbank-pagina.
- Inline foutmelding-component `<SmartError>`: toont fout + waarschijnlijke oorzaak + 1-klik-actie (bv. "Hertest credentials", "Open support-chat").

**Verbeterde Chiron-foutmeldingen**: mapping van CH13xx-codes naar mensentaal + suggested fix (bestaat deels — uitbreiden met "Fix automatisch" knop waar mogelijk).

---

## Sprint 4 — Adaptive onboarding & activatie (MIDDEL / MIDDEL)

- **Voortgangsbalk** bovenaan onboarding met % voltooid + geschatte resterende tijd.
- **Skip-en-later** voor niet-blokkerende stappen (logo upload, branding) met persistente "onafgewerkt"-badge.
- **Onboarding adapts**: als KBO al door registratie ingevuld → stap overslaan; als 1 voertuig → toon "voeg er nog toe of ga verder".
- **Activatie-checklist widget** op dashboard na onboarding: ☐ Eerste chauffeur aangemaakt ☐ Eerste rit geregistreerd ☐ Eerste klant toegevoegd ☐ PWA geïnstalleerd. Verdwijnt bij 100%.
- **Welkomst-video** (60 sec) bij eerste login, dismissible.

---

## Sprint 5 — Risico-detectie & retentie-automation (MIDDEL / MIDDEL)

**Health-score per company** (cron, dagelijks → `companies.health_score` 0-100):
- ritten laatste 7d vs vorige 7d
- API-foutratio laatste 30d
- laatste login manager + drivers
- onbeantwoorde NPS-detractor (1-6)
- payment-failures

**Risico-tabel in admin** (rood/oranje/groen) met:
- automatische e-mail naar manager bij oranje (proactieve check-in)
- ticket naar Customer Success bij rood
- 1-klik "Plan support-call" knop

**Automatische e-mails** (via bestaande mail-queue):
- 7d na onboarding zonder rit
- 30d voor abonnementsverlenging (jaarklanten)
- Na elke gepauzeerde periode (heractivatie-mail)
- NPS-detractor follow-up binnen 24u

---

## Impact × kost matrix (samenvatting)

```text
                      LAAG kost      MIDDEL kost      HOOG kost
HOOG impact      S2 Feedback       S1 Cancel-flow   S3 Proactieve hulp
                                   S3 SmartError    (volledige scope)
MIDDEL impact    S4 Checklist      S4 Adaptive      S5 Health-score
                                   onboarding       automation
LAAG impact      Welkomst-video    Onboarding       —
                                   survey
```

**Aanbevolen volgorde**: S1 → S2 → S3 → S4 → S5. Na S1+S2 heb je al de grootste churn-reductie en data om de rest te onderbouwen.

---

## Technische notities

- Alle nieuwe tabellen volgen het project-patroon: GRANT → RLS → policies via `has_role` / `get_user_company_id`.
- `ux_events` schrijft via een batched edge-function (`POST /track-events`) om DB-load te beperken; client buffert 10 events of 5 sec.
- Retentie-aanbiedingen worden gelogd in `manual_subscription_audit` met action `retention_offer_*` voor audit.
- Alle nieuwe UI-strings krijgen sleutels in nl/en/fr (volgens `mem://technical/i18n-label-namespacing`).
- `SubscriptionTab.tsx` wordt opgesplitst: huidige cancel-knop → opent `CancelSubscriptionWizard`. Bestaande `cancel_my_subscription` RPC blijft, wordt enkel aangeroepen in stap 4.
- Geen wijzigingen aan Chiron-proxy of state-machine.
- Lovable AI Gateway gebruiken voor NL-reden-classificatie van vrije-tekst feedback (optioneel, S2-uitbreiding).

---

## Wat er NIET in zit (bewust)

- Externe analytics (PostHog, Mixpanel) — alles blijft in Lovable Cloud.
- Stripe-gebaseerde kortingscoupons — we werken via `manual_subscription` voor full control.
- A/B-testing framework — eerst data verzamelen, dan beslissen.
- AI-gedreven churn-predictie — pas zinvol met 6+ maanden `ux_events` data.

Na goedkeuring start ik met **Sprint 1** (cancel-flow + pauze-RPC + cancellation_reasons-tabel) en lever ik die volledig af voor we naar Sprint 2 gaan.