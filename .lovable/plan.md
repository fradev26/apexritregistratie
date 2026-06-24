
# Plan: Stripe-koppeling + 7-daagse trial + Peppol B2B-facturatie

Gebaseerd op je keuzes:
- **Trial:** kaart vooraf vereist, auto-charge op dag 8
- **Bestaande klanten:** blijven op handmatige facturatie (geen migratie)
- **Betaalmethodes:** SEPA Direct Debit + Bancontact + Kredietkaart
- **Peppol/facturatie:** alle B2B-gegevens verplicht vóór trial-start

---

## 1. Nieuwe onboarding-flow (signup → trial → betalend)

```text
Stap 1: Account aanmaken (email + wachtwoord)
   ↓
Stap 2: Bedrijfsgegevens (verplicht, géén skip)
   - Bedrijfsnaam, KBO, BTW-nummer (BE0xxx.xxx.xxx, gevalideerd)
   - Facturatieadres (straat, nr, postcode, gemeente, land)
   - Facturatie-email (apart van login-email)
   - Peppol-deelnemer-ID (optioneel veld, default = 0208:KBO)
   ↓
Stap 3: Planselectie (Starter / Pro / Enterprise + voertuig-aantal)
   ↓
Stap 4: Stripe Checkout (mode=subscription, trial_period_days=7)
   - Verplichte betaalmethode (SEPA + Bancontact + Card)
   - tax_id_collection.enabled = true (BTW-nr in Stripe Customer)
   - billing_address_collection = required
   - customer.metadata = { company_id, kbo, peppol_id }
   ↓
Stap 5: Terug naar app → trial actief tot dag 7
   ↓
Dag 8: Stripe charged automatisch → invoice gegenereerd → Peppol verzonden
```

**Belangrijk:** zonder voltooide Stripe-checkout (= kaart/SEPA-mandaat) geen toegang tot Chiron-API-activatie.

---

## 2. Database-aanpassingen

**Nieuwe kolommen op `companies`:**
- `billing_email text` — apart van login-email
- `vat_number text` — gevalideerd BE-formaat (BTW-nr ≠ KBO)
- `peppol_participant_id text` — default `0208:{KBO zonder punten}`
- `billing_address_line1/line2/postal_code/city/country text`
- `trial_ends_at timestamptz`
- `requires_payment_method boolean default true` — false voor bestaande klanten (grandfathered)

**Nieuwe tabel `stripe_invoices`:**
- `id, company_id, stripe_invoice_id, invoice_number, amount, status, peppol_sent_at, peppol_status, peppol_message_id, pdf_url, created_at`
- Voor audit/dashboard van Peppol-verzending en betaalstatus

**RLS:** companies-scoped lezen voor managers, alles voor `platform_admin`.

**Grandfathering:** alle huidige companies krijgen `requires_payment_method = false` zodat ze niet geblokkeerd worden.

---

## 3. Stripe-configuratie

**Products & Prices** (her-aanmaken in Stripe als nog niet aanwezig, of bestaande price-IDs hergebruiken):
- Starter / Pro / Enterprise × monthly/yearly
- Currency: EUR
- Tax behavior: `exclusive` (excl. BTW — wij voegen 21% BE toe via Stripe Tax)

**Stripe Tax:**
- Inschakelen voor automatische BTW-berekening
- BE BTW-registratie configureren in Stripe dashboard
- `automatic_tax: { enabled: true }` op Checkout sessions
- Reverse-charge voor EU B2B met geldig BTW-nr werkt automatisch

**Checkout Session settings (nieuw):**
- `payment_method_types: ['card', 'bancontact', 'sepa_debit']`
- `mode: 'subscription'`
- `subscription_data.trial_period_days: 7`
- `subscription_data.trial_settings.end_behavior.missing_payment_method: 'cancel'`
- `payment_method_collection: 'always'` (kaart vereist vóór trial)
- `tax_id_collection: { enabled: true, required: 'if_supported' }`
- `billing_address_collection: 'required'`
- `customer_update: { address: 'auto', name: 'auto' }`
- `consent_collection.terms_of_service: 'required'`

**Customer Portal:** activeren met SEPA + Bancontact + Card als toegestane updates, factuurhistoriek inbegrepen.

---

## 4. Peppol-integratie via Stripe

Stripe Invoicing genereert PDF + heeft geen native Peppol-uitvoer. Twee opties:

**Optie A (aanbevolen): Stripe → eigen Peppol-relay**
- Stripe `invoice.finalized` webhook → edge function `forward-invoice-to-peppol`
- Edge function bouwt UBL 2.1 XML uit Stripe invoice + company.peppol_participant_id
- Verstuurt via een Peppol Access Point provider (bv. **Storecove**, **Ibanity Peppol**, of **Hermes**)
- Logt naar `stripe_invoices.peppol_status`

**Optie B: Stripe-app Peppol (bv. Storecove)**
- Direct installeren als app in Stripe dashboard, geen eigen code
- Minder controle, eenvoudiger setup

→ We bouwen **Optie A** met **Storecove** als default provider (best gedocumenteerd, supports BE Peppol Authority). API-key vereist via `add_secret`.

---

## 5. Edge Functions (nieuw + aangepast)

| Function | Doel | Auth |
|---|---|---|
| `create-trial-checkout` (nieuw) | Stripe Checkout session met trial + verplichte betaalmethode | JWT |
| `check-subscription` (bestaand, uitbreiden) | Sync trial_ends_at, payment_method_status, paid_until naar companies | JWT |
| `customer-portal` (bestaand) | Toegang tot Stripe Customer Portal | JWT |
| `stripe-webhook` (bestaand, uitbreiden) | Handle: `customer.subscription.trial_will_end` (dag 6 reminder), `invoice.finalized` (→ Peppol), `invoice.payment_failed` (→ block + mail), `invoice.paid` (→ unblock) | Signature |
| `forward-invoice-to-peppol` (nieuw) | UBL XML genereren + Storecove API call | Service role (intern) |
| `validate-vat-number` (nieuw) | VIES SOAP call om BE BTW-nr te valideren tijdens onboarding | JWT |

---

## 6. UI-aanpassingen (manager dashboard)

**Onboarding wizard** (`ManagerOnboarding.tsx`):
- Nieuwe stap "Facturatiegegevens" tussen "Bedrijf" en "Abonnement"
- BTW-validatie via VIES (groen vinkje als geldig)
- Adres-autocomplete (al aanwezig via Mapbox)
- Peppol-ID auto-fill uit KBO

**Abonnementspagina:**
- Trial-status banner met countdown ("Nog 5 dagen trial — wordt automatisch €X.XX afgeschreven op DD/MM")
- "Betaalmethode wijzigen" knop → Customer Portal
- Facturen-lijst met Peppol-status badge (verzonden ✓ / pending / failed)
- Cancel-knop → bevestigingsdialoog met einddatum

**Blocking-flow:**
- Bij `invoice.payment_failed` (na Stripe-retries): banner "Factuur onbetaald — Chiron-API gepauzeerd" met "Betalen" CTA → Customer Portal
- Bestaande `lifecycle_state` machine uitbreiden met `payment_overdue` state

---

## 7. Email-triggers (via bestaande transactional email systeem)

Nieuwe templates:
- `trial-started` — bevestiging + uitleg dag 8
- `trial-ending-soon` — dag 6 reminder
- `invoice-paid` — met PDF + Peppol-bevestiging
- `invoice-payment-failed` — duidelijke "betaal nu" CTA
- `subscription-cancelled` — bevestiging + einddatum

---

## 8. Beveiliging & compliance

- VIES BTW-validatie verplicht (anders geen reverse-charge mogelijk)
- Webhook signature verification (al aanwezig)
- Peppol XML conform BE Peppol BIS Billing 3.0
- KBO-format validatie BE0xxx.xxx.xxx + checksum
- GDPR: Stripe Customer Portal regelt zelf data-toegang voor klant

---

## 9. Roll-out fasering

**Fase 1 — Database + Stripe setup** (1 migratie)
- Schema-uitbreiding, grandfathering bestaande klanten

**Fase 2 — Onboarding-flow nieuwe klanten**
- Facturatiegegevens-stap + Checkout met trial
- Test met intern testaccount

**Fase 3 — Webhook + Peppol**
- Storecove-koppeling + invoice forwarding
- Manueel testen met eerste echte trial-conversie

**Fase 4 — UI polish + emails**
- Trial-banner, factuur-overzicht, betaal-faal-blocking
- Email-templates

**Fase 5 — Monitoring**
- Admin dashboard tab "Stripe & Peppol" met drift detection, failed Peppol-verzendingen, openstaande facturen

---

## 10. Wat ik nog van jou nodig heb vóór bouw

1. **Stripe secret key** — al aanwezig in secrets? (check tijdens build) Zo niet → `add_secret`
2. **Peppol provider keuze** — akkoord met **Storecove**? (€-kosten ~€0.20/factuur, gratis tier 100/maand) Of voorkeur voor Ibanity/Hermes?
3. **Trial-prijs op dag 8** — moet de eerste factuur pro-rata zijn of volledige eerste maand? (Stripe default = volledig vanaf charge-moment)
4. **Plan-IDs in Stripe** — moet ik de bestaande Stripe products hergebruiken of nieuwe aanmaken passend bij `pricing_plans` tabel?
5. **Bestaande klanten** — bevestig: blijven 100% op handmatige facturatie, geen optionele migratie-link? (later toevoegen kan altijd)
