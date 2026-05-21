# Admin Full Onboarding Wizard

Doel: admins kunnen een klant volledig onboarden in één wizard, end-to-end, atomisch, zonder bestaande Stripe/manual/onboarding flows te dupliceren.

## Aanpak in het kort

Uitbreiden van de bestaande `GrantSubscriptionDialog` tot een nieuwe **`AdminFullOnboardingDialog`** (4 stappen) bovenop de bestaande edge function `admin-grant-subscription` (uitgebreid, niet vervangen). Alle subscription-logica blijft in `admin_grant_manual_subscription` RPC + `get_effective_subscription` resolver. Stripe-onboarding gebeurt via een gegenereerde checkout-link die naar de klant gemaild wordt — admin "kiest" Stripe maar de betaling blijft bij de klant (verplicht, kan niet anders).

## Wizard stappen (UI)

```text
[1 User & Company] → [2 Bedrijfsgegevens] → [3 Abonnement] → [4 Review & Submit]
```

**Stap 1 — User & Company**
- User: bestaand zoeken (huidige `admin-search-managers`) OF nieuw (email/naam/phone)
- Company: bestaand selecteren OF nieuw aanmaken (alleen naam + KBO hier, rest in stap 2)
- Live email-check via bestaande `admin-check-email`
- Bij bestaande user zonder actieve account → tonen "Setup email wordt opnieuw verstuurd"

**Stap 2 — Bedrijfsgegevens**
- Velden identiek aan manager onboarding `CompanyTab`:
  - naam, KBO, BTW, contact_email, contact_phone
  - exploitatievergunning_nummer (optioneel — banner blijft tonen tot ingevuld via bestaande `MissingExploitatieBanner` / `useCanStartRides`)
  - billing details (adres/postcode/stad) → opgeslagen in `company_billing_details`
- Bij bestaande company: velden voor-ingevuld + bewerkbaar
- Validatie identiek aan onboarding (zelfde zod schema's hergebruiken uit `CompanyTab` — schema's extraheren naar `src/lib/onboardingValidators.ts` voor hergebruik)

**Stap 3 — Abonnement (verplicht)**
- Radio: **Manual** (default) of **Stripe checkout sturen**
- Beide tonen: plan + voertuig aantal + cyclus
- Manual: extra velden starts_at/ends_at/reason/replace
- Stripe: enkel plan+voertuigen+cyclus → wizard genereert checkout URL en stuurt deze in de welkomstmail
- Resolver `get_effective_subscription` wordt gebruikt om conflicten te detecteren (toon waarschuwing als al actief)

**Stap 4 — Review & Submit**
- Volledige samenvatting (user, company, billing, subscription)
- Per-sectie "Bewerken" knop → terug naar betreffende stap
- Submit knop → één call naar uitgebreide edge function
- Loading state per substap (user → company → billing → subscription → email)
- Bij failure: rollback summary + retry mogelijkheid

## Backend wijzigingen

### Edge function: `admin-full-onboarding` (nieuw, naast bestaande)

Wrapper die de bestaande building blocks atomisch sequenced uitvoert. Niet de bestaande `admin-grant-subscription` slopen — die blijft voor "snel grant".

Stappen (in transactie waar mogelijk, anders compensating actions):
1. Resolve/create auth user (zelfde logica als nu)
2. Resolve/create company + update bedrijfsgegevens (naam/KBO/BTW/EV/contact)
3. Upsert `company_billing_details`
4. Subscription:
   - **manual** → `admin_grant_manual_subscription` RPC (bestaand)
   - **stripe** → `stripe.checkout.sessions.create` (subscription mode, customer_email, success/cancel URL, metadata.company_id) → URL teruggeven
5. Markeer `onboarding_completed_at = now()` indien stap 1-3 + manual-sub geslaagd
6. Verstuur welkomstmail via bestaande `send-manager-credentials-email` (uitbreiden met optionele `checkoutUrl` voor Stripe-pad)
7. Audit log entry in `admin_activity_log` met action `full_onboarding_completed`

**Atomiciteit**: indien stap N faalt, rollback van eerder gecreëerde resources die deze run heeft aangemaakt (track `created_user_id`, `created_company_id`). Bestaande resources worden nooit verwijderd. Subscription failure → company + user blijven bestaan maar `onboarding_completed_at` blijft NULL en error wordt teruggegeven met "retry" optie.

### Geen DB migratie nodig
Alle benodigde kolommen bestaan al (`exploitatievergunning_nummer`, `company_billing_details`, `manual_*`, `onboarding_completed_at`).

## Frontend wijzigingen

- **Nieuw**: `src/components/admin/dialogs/AdminFullOnboardingDialog.tsx` (wizard met 4 stappen, hergebruikt user/company search + plan picker uit `GrantSubscriptionDialog`)
- **Nieuw**: `src/lib/onboardingValidators.ts` — extract zod schemas uit `CompanyTab` voor herbruikbare validatie
- **Edit**: `src/components/admin/tabs/CompaniesTab.tsx` — nieuwe knop "Klant volledig onboarden" naast bestaande "Grant subscription"
- **Edit**: `src/i18n/locales/{nl,en,fr}.json` — wizard labels onder `admin.fullOnboarding.*`
- **Behoud**: `GrantSubscriptionDialog` als snelle shortcut

## Edge cases (afgedekt)

| Case | Gedrag |
|---|---|
| Bestaande user + bestaande company | Hergebruik, geen create, alleen update velden |
| User bestaat maar email_confirmed=false | Banner + automatische resend via `admin-resend-setup-email` |
| Subscription faalt | User+company blijven; `onboarding_completed_at=null`; foutmelding + retry-knop in wizard |
| Email faalt | Onboarding markeert succes; aparte "Resend welcome email" knop in result-scherm |
| Stripe sub al actief, admin kiest manual | Resolver detecteert conflict → toont waarschuwing in stap 3, blokkeert submit tenzij `replace_existing` |
| EV nummer leeg | Toegestaan; bestaande `useCanStartRides` blokkeert rit-start later |

## Acceptatie

- Admin doorloopt 4 stappen en submit → user kan inloggen, company actief, subscription resolved via `get_effective_subscription`
- Geen wijziging in normale manager onboarding flow
- Stripe en manual subscriptions blijven werken via bestaande paden
- Atomische rollback bij subscription failure (geen weeskinderen)
- Identieke validatie als manager onboarding (gedeeld zod-schema)

## Out of scope

- Bulk onboarding (meerdere klanten tegelijk)
- Document upload (rijbewijs/voertuigpapieren) — blijft klantverantwoordelijkheid
- Driver/vehicle setup — admin onboardt enkel tot stap 2 van klant-onboarding; klant vult fleet zelf in
