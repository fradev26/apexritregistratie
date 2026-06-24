# SEPA-domiciliëringsmandaat (Billit) in onboarding

Doel: tijdens (en na) onboarding kan een manager een SEPA CORE mandaat ondertekenen. Het mandaat wordt opgeslagen in onze DB, gekoppeld aan Billit, en bepaalt of toekomstige `manual_invoices` automatisch via domiciliëring worden geïncasseerd in plaats van met een standaard betaalverzoek.

## 1. Datamodel

Nieuwe tabel `public.sepa_mandates` (1 actief mandaat per company):

- `company_id` (FK companies, unique waar status='active')
- `mandate_reference` (intern, bijv. `APEX-<companyId>-<yyyymmdd>`)
- `billit_mandate_id` (nullable, gevuld na sync)
- `status`: `pending_activation` | `active` | `revoked` | `failed`
- `mandate_type`: default `SEPA_CORE`
- `iban`, `bic` (nullable), `account_holder_name`, `account_country`
- `company_name_snapshot`
- `source`: `apex_onboarding_ui` | `apex_settings_ui` | `admin`
- `consent_ip`, `consent_user_agent`
- `signed_at`, `revoked_at`
- timestamps + RLS (manager van eigen company read/insert; service_role all; admin all)
- GRANTs voor authenticated + service_role

Extra kolom op `manual_invoices`:
- `payment_method`: `manual` | `sepa_direct_debit` (default `manual`)
- `sepa_mandate_id` (nullable FK)

Op `company_billing_details` (of `companies`) een afgeleide flag toevoegen is niet nodig — we leiden af via `sepa_mandates.status='active'`.

## 2. Edge functions

- `create-sepa-mandate` (verify_jwt = true)
  - Input: `{ iban, account_holder_name, account_country, accept_terms: true }`
  - Validatie (zod): IBAN-format/checksum, land in SEPA-zone, holder ≥ 2 chars, accept_terms = true
  - Insert row met `status='pending_activation'`, `consent_ip`/`user_agent` uit headers
  - Roep Billit `POST /v1/mandates` (of equivalent in `_shared/billit.ts`) → bewaar `billit_mandate_id`
  - Zet `status='active'`, `signed_at=now()` bij succes; anders `status='failed'` met error log in `billit_api_calls`
  - Verstuur bevestigingsmail via bestaande mail-flow

- `revoke-sepa-mandate` (manager + admin): markeer revoked + meld aan Billit.

- Update `send-manual-invoice-to-billit`:
  - Lees actief mandaat voor company; indien aanwezig én `payment_method='sepa_direct_debit'` (of company default), zet Billit order `PaymentMethod=SEPA_DD` + `MandateID`
  - Idempotency-contract blijft ongewijzigd

## 3. UI — onboarding

Nieuwe stap/sectie in manager onboarding flow (na bedrijfsgegevens, voor "klaar"):

**Component:** `src/components/manager/onboarding/SepaMandateStep.tsx`

Inhoud (NL/EN/FR via i18n) — exacte copy uit user-prompt:
- Uitleg-blok "Activeer domiciliëring voor jouw account"
- Toggle bovenaan:
  - ⭕ Later betalen (standaard factuur) — default
  - 🔵 Automatische domiciliëring (aanbevolen)
- Bij keuze "domiciliëring": formulier
  - IBAN (live formatting + validatie)
  - Naam rekeninghouder
  - Bedrijfsnaam (prefill uit company)
  - Land (select, default BE)
- 3 verplichte checkboxes (toestemming, gemachtigd, akkoord automatische afschrijving)
- Knop **"Mandaat activeren"** → roept `create-sepa-mandate`
- Success-state: groene bevestiging + "Je ontvangt een bevestiging per e-mail"
- "Wat gebeurt er daarna?"-lijst onderaan
- Disclaimer SEPA CORE EU

**Ook bereikbaar** via `SettingsTab` → nieuw blok "Betaalmethode & Domiciliëring" met huidige mandaat-status, IBAN gemaskeerd, knop "Mandaat intrekken".

## 4. Admin

In `InvoicesTab` detail-sheet: badge "Domiciliëring actief" tonen wanneer invoice via SEPA loopt; in company-detail (admin) een lijst van mandaten + status.

## 5. Validatie & security

- IBAN client-side validatie (mod-97), server-side herhalen
- Geen IBAN loggen in console; in `billit_api_calls` body bewaren is OK (al beveiligd)
- RLS: managers zien enkel mandaten van eigen company
- Audit trail in `admin_activity_log` voor admin-intrekkingen

## 6. Testen

- Unit: IBAN-validatie + zod schema
- Edge function test (analog aan `idempotency_test.ts`): meervoudige submits voor zelfde company → max 1 actief mandaat (DB unique constraint partial index)
- Integratie: dummy-Billit response, controleer dat `manual_invoices` met `payment_method='sepa_direct_debit'` een Billit order met `MandateID` aanmaakt

## 7. Rollout

1. Migratie `sepa_mandates` + extra kolommen
2. Edge functions create/revoke + Billit helper
3. UI onboarding-stap + settings-blok + i18n NL/EN/FR
4. Aanpassing `send-manual-invoice-to-billit`
5. Admin-zichtbaarheid
6. Tests + handmatige sandbox-check tegen Billit

## Open vragen

1. Moet domiciliëring **verplicht** zijn voor nieuwe klanten of optioneel (toggle)? Jouw prompt suggereert optioneel met aanbeveling — bevestig.
2. Eén mandaat per company of meerdere IBANs ondersteunen?
3. Bestaande klanten: één-malige e-mail/banner met uitnodiging om mandaat te activeren?
