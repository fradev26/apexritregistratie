
# Audit: Onboarding, activatie & subscription lifecycle

Onderzochte bestanden: `useLifecycleState`, `useSubscription`, `OnboardingActivationBanner`, `ActivationSuccessModal`, `ManagerDashboardLayout`, `SettingsTab`, `SubscriptionTab`, `CancelSubscriptionWizard`, `GrantSubscriptionDialog`, `CompaniesTab`, alle `nl/en/fr.json` locales, marketing-pages, email-templates en Sprint 3.5-migratie.

Principe waaraan alles getoetst is: **"A user should never need to guess their subscription state."**

---

## A. Critical Confusion Issues (P0)

### A1. Twee gescheiden "source of truth" voor billing-status
`useSubscription` leest `companies.status` + `subscriptions`-tabel. `useLifecycleState` leest `companies.lifecycle_state` via RPC. Ze kunnen tegelijk:
- lifecycle = `api_configured` (= nog niet betalend) **én** `subscriptions.status='active'` (oud rij blijven hangen)
- lifecycle = `active_paid_subscription` **én** `useSubscription.subscribed = false` (subscriptions-rij niet sync)

Gevolg: SettingsTab kan "Onboarding actief / Gratis"-blok tonen terwijl de banner zegt "Je bent live!". 
**Fix:** `useSubscription` herschrijven als afgeleide van `useLifecycleState` (single source of truth). `subscribed = lifecycleState === 'active_paid_subscription' || isInternal`. Verwijder `companies.status`/`subscription_status` als billing-bron — alleen Admin-grant gebruikt het.

### A2. Marketing- en blog-pages beloven nog "7 dagen gratis"
Locale-keys nog actief:
- `nl.json` regel 2219 `"trial": "7 dagen gratis • Geen creditcard nodig"`
- regel 2425 `"7 dagen gratis uitproberen"`, 2496 `"Probeer APEX Tracker 7 dagen gratis"`
- regel 189 `"Start uw gratis proefperiode"`, 324, 479, 806, 1905, 2313
- meerdere `ChironKoppelingPage`, `TaxibedrijvenPage`, `ApiIntegratiePage`, `BlogIndex`, `ComplianceVlaanderenArticle`, `ArticleCTA` linken naar deze keys.

Een prospect klikt "Probeer gratis 7 dagen", registreert, en ziet vervolgens overal "Geen tijdslimiet — activeer wanneer je klaar bent". Direct vertrouwensverlies.
**Fix:** alle "7 dagen / proefperiode / trial / gratis uitproberen" copy vervangen door één consistent verhaal: *"Gratis tot je live gaat — je betaalt pas wanneer je Chiron-koppeling werkt."* Audit van EN + FR identiek uitvoeren.

### A3. SettingsTab toont nog `isTrialing`-blok dat semantisch onmogelijk is
`SettingsTab.tsx` regels 43, 222–264: rendert volledig `manager.settings.trialActive / trialBadge / trialEnds / trialEndsOn / addPaymentMethod`-tak, maar `useSubscription.isTrialing` is sinds Sprint 3.5 hard `false`. Tegelijk staan de NL-strings (regel 1713–1779) nog met inhoud "Onboarding actief / Gratis / Activatie volgt na API-koppeling" alsof het wél getoond wordt. Dode code + misleidende key-naamgeving die later weer per ongeluk wordt ingeschakeld.
**Fix:** dode `isTrialing`-tak weg, `manager.settings.trial*` keys hernoemen naar `manager.settings.onboarding*`, blok aansturen op `useLifecycleState.lifecycleState !== 'active_paid_subscription'`.

### A4. Activatie-moment is impliciet — geen "you will be charged now"-bevestiging
Trigger `trg_auto_activate_on_production` activeert het abonnement zodra de productie-credentials worden opgeslagen én de testfase oké is. De gebruiker drukt "Opslaan" en wordt zonder verdere klik betalende klant. `ActivationSuccessModal` verschijnt *achteraf*. Dat is een hard juridisch + UX-probleem.
**Fix:** een verplichte `ActivationConfirmDialog` voor het opslaan van productie-credentials:
- toont gekozen plan + cycle + bedrag excl/incl BTW
- toont eerste-facturatiedatum (= vandaag)
- expliciete knop *"Activeer abonnement en start facturatie"*
- annuleren = creds worden niet opgeslagen.
Pas na confirm gaat het naar de trigger. SuccessModal blijft daarna staan als bevestiging.

### A5. Banner-CTA navigeert naar URL die ManagerDashboardLayout niet leest
`OnboardingActivationBanner` doet `navigate('/manager?tab=api')` (en `?tab=settings`), maar `ManagerDashboardLayout` beheert `activeView` puur in local state — query param wordt nergens uitgelezen. Klik op "API koppelen" / "Hervatten" / "Gegevens invullen" / "Activeren" doet visueel niets als je al op `/manager` zit. Killer want dit zijn precies de CTA's die conversie naar betalend moeten drijven.
**Fix:** ofwel banner via render-prop `onNavigate(view)` (zoals ActivationSuccessModal al doet via `setActiveView`), ofwel `ManagerDashboardLayout` een `useSearchParams`-sync toevoegen die `activeView` initialiseert en bijwerkt.

### A6. `paused` en `cancelled` zijn niet zichtbaar in `useSubscription`
Een gepauzeerd of opgezegd account toont in SettingsTab nog altijd `subscribed=true` met "Abonnement actief"-badge (omdat `subscriptions.status='active'` blijft). Banner zegt tegelijk "Abonnement gepauzeerd". Directe tegenstrijdigheid.
**Fix:** zie A1 — afleiden uit `lifecycle_state`; voor `paused`/`cancelled` aparte badge ("Gepauzeerd tot dd/mm" / "Opgezegd — toegang tot dd/mm").

### A7. `billing-trial-ended` email-template nog in registry
`supabase/functions/_shared/transactional-email-templates/billing-trial-ended.tsx` bestaat en is geregistreerd. Als billing-cron deze ooit nog triggert, krijgt een klant "Je proefperiode is afgelopen" terwijl er geen proefperiode meer is.
**Fix:** template + registry-entry + cron-call verwijderen of vervangen door `activation-success` / `activation-blocked` templates.

---

## B. Copywriting fixes

| Locatie | Huidige tekst | Probleem | Voorgestelde tekst |
|---|---|---|---|
| Banner — onboarding_free / in_progress / api_not_configured | "Je gebruikt APEX Tracker gratis" + "Je abonnement wordt pas geactiveerd én gefactureerd wanneer de koppeling werkt — geen tijdslimiet, geen verrassingen." | Goed verhaal maar "gratis" zonder context kan suggereren freemium-forever. | "**Gratis tot je live gaat** — APEX Tracker is volledig gratis tijdens setup. Zodra je Chiron-koppeling werkt, start je abonnement en wordt je eerste factuur aangemaakt. Annuleer kosteloos vóór activatie." |
| Banner — api_configured | "Bijna klaar — activeer productie" + knop "Activeren" | "Activeren" suggereert UI-actie, maar opslaan van prod-creds = facturatie-start. Geen prijsindicatie. | Titel: "Klaar om live te gaan?" Body: "Je testfase is geslaagd. Bij het opslaan van je productie-credentials wordt je abonnement automatisch geactiveerd en wordt €X,XX/maand gefactureerd vanaf vandaag." Knop: "Naar productie-koppeling" |
| Banner — api_validating | "We sturen 10 testritten naar Chiron. Zodra alle 10 slagen wordt je abonnement automatisch geactiveerd." | "Automatisch geactiveerd" lijkt te suggereren: testfase = facturatie. Niet waar (testfase ≠ activatie; pas prod-creds). | "We sturen 10 testritten naar Chiron. Zodra alle 10 slagen kun je je productie-credentials opslaan — pas dan start je abonnement." |
| ActivationSuccessModal | "Je bent live! 🚀 … je abonnement loopt vanaf nu" | OK, maar mist concrete betaalinfo. | Voeg toe: "Eerste factuur: €X,XX excl. BTW — verstuurd naar billing@…" en "Volgende factuur: dd/mm/jjjj". |
| SettingsTab badge | `trialActive` / `trialBadge: "Gratis"` | Key heet "trial" terwijl er geen trial meer is. | Hernoem keys; label: "Gratis onboarding — nog niet gefactureerd". |
| Landing/marketing | "7 dagen gratis", "Geen creditcard nodig", "Gratis proefperiode" (15+ plekken) | Contradicts model + creditcard nooit gevraagd. | "Gratis tijdens setup — je betaalt pas zodra je Chiron-koppeling live is." (één key, hergebruikt). |
| Onboarding-FAQ NL regel 649 | "Je gebruikt APEX Tracker volledig gratis tijdens de onboarding — zonder tijdslimiet…" | Inhoud klopt, maar woord "onboarding" ≠ wat gebruiker leest in dashboard ("setup"). | Terminologie hard fixeren op één woord: **setup** (mens-leesbaar) of **onboarding** — kies één, gebruik overal. Voorkeur: "setup" in copy, "onboarding" als interne state. |
| Cancellation wizard (pause copy) | "Pauzeren 1/2/3 maanden" | Onduidelijk of facturatie pauzeert of toegang. | "Pauzeer facturatie + toegang: je betaalt 0 tijdens de pauze, je data blijft bewaard, je kan op elk moment hervatten." |
| AdminFullOnboardingDialog | (vermoedelijk nog "Trial 7 dagen") | Admins maken handmatig accounts; copy moet matchen. | "Account aangemaakt in `onboarding_free`. Activatie gebeurt zodra de klant productie-API-credentials opslaat." |

Audit-actie: dezelfde mapping toepassen op `en.json` en `fr.json` met identieke termen (`free during setup` / `gratuit pendant la configuration`).

---

## C. State logic issues

### C1. Te veel "pre-paid" states met onduidelijk onderscheid
`onboarding_free`, `onboarding_in_progress`, `api_not_configured` representeren alle drie "klant is nog gratis". Banner toont voor alle drie dezelfde copy → de drie states voegen niets toe voor gebruiker, en risico op DB-discrepanties (welke wordt wanneer gezet?).
**Fix:** consolideer naar 2 pre-paid states:
- `onboarding` (alles vóór succesvolle testfase)
- `ready_to_activate` (testfase OK, productie-creds nog niet opgeslagen)

### C2. `api_health = 'broken'` overlapt met lifecycle
Een `active_paid_subscription` met `api_health='broken'` is mogelijk maar wordt niet als aparte UX-status getoond. Gebruiker denkt "alles loopt" terwijl ritten falen.
**Fix:** als `isActive && apiHealth='broken'` → dedicated rode banner *"Je abonnement is actief, maar je Chiron-koppeling werkt niet meer. Ritten worden NIET geregistreerd bij MOW."* + knop "Herstel koppeling". Apart van OnboardingActivationBanner.

### C3. `payment_status` ('past_due'/'failed') wordt nergens in UI getoond
Veld bestaat in `companies` en in `useLifecycleState`-snapshot, maar geen enkele banner of badge gebruikt het. Klant met mislukte SEPA krijgt geen signaal.
**Fix:** wanneer `paymentStatus !== 'ok'`: rode banner met factuur-link + retry-CTA, en blokkeer cancel-flow tot bijbetaald.

### C4. SuccessModal triggert ook na admin-grant
`ActivationSuccessModal` luistert op `billingActivatedAt` veranderingen via realtime. Als een admin via `GrantSubscriptionDialog` een internal account upgrade, kan de modal bij die manager onverwacht poppen.
**Fix:** modal alleen tonen als `activation_source === 'api_completion'` (toevoegen aan `subscription_activations`-rij + RPC-output).

### C5. Geen idempotency-guard zichtbaar voor dubbele activaties
RPC `activate_paid_subscription` is volgens commentaar idempotent, maar geen unique-index op `subscription_activations(company_id) WHERE active`. Trigger kan bij snel achter elkaar opslaan van creds twee rijen + twee facturen genereren.
**Fix:** verifieer + voeg `UNIQUE (company_id) WHERE status='active'` toe (partial unique). Log + reject duplicates.

### C6. Admin-screens gebruiken nog `subscription_status='trialing'`
`GrantSubscriptionDialog` regel 168 en `CompaniesTab` regel 692 filteren/tonen status `trialing` — die waarde wordt sinds Sprint 3.5 nooit meer gezet, dus admins zien NULL of "active" zonder context van lifecycle.
**Fix:** in admin-tabellen kolom *"Lifecycle"* tonen met enum-badge i.p.v. `subscription_status`, en filter op `lifecycle_state`.

---

## D. UX improvements

### D1. "Activation Progress Bar" altijd zichtbaar tijdens onboarding
Vervang/aanvul banner met een vaste 4-stappen progress in dashboard-header zolang `!isActive`:
```
Bedrijf ✓ → Vloot ✓ → Facturatie ◯ → API & Activatie ◯
```
Klikbaar, voltooide stappen groen, huidige stap met "Volgende stap"-CTA. Geeft op elk scherm context.

### D2. Persistente status-badge in header
Naast `Demo Account`-badge altijd een lifecycle-badge tonen:
- `Gratis – setup` (grijs)
- `Klaar voor activatie` (geel)
- `Actief – betalend` (groen)
- `Gepauzeerd` (oranje) / `Opgezegd` (rood)
Met tooltip: "Volgende factuur dd/mm/jjjj, €X,XX excl. BTW".

### D3. Pre-activation confirm dialog (zie A4)
Verplichte modal vóór save van productie-creds met expliciete prijs + datum + checkbox "Ik begrijp dat mijn abonnement nu start en gefactureerd wordt".

### D4. Invoice-CTA in SuccessModal moet daadwerkelijk de factuur openen
Modal heeft knop "Bekijk factuur" → gaat naar `settings`-view. Beter: deep-link naar nieuw `?tab=settings&invoice=:id` met factuur direct open in dialog.

### D5. Onboarding-Help in tooltip op elke status
`HelpHint` (Sprint 3) toepassen op alle status-badges en banners zodat "?" → kort uitleg + link naar docs.

### D6. Email-flow herzien
Vervang `billing-trial-ended` door:
- `setup-stuck-7d` (zachte nudge, géén deadline)
- `activation-success` (factuur in bijlage)
- `activation-blocked` (testfase faalt 3× → support contact)

### D7. URL-state voor manager dashboard
`activeView` syncen met `?tab=` query param (zie A5). Maakt deep-links uit emails/admin-support mogelijk en lost de stille CTA-bug op.

---

## Implementatie-volgorde (voorgesteld)

1. **P0-blok (1 sprint)**: A1, A3, A5, A7 + C6 + B-copywriting purge (NL/EN/FR) — terminologie en source-of-truth gelijktrekken.
2. **A4 + D3** (pre-activation confirm) — kritisch voor billing-vertrouwen.
3. **C1, C2, C3** — state-model schoonmaken en `api_health`/`payment_status` zichtbaar maken.
4. **D1, D2** — progress bar + permanente badge.
5. **D6** — email-templates aligneren.

Geen code-wijzigingen gemaakt. Wacht op goedkeuring vóór implementatie. Wil je dat ik dit als **Sprint 3.6 (Lifecycle clarity)** in één blok uitvoer, of liever opgesplitst (eerst alleen P0)?
