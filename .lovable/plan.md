## Doel

Eén bron van waarheid voor bedrijfs- en contactgegevens. Gebruiker vult dezelfde data nooit twee keer in: account-registratie levert direct alle facturatievelden behalve het facturatieadres.

## Huidige duplicatie (bevestigd in codebase)

| Veld | Account (`companies`) | Billing (`company_billing_details`) |
|---|---|---|
| Bedrijfsnaam | `name` | `company_name` |
| BTW-nummer | `btw_number` | `vat_number` |
| Email | `contact_email` | `billing_email` |
| Contactpersoon | (alleen in `auth.users.raw_user_meta_data.full_name` + `company_registrations`) | `contact_name` |
| Adres / postcode / stad / Peppol | — | uniek voor billing |

De `BillingDetailsDialog` vraagt al die kolommen opnieuw, los van de account-data. De RPC `activate_manual_subscription` leest `company_billing_details` en valt om als die ontbreekt → tweede invoermoment is verplicht.

## Aanpak — geen nieuwe `billing_profiles` tabel, refactor de bestaande

We hergebruiken `company_billing_details` als pure **extensie** (adres + Peppol + optionele overrides). De redundante velden worden afgeleid uit `companies`. Eén schermwijziging en één RPC-aanpassing.

### 1. DB-migratie

- `companies` krijgt één nieuw veld: `contact_name text`. Populated bij registratie (uit `create-manager-user` edge function) en backfilled vanuit `company_registrations.contact_name`.
- `company_billing_details` blijft bestaan maar verliest verplichte status op de overlappende velden. Schema-aanpassing:
  - `company_name`, `vat_number`, `billing_email`, `contact_name` → `nullable` (overrides only).
  - Behoud `address_line1`, `address_line2`, `postal_code`, `city`, `country`, `peppol_id` als de unieke billing-data.
- View `v_company_billing` (security_invoker) die companies + billing_details samenvoegt met `COALESCE` zodat overrides werken:
  ```sql
  COALESCE(b.company_name, c.name)        AS company_name
  COALESCE(b.vat_number,   c.btw_number)  AS vat_number
  COALESCE(b.billing_email,c.contact_email) AS billing_email
  COALESCE(b.contact_name, c.contact_name) AS contact_name
  ```
- `activate_manual_subscription` RPC leest uit deze view i.p.v. direct uit `company_billing_details`. Het bestaat-check verandert in "address_line1 / city / postal_code aanwezig".

### 2. Edge function `create-manager-user`

- Zet `contact_name` op de `companies` row bij creatie (naast `company_registrations`).

### 3. Backfill (eenmalig)

- `UPDATE companies SET contact_name = cr.contact_name FROM company_registrations cr WHERE companies.kbo_number = cr.kbo_number AND companies.contact_name IS NULL`.
- Override-detectie: voor bestaande `company_billing_details` rows: zet `company_name=NULL` als gelijk aan `companies.name`, idem voor `vat_number`, `billing_email`, `contact_name`. Zo behouden we alleen echte overrides.

### 4. Frontend — `BillingDetailsDialog`

Nieuwe layout (één scherm, geen wizard):

```
Banner: "We gebruiken uw accountgegevens — vul alleen het facturatieadres aan."

[Read-only blok, lichte achtergrond]
  Bedrijf       Acme BV
  BTW           BE0123456789
  Contactpersoon Jan Janssen
  E-mail        jan@acme.be
  → kleine link "Andere facturatiegegevens gebruiken" (toggle)

[Adresvelden — altijd zichtbaar, verplicht]
  Straat en nummer *
  Adres regel 2
  Postcode *   Stad *
  Land *       Peppol ID (alleen tonen als BTW-nummer aanwezig)

[Footer] Annuleren | Opslaan en doorgaan
```

Toggle "Andere facturatiegegevens" ontvouwt 4 optionele inputs (company_name, vat_number, billing_email, contact_name) die als override worden gesubmit. Default = leeg → companies wint.

- `billingDetailsSchema` (`src/lib/billingDetails.ts`) wordt opgesplitst: alle "identity" velden worden `.optional()`, address-velden blijven verplicht. Server-side guard via RPC behoudt veiligheid.
- `useBillingDetails` queryt de nieuwe view voor het displayobject maar blijft `upsert`-en op `company_billing_details`.

### 5. SubscriptionTab

- `billingDetails` check vervangt door view-check: "address aanwezig?" — niet langer "hele rij aanwezig".
- Geen verdere wijzigingen aan plan-selectie of activate-flow.

### 6. Admin overview — optioneel, apart traject

Het tweede deel van het verzoek (`/admin/overview` aggregatie endpoint, SQL view) is een aparte performance-refactor en raakt de duplicatie-fix niet. Voorstel: **scope dit niet in deze plan-batch**. Na de UX-fix kunnen we in een vervolg een `get_admin_overview` RPC bouwen die companies+subscriptions+invoices+mrr in één call levert.

## Edge cases die we expliciet afhandelen

- **Bedrijfsnaam wijzigen** in `CompanyTab`: triggert automatisch nieuwe view-output, geen sync nodig (view = live join).
- **Override blijft staan**: als override-veld actief is en gebruiker wijzigt later companies.name, blijft override — wat de gewenste semantiek is ("ik wil afwijken").
- **Niet-BTW-bedrijven**: Peppol-veld verborgen wanneer `companies.btw_number IS NULL` én geen override.
- **Bestaande accounts zonder contact_name op companies**: backfill via SQL; fallback in view naar `(SELECT raw_user_meta_data->>'full_name' FROM auth.users …)` is niet nodig omdat `company_registrations` dezelfde data bevat.

## Volgorde van uitvoering

1. Migratie: nieuwe kolom, view, RPC update, backfill — alles in één migration file.
2. Update `create-manager-user` edge function.
3. Refactor `useBillingDetails` (lees uit view).
4. Refactor `billingDetailsSchema` (optionele identity-velden).
5. Herschrijf `BillingDetailsDialog` (read-only blok + adres + override toggle).
6. Verifieer `SubscriptionTab` flow met bestaande + nieuwe accounts.

## Resultaat

- Onboarding: 1 keer naam/email/contact invullen, 1 keer adres invullen. Klaar.
- DB: `companies` = identiteit, `company_billing_details` = adres + overrides. Geen duplicatie meer.
- RPC's en facturen blijven werken via de view.
