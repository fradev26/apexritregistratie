
# Directe Billit → Peppol implementatie

## 1. Root-cause analyse (huidige situatie)

- **Geen directe Billit-integratie.** `stripe-webhook` leest enkel `invoice.metadata.billit_status` / `peppol_status` terug. Verzending gebeurt impliciet door de Billit Stripe-app — wij hebben geen controle over mapping, validatie of foutafhandeling.
- **Peppol-identifier nu impliciet.** Migratie `20260624131941` voegde wel `companies.peppol_participant_id` toe (autofill `0208:<KBO>`) maar wordt nergens naar Billit doorgestuurd; `company_billing_details.peppol_id` is een los vrij tekstveld dat enkel in de Stripe-customer-sync zit.
- **Geen blokkerende validatie** vóór factuur verstuurd wordt. Onvolledige bedrijven (geen adres, geen BTW, geen Peppol-endpoint) kunnen vandaag toch een Stripe-factuur genereren.
- **Geen audit-trail** van Billit API-calls (status, request/response, fouten).

## 2. Mapping-overzicht (Stripe → Billit Order POST)

| Stripe veld | Billit veld | Bron |
|---|---|---|
| `invoice.number` | `OrderNumber` + `Paymentreference` (fallback) | Stripe |
| `invoice.metadata.billit_order_paymentreference` | `Paymentreference` (override) | Metadata |
| `invoice.effective_at` ?? `invoice.created` | `OrderDate` (IssueDate) | Stripe |
| `invoice.due_date` | `ExpiryDate` | Stripe |
| `invoice.currency` | `Currency` | Stripe |
| `invoice.subtotal` / `tax` / `total` (÷100) | `TotalExcl` / `TotalVAT` / `TotalIncl` (afgeleid uit lijnen, gevalideerd vs. Stripe) | Stripe |
| `invoice.metadata.billit_order_reference` | `OrderReference` | Metadata |
| `invoice.metadata.billit_buyer_reference` | `OrderTitle` / `YourReference` | Metadata |
| `invoice.lines[].description` | `OrderLines[].Description` (+ periode-suffix `Periode: yyyy-mm-dd → yyyy-mm-dd`) | Stripe |
| `invoice.lines[].quantity` | `OrderLines[].Quantity` | Stripe |
| `invoice.lines[].amount_excluding_tax÷qty` | `OrderLines[].UnitPriceExcl` | Stripe |
| `invoice.lines[].tax_rates[0].percentage` | `OrderLines[].VATPercentage` | Stripe |
| `invoice.lines[].period.{start,end}` | `OrderLines[].InvoicePeriod.{StartDate,EndDate}` | Stripe |
| `invoice.lines[].discount_amounts[]` | extra negatieve `OrderLine` (zelfde VAT%) | Stripe |
| `invoice.shipping_cost.amount_subtotal` | extra `OrderLine` (`Type=shipping`) | Stripe |
| `invoice.invoice_pdf` (gedownload) | `OrderAttachments[]` als base64 PDF | Stripe |
| `customer.name` ?? `company_billing_details.company_name` | `Customer.Name` | DB + Stripe |
| `customer.email` ?? `billing_email` | `Customer.Email` | DB |
| `customer.address` ?? merged billing-view | `Customer.Address.{Street,Zipcode,City,CountryCode}` | DB |
| `customer.shipping.address` | `Customer.ShippingAddress` (optioneel) | Stripe |
| `customer.tax_ids[]` ?? `vat_number` | `Customer.VATNumber` | DB |
| afgeleid (zie §3) | `Customer.PEPPOL.EndpointID` + `EndpointSchemeID` | DB |

## 3. Peppol-identifier (kritisch antwoord op vraag)

**Waar opgeslagen:** drie velden samengevoegd in deze prioriteitsvolgorde:

1. `company_billing_details.peppol_id` (overschrijfbare manager-override, format `<scheme>:<value>` bv. `0208:0123456789`).
2. `companies.peppol_participant_id` (auto-gefilled `0208:<KBO>` voor BE).
3. Afgeleid uit `companies.btw_number` → scheme `9925` (BE VAT, gebruikt door PEPPOL voor Belgische BTW).
4. Fallback `companies.kbo_number` → `0208:<KBO>` (CBE / KBO scheme).

**Vertaling naar Billit:** nieuwe helper `resolvePeppolIdentifier(company, billing)` splitst de string in `{schemeID, endpointID}` en stuurt door als:

```jsonc
"Customer": {
  "PEPPOL": {
    "EndpointSchemeID": "0208",      // 0208 | 9925 | 0088 | GLN | …
    "EndpointID": "0123456789",
    "Identifiers": [
      { "Type": "Billit_Identifier_0208", "Value": "0123456789" },
      { "Type": "Billit_Identifier_VAT",  "Value": "BE0123456789" }
    ]
  }
}
```

Billit gebruikt `EndpointSchemeID` + `EndpointID` om de ontvanger op het Peppol-netwerk te routeren. De `Identifiers`-array stuurt redundante mappings mee voor SMP-lookup.

## 4. Geplande wijzigingen

### A. Database (één migratie)

- `company_billing_details`: kolommen `peppol_scheme_id` (text, enum-check: `0208|9925|0088|0192|GLN|VAT`), `peppol_endpoint_id` (text). Bestaande `peppol_id` wordt backfilled door split op `:`.
- `stripe_invoices`: kolommen `billit_order_id`, `billit_status`, `billit_last_error`, `billit_last_attempt_at`, `billit_attempts` (int).
- Nieuwe tabel `billit_api_calls` (append-only audit log: `id, company_id, stripe_invoice_id, request_payload jsonb, response_status int, response_body jsonb, success bool, error_codes text[], created_at`) met GRANTs + RLS (admin-read, service_role-all) + INSERT/UPDATE/DELETE-blocker trigger zoals `chiron_api_calls`.
- View `v_company_billing` uitgebreid met `peppol_scheme_id`/`peppol_endpoint_id`.
- RPC `assert_billing_complete(company_id)` die alle verplichte velden checkt en bij ontbreken een gestructureerde `jsonb` met missing-fields teruggeeft.

### B. Edge functions

1. **`send-invoice-to-billit`** (nieuw, `verify_jwt = false`, getriggerd door `stripe-webhook` op `invoice.finalized`).
   - Haalt Stripe-invoice + lines + customer op (volledig, met `expand: ['lines.data.tax_amounts','lines.data.discount_amounts','customer.tax_ids']`).
   - Roept `assert_billing_complete` aan; bij missing → upsert `stripe_invoices.billit_status='blocked'` + `peppol_status='blocked'` + `billit_last_error` met human-readable nl-tekst, **geen** POST naar Billit.
   - Bouwt order-payload via helper `buildBillitOrder()` (zie §2 mapping), POST `https://api.billit.be/v1/orders` met header `apiKey: ${BILLIT_API_KEY}`, `partyID: ${BILLIT_PARTY_ID}`.
   - Bij 2xx: extract `OrderID` → `billit_order_id`, `billit_status='created'`. Optionele tweede call `POST /v1/orders/{id}/commands/send` met `Transporttypes=['Peppol']`.
   - Append-only log in `billit_api_calls`.
   - Retry-policy: `fetchWithRetry` 3× exponential backoff (bestaand patroon uit chiron-proxy).
   - Idempotency: skip als `billit_order_id` al gezet voor dit `stripe_invoice_id`.

2. **`stripe-webhook`** aanpassing: na succesvolle `upsertInvoice` op event `invoice.finalized` of `invoice.paid` (configurable), invoke `send-invoice-to-billit` async (fire-and-forget met log).

3. **`retry-billit-invoice`** (nieuw, admin-only): handmatige retry vanuit Admin UI voor `peppol_status IN ('blocked','failed')`.

### C. Frontend

- **`BillingDetailsDialog`**: nieuwe sectie "Peppol-routering" met
  - select `peppol_scheme_id` (0208 KBO, 9925 BE VAT, 0088 GLN, 0192 NO ORG, GLN, VAT)
  - input `peppol_endpoint_id` met live-format-hint per scheme
  - preview-badge "Routering: `0208:0123456789` → Peppol-netwerk OK"
  - zod-schema in `src/lib/billingDetails.ts` uitbreiden (`peppol_scheme_id`, `peppol_endpoint_id`) en `peppol_id` deprecaten als computed.
- **`StripeInvoicesList`** (manager): badge `Geblokkeerd – ontbrekende velden` met tooltip uit `billit_last_error`.
- **`StripeMonitoringTab`** (admin): nieuwe sectie "Billit verzending" met counts `blocked` / `failed` / `pending` / `sent`, tabel met retry-knop die `retry-billit-invoice` aanroept, en preview van laatste request/response uit `billit_api_calls`.

### D. Validatie (blokkerend vóór Billit-call)

Velden die `assert_billing_complete` afdwingt: `company_name`, `vat_number` (BE-formaat), `address_line1`, `postal_code`, `city`, `country`, `billing_email`, `peppol_scheme_id` + `peppol_endpoint_id`, en op invoice-niveau: `invoice.number`, `currency`, `due_date`, minstens 1 line met `description` + `tax_rates`. Bij fail → duidelijke nl-foutmelding in admin + e-mail naar `platform_admin`.

### E. Secrets

Aanvragen via `add_secret`: `BILLIT_API_KEY`, `BILLIT_PARTY_ID`, `BILLIT_BASE_URL` (default `https://api.billit.be`, sandbox optioneel `https://api.sandbox.billit.be`).

### F. Billit Stripe-app deactiveren

Documenteren in `docs/`: gebruiker moet de Billit Stripe-app uitschakelen op het Stripe-dashboard zodra deze flow live is, anders dubbele Peppol-verzending. Geen code-impact; instructie in admin-banner tot toggle `BILLIT_DIRECT_MODE=true` (env-var) gezet is.

## 5. Validatierapport (na implementatie)

| Check | Manier |
|---|---|
| Mapping veld-per-veld | Unit-tests `buildBillitOrder.test.ts` met fixture-invoices (subscription, met korting, met shipping, met periode) |
| Peppol-routing | Sandbox-call Billit → verifieer `Customer.PEPPOL.EndpointID` aanwezig in response |
| Validatie blokkeert | Edge-function-test met company zonder `peppol_endpoint_id` → verwacht `billit_status='blocked'`, geen POST |
| Idempotency | Twee opeenvolgende webhook-events → 1 Billit order |
| Audit | `billit_api_calls` bevat 1 entry per attempt, INSERT-only afgedwongen door trigger |
| End-to-end | Stripe CLI: `stripe trigger invoice.finalized` met testklant → Billit sandbox order zichtbaar, Peppol delivery confirmed |

## 6. Blockers / open punten

- **Billit Stripe-app uitzetten** is een handmatige actie van de gebruiker. Tot dat moment riskeer je dubbele facturen op Peppol.
- **Billit-sandbox toegang** vereist; anders testen we direct op productie met een dummy-klant.
- **Schema 9925 (BE VAT)** moet bevestigd worden bij Billit support — sommige Belgische ontvangers gebruiken alleen `0208`. Default in onze prioriteit is daarom `0208:<KBO>`.
- **PDF-bijlage**: Billit accepteert PDF op orders maar Peppol UBL-payload zelf wordt gegenereerd door Billit. Wij sturen de Stripe-PDF mee als visual fallback (max 5MB).
- **Shipping & multi-tax-rate lijnen** komen in onze huidige Stripe-setup niet voor (vaste subscription), wel mapping voorzien maar niet in productiedata te testen.

## 7. Implementatievolgorde

1. Migratie (db + audit-tabel + RPC).
2. Secrets aanvragen.
3. `_shared/billit.ts` helpers + `send-invoice-to-billit` edge function + tests.
4. `stripe-webhook` invoke-hook + idempotency.
5. Frontend: `BillingDetailsDialog` + `StripeMonitoringTab` retry-paneel + manager-badge.
6. End-to-end test in Billit sandbox.
7. Documentatie + admin-banner om Billit Stripe-app uit te schakelen.
