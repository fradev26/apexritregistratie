
# APEX Onboarding Flow — Minimalistisch ontwerp

## Stap 1 — Vereiste factuurvelden (analyse)

### A. MUST HAVE — geldige B2B factuur (EU)
Wettelijk minimum volgens EU BTW-richtlijn 2006/112/EC + Belgische facturatieregels:

| Veld | Reden |
|---|---|
| `company_name` | Wettelijke naam koper — verplicht op factuur |
| `vat_number` (BTW) | Vereist voor B2B intracommunautair + reverse charge; bepaalt of factuur met/zonder BTW |
| `address_line1` | Adres koper — verplicht factuurelement |
| `postal_code` | Onderdeel adres + bepaalt belastingjurisdictie |
| `city` | Onderdeel adres |
| `country` (ISO-2) | Bepaalt BTW-regime (binnenland / intra-EU / export) |
| `billing_email` | Bezorgkanaal e-factuur (Billit verstuurt PDF/UBL hier) |

### B. MUST HAVE — SEPA domiciliëring (alleen bij keuze)
Volgens SEPA Core Direct Debit Rulebook:

| Veld | Reden |
|---|---|
| `iban` | Verplicht — rekening die gedebiteerd wordt |
| `account_holder_name` | Verplicht — naam debtor op mandaat |
| `mandate_reference` | Uniek mandaatID — auto-gegenereerd via `FRADES-2026-NNNNNN`, geen user input |
| (impliciet) mandaat-acceptatie | Checkbox + datum — juridische basis SEPA-incasso |

> BIC is sinds SEPA 2016 niet meer verplicht binnen EU → niet vragen.

### C. MUST HAVE — Billit integratie
Billit vereist bovenop A:
- `company_name`, `vat_number`, `address_line1`, `postal_code`, `city`, `country`, `billing_email` — dekt zich al met A. Geen extra velden.
- Peppol-routering: Billit valt automatisch terug op BTW-nummer als endpoint → géén `peppol_id` nodig in onboarding.

### D. SHOULD HAVE (NIET in onboarding — later via instellingen)
`address_line2`, `contact_name`, `contact_phone`, `peppol_id`, `peppol_scheme_id`, `exploitatievergunning_nummer`, custom factuurreferentie, alternatief facturatie-emailadres.

---

## Stap 2 — Compacte onboarding flow

```text
┌─────────────────────────────────────────────────────────────┐
│  Registratie (auth)  →  4 onboarding-stappen  →  API-gate   │
│                                                  → Dashboard │
└─────────────────────────────────────────────────────────────┘
```

### Stap 1/4 — Bedrijf (identiteit)
**Velden:** `company_name`, `kbo_number`, `vat_number`
- `company_name` — wettelijke naam op factuur
- `kbo_number` — wettelijke identificatie BE-onderneming + Chiron-vereiste
- `vat_number` — bepaalt BTW-regime op uitgaande facturen (kan auto-afgeleid uit KBO via `BE` + 10 digits)

### Stap 2/4 — Facturatieadres
**Velden:** `address_line1`, `postal_code`, `city`, `country` (default BE), `billing_email`
- Alleen velden die wettelijk op de factuur moeten + bezorgkanaal e-factuur

### Stap 3/4 — Abonnement & betaalwijze
**Keuze:** `payment_method` = `manual_transfer` | `sepa_direct_debit`
- Geen velden bij keuze "manual_transfer" → klaar.
- Bij keuze "sepa_direct_debit" → conditioneel sub-formulier:
  - `iban`
  - `account_holder_name`
  - Checkbox "Ik machtig FRADES BV tot SEPA-incasso" (mandate acceptance)
  - `mandate_reference` wordt **server-side** gegenereerd (`FRADES-2026-NNNNNN`) — niet getoond als invulveld
  - `mandate_prefix` is door Frades vooraf ingesteld → niet aan klant vragen

### Stap 4/4 — Vloot (Chiron-context)
**Velden:** minstens 1 voertuig + 1 chauffeur (bestaande flow behouden — buiten facturatie-scope)

### Gate na onboarding — API-koppeling
**Bestaande `ApiGateScreen`** — Chiron test + productie credentials. Pas hierna toegang tot dashboard. Abonnement wijzigen/stopzetten blijft toegankelijk.

---

## Samenvatting minimale velden + reden

### Onboarding vraagt:
| Veld | Stap | Waarom |
|---|---|---|
| `company_name` | 1 | Verplicht factuurelement |
| `kbo_number` | 1 | Belgische ondernemingsidentificatie + Chiron |
| `vat_number` | 1 | Bepaalt BTW-regime EU-facturatie |
| `address_line1` | 2 | Verplicht factuuradres |
| `postal_code` | 2 | Verplicht factuuradres |
| `city` | 2 | Verplicht factuuradres |
| `country` | 2 | Bepaalt BTW-regime |
| `billing_email` | 2 | E-factuur bezorging (Billit) |
| `payment_method` | 3 | Determineert SEPA-flow |
| `iban` | 3 (cond.) | SEPA-incasso debit account |
| `account_holder_name` | 3 (cond.) | SEPA debtor identificatie |
| mandate acceptance | 3 (cond.) | Juridische basis SEPA |

### Onboarding vraagt NIET (later in instellingen):
`address_line2`, `contact_name`, `contact_phone`, `peppol_id/scheme`, `exploitatievergunning`, BIC, mandate prefix, custom factuurreferenties.

---

## Implementatie-impact (technisch)

**Wijzigingen t.o.v. huidige onboarding:**
1. `useOnboardingProgress` — terug naar 4 vereiste stappen (Company, Address+Email, Subscription+Billing-combo, Fleet); API verhuist naar gate (al gedaan).
2. **Samenvoegen** huidige stap 2 (Subscription) + stap 3 (Billing): één stap "Abonnement & betaalwijze" met conditionele SEPA-velden.
3. `CompanyTab` — verwijder `contact_email` en `contact_phone` uit onboarding-checklist (verplaats naar settings-only sectie).
4. `CompanyTab` — `exploitatievergunning` blijft optioneel, niet in onboarding-checklist.
5. Nieuwe gecombineerde tab `SubscriptionBillingTab` of conditionele uitbreiding van bestaande Subscription-tab met SEPA-mini-form (IBAN + houder + mandate checkbox). Mandate reference wordt server-side toegekend bij activatie.
6. Billing-adres komt in aparte stap "Facturatieadres" (`address_line1`, `postal_code`, `city`, `country`, `billing_email`) — herbruik `useBillingDetails` met gereduceerd zod-schema voor onboarding (`billingDetailsSchema.pick(...)`).
7. `get_onboarding_status` RPC uitbreiden: `has_billing_address`, `has_payment_method_chosen` (en bij SEPA: `has_active_mandate`).
8. i18n NL/EN/FR — nieuwe labels per stap + reden-tooltips.

**Niet gewijzigd:** API-gate (`ApiGateScreen`), Fleet-stap, SEPA mandate-generator (`generate_sepa_mandate_reference`), Billit-integratie payload (gebruikt al bestaande velden).

**Acceptatiecriteria:**
- Onboarding telt exact 4 verplichte stappen vóór de API-gate.
- Bij `manual_transfer` worden 0 SEPA-velden gevraagd.
- Bij `sepa_direct_debit` worden exact IBAN + houder + checkbox gevraagd; reference auto-gegenereerd.
- Geen `contact_phone`, `address_line2`, `peppol_*` of `exploitatievergunning` in onboarding.
- Billit kan een factuur aanmaken met alleen de onboarding-data zonder fallback-errors.
