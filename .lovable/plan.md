## Sandbox E2E Testrun: Stripe → Billit → Peppol

Doel: end-to-end valideren dat een `invoice.finalized` (en daarna `invoice.paid`) event correct een Billit Order aanmaakt en via Peppol gerouteerd wordt, met een dedicated testklant.

### 1. Voorbereiding (secrets + omgeving)

- Controleer dat `BILLIT_API_KEY`, `BILLIT_PARTY_ID` en `BILLIT_BASE_URL` (sandbox: `https://api.sandbox.billit.be`) zijn gezet.
- Bevestig dat de Billit Stripe-app **gedeactiveerd** is in Stripe dashboard (anders dubbele Peppol-verzending).
- Stripe staat in **test mode**; webhook endpoint `stripe-webhook` is verbonden met test signing secret.

### 2. Testklant aanmaken

Een dedicated bedrijf + billing record dat NIET interfereert met echte klanten:

**Company (`companies`):**
- `name`: "APEX Sandbox Test BV"
- `kbo_number`: `0700123456` (test-KBO, niet bestaand)
- `peppol_participant_id`: `0208:0700123456`
- `is_internal`: `true` (bypasst Stripe-billing logica in andere paths)
- `country`: `BE`

**Billing details (`company_billing_details`):**
- `company_name`: "APEX Sandbox Test BV"
- `vat_number`: `BE0700123456`
- `address_line1`: "Teststraat 1", `postal_code`: "1000", `city`: "Brussel", `country`: "BE"
- `email`: een Mailpit/Mailtrap inbox of ontvanger die de tester controleert
- `peppol_scheme_id`: `0208`
- `peppol_endpoint_id`: `0700123456`

**Stripe Customer:**
- Aangemaakt via `stripe--stripe_api_write` (test mode) met email = billing email, metadata `company_id` = sandbox company UUID.
- Eén test-subscription op bestaand pricing plan (of one-off invoice item) zodat we een invoice kunnen finaliseren.

### 3. Scenario's

| # | Scenario | Verwacht resultaat |
|---|---|---|
| A | Happy path: `invoice.finalized` met volledige billing details | `stripe_invoices.billit_status='sent'`, `billit_order_id` gevuld, Peppol transport getriggerd, audit row in `billit_api_calls` met 200 |
| B | `invoice.paid` na A | Status sync OK, geen dubbele Billit Order (idempotent op `stripe_invoice_id`) |
| C | Missing `peppol_endpoint_id` | `assert_billing_complete` faalt, `billit_status='blocked'`, `billit_last_error` bevat veldnaam, geen Billit-call |
| D | Retry via admin UI na blocked → na fix van billing details | Tweede poging slaagt, `billit_attempts=2`, status `sent` |
| E | Billit API 5xx simulatie (sandbox onbereikbaar of forceer error key) | `fetchWithRetry` doet 3 pogingen, eindigt `failed`, audit log toont attempts |

### 4. Uitvoering

Per scenario:

1. **Trigger event** via Stripe CLI: `stripe trigger invoice.finalized --override invoice:customer=<sandbox_customer_id>` (en `invoice.paid` voor scenario B).
2. **Observeer** edge function logs: `stripe-webhook` + `send-invoice-to-billit`.
3. **Query** `stripe_invoices` en `billit_api_calls` voor sandbox company.
4. **Verifieer in Billit sandbox dashboard**: Order aangemaakt met juiste `Customer.PEPPOL.EndpointSchemeID=0208` en `EndpointID=0700123456`, OrderLines, bedragen, BTW, PDF-attachment.
5. **Verifieer Peppol routing**: in Billit sandbox → Order → "Send via Peppol" status = `Accepted`/`Delivered` (sandbox simuleert SMP-lookup zonder echte levering).

### 5. Validatierapport (output)

Per scenario noteren:
- Stripe event ID
- `stripe_invoices.id`, `billit_order_id`, `billit_status`, `billit_attempts`, `billit_last_error`
- `billit_api_calls` rijen (request payload hash, response status)
- Billit sandbox Order ID + Peppol status
- Pass/Fail + opmerkingen

### 6. Opruimen

- Markeer sandbox company `is_archived=true` (of laat staan voor regressie-runs).
- Stripe test-subscription cancellen.
- Billit sandbox orders blijven staan voor audit.

### Antwoord op Peppol-routing vraag (herbevestiging)

Sandbox-testklant heeft `peppol_scheme_id=0208` + `peppol_endpoint_id=0700123456` in `company_billing_details`. `resolvePeppolIdentifier()` in `_shared/billit.ts` zet deze om naar Billit payload `Customer.PEPPOL.EndpointSchemeID="0208"` + `EndpointID="0700123456"` en mirrort ze in `Identifiers[]` voor SMP-lookup → Billit routeert naar de juiste Peppol Access Point.

### Open vraag

Welke ontvanger-mail moet ik op de testklant zetten? Een wegwerp-Mailtrap inbox, of een echt adres dat je wilt monitoren?
