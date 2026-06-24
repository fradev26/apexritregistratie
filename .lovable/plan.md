## Doel
Onze Billit-integratie 1-op-1 laten matchen met het officiële `v1/orders` contract zoals beschreven in https://docs.billit.be. Vandaag werkt veel, maar enkele velden zijn niet-conform en Billit zal SEPA-domiciliëring stilzwijgend negeren of een 400 teruggeven.

## Gap-analyse (docs ↔ huidige code)

| Onderdeel | Billit docs | Huidige code (`_shared/billit.ts`) | Status |
|---|---|---|---|
| `PaymentMethod` (SEPA) | `"Domiciliation"` | `"SEPA_DD"` | ❌ fout |
| Mandaat-velden | `Customer.DefaultPaymentMethodTC = "Domiciliation"` + `Customer.DomiciliationMandateID` + `Customer.DomiciliationMandateSigningDate` | Eigen blok `SepaDirectDebit { MandateReference, MandateID, IBAN, AccountHolderName, MandateType }` op rootniveau | ❌ niet-bestaand schema |
| Customer adres | Vlakke velden: `Street`, `Zipcode`, `City`, `CountryCode`, `Email`, `VatNumber`, `Nr` | Genest object `Customer.Address { Street, Zipcode, City, CountryCode }` + `VATNumber` (case) | ⚠️ werkt soms, niet doc-conform |
| `OrderDirection` | `"Income"` voor sales invoices | Niet meegegeven | ⚠️ default werkt, beter expliciet |
| Idempotency | Header `Idempotency-Key` (200 vs 409) | Niet gebruikt — eigen DB-idempotency op `billit_order_id` | ⚠️ retry-veiligheid <br/>verbetert met header |
| PEPPOL identifier | Wordt door Billit afgeleid uit `Customer.VatNumber` + adres | Wij sturen extra `Customer.PEPPOL { EndpointSchemeID, EndpointID, Identifiers[] }` | ⚠️ overbodig/niet gedocumenteerd voor v1/orders, blijft toegestaan maar weghalen voorkomt afwijking |
| Webhooks (status sync) | `Order` + `Message` webhooks met signature | Niet geïmplementeerd | ❌ ontbreekt |
| Sandbox vs productie | `api.sandbox.billit.be` vs `api.billit.be` | `BILLIT_BASE_URL` env (default prod) | ✅ ok |
| Auth | OAuth voor commercieel; apiKey+partyID enkel non-commercieel | Wij gebruiken apiKey+partyID | ℹ️ ok zolang Frades-eigen, OAuth = later |

## Wijzigingen

### 1. `supabase/functions/_shared/billit.ts` — payload-builder fixen
- Vervang `SepaDirectDebit { … }` blok door doc-conforme velden:
  - root: `PaymentMethod: "Domiciliation"`
  - `Customer.DefaultPaymentMethodTC: "Domiciliation"`
  - `Customer.DomiciliationMandateID: <mandate_reference>`
  - `Customer.DomiciliationMandateSigningDate: <YYYY-MM-DD>` (uit `sepa_mandates.signed_at`)
- Customer flatten naar doc-vorm: `Street`, `Zipcode`, `City`, `CountryCode`, `Email`, `VatNumber`, `Name`, `PartyType: "Customer"` — `Address` substructuur verwijderen.
- Hernoem `VATNumber` → `VatNumber` (camelCase volgens doc).
- Voeg `OrderDirection: "Income"` toe.
- PEPPOL-block: laat staan als optioneel hint, maar maak hem leeg-veilig (geen verplichte resolver-failure meer als VAT al gekend is — alleen blokkeren als noch VAT noch KBO noch expliciete endpoint beschikbaar is).
- Idem-aanpassing in beide builders: `buildBillitOrder` (Stripe) en `buildBillitOrderManual`.

### 2. `billitFetch` — idempotency-header
- Extra param `idempotencyKey?: string`. Indien meegegeven → header `Idempotency-Key`.
- Behandel HTTP 409 (`Idempotent token already exists`) als "already_sent" (haal dan order op via GET).

### 3. `send-manual-invoice-to-billit` + `send-invoice-to-billit` + `retry-billit-invoice`
- Genereer idempotency-key per invoice: `manual-<invoice_id>` resp. `stripe-<invoice_id>`.
- Geef die mee aan `billitFetch` bij POST `/v1/orders`.
- Bij `payment_method === 'sepa_direct_debit'`: laad ook `signed_at` uit `sepa_mandates` en geef door aan builder.
- `requireActiveMandate` uitbreiden zodat het ook `signed_at` retourneert (kolom bestaat al volgens eerdere migrations; anders defaulten op `mandates.created_at`).

### 4. SEPA-mandaat datamodel
- Verifieer/voeg toe: kolom `sepa_mandates.signed_at TIMESTAMPTZ NOT NULL DEFAULT now()`.
- `SepaMandateCard` UI: toon `signed_at` (al aanwezig of read-only "Ondertekend op"); geen extra input — datum wordt gezet bij activatie.

### 5. Webhook-ontvanger (nieuw, optioneel maar aanbevolen)
- Nieuwe edge function `billit-webhook` (`verify_jwt = false`).
- Verifieer signature met `BILLIT_WEBHOOK_SECRET` (toe te voegen via `add_secret` zodra Billit-webhook geregistreerd is).
- Update `manual_invoices.billit_status` + `peppol_status` op basis van `Order`/`Message` events.
- Niet blokkerend: feature kan in dezelfde PR maar mag ook later — markeer als fase 2 indien gewenst.

### 6. Tests / verificatie
- Update bestaande unit tests in `_shared/sepa_test.ts` + nieuw test bestand `_shared/billit_test.ts`: snapshot van payload met en zonder SEPA → moet de doc-voorbeelden 1-op-1 matchen.
- Manuele sandbox-call vanuit admin UI ("Test Billit verzenden") tegen `api.sandbox.billit.be` om 200 + Peppol-doorgave te bevestigen.

## Niet in scope
- OAuth-migratie (komt pas als Frades commercieel wil distribueren).
- Receiving van inkomende facturen via Billit.
- KSeF / PA France specifieke flows.
- Wijzigingen aan onboarding, prijzen, dispatch.

## Acceptatiecriteria
1. SEPA-invoice naar Billit gebruikt `PaymentMethod: "Domiciliation"` + `DomiciliationMandateID` + `DomiciliationMandateSigningDate` op Customer — geen eigen `SepaDirectDebit` blok meer.
2. Customer-velden flat (`Street/Zipcode/City/CountryCode/Email/VatNumber`) zoals in de Billit JSON-voorbeelden.
3. POST `/v1/orders` stuurt `Idempotency-Key` header; HTTP 409 wordt correct als "already sent" afgehandeld.
4. Logs in `billit_api_calls` tonen het nieuwe payload-schema.
5. Bestaande non-SEPA flow blijft werken (regressietest via sample invoice).