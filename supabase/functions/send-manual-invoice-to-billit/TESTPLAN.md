# Testplan — `send-manual-invoice-to-billit`

Doel: bewijzen dat de directe Manual → Billit → Peppol flow **idempotent** is: een tweede invocatie voor dezelfde `manual_invoice_id` mag nooit een tweede Billit Order aanmaken of een tweede Peppol-verzending triggeren.

---

## 1. Automatische tests (Deno)

Bestand: `idempotency_test.ts`

| # | Test | Wat het bewijst |
|---|------|-----------------|
| 1 | `checkIdempotency(null)` → `not_found` | Niet-bestaande factuur stopt vóór elke fetch. |
| 2 | `billit_order_id = null` → `proceed` | Eerste verzending mag doorgaan. |
| 3 | `billit_order_id = ""` → `proceed` | Lege string telt niet als verzonden. |
| 4 | `billit_order_id = "ORDER-42"` → `already_sent` | Tweede call wordt direct geblokkeerd. |
| 5 | 5× herhalen op dezelfde verzonden rij → altijd `already_sent` | Geen race in pure logica. |
| 6 | `extractOrderId` accepteert `OrderID` / `OrderId` / `id` (string & number) | Robuuste mapping van Billit-responses. |
| 7 | `extractOrderId` geeft `null` op foute responses | Foute response wordt niet als succes geboekt. |
| 8 | **Simulatie**: 10 retries op already-sent factuur → **0 Billit-fetches** | Bewijst end-to-end dat retry-knop geen dubbele order maakt. |

Run via tool `supabase--test_edge_functions` met `functions: ["send-manual-invoice-to-billit"]`.

## 2. Idempotency-contract in `index.ts`

De productie-code volgt strikt dit contract:

```
processManualInvoice():
  row = SELECT … WHERE id = ?
  idem = checkIdempotency(row)
  if idem.kind == "not_found"   → return  (geen log, geen fetch)
  if idem.kind == "already_sent" → return  (geen log, geen fetch)
  …Billit POST /v1/orders…
  …Billit POST /v1/orders/commands/send…
  UPDATE manual_invoices SET billit_order_id = …
```

Hierdoor is élke retry tegen een rij met `billit_order_id IS NOT NULL` een no-op.

## 3. Integratietests (handmatig, eenmalig na deploy)

### 3a. Happy path
1. Maak via Admin → Facturen een testfactuur (klein bedrag, eigen KBO).
2. Klik "Verstuur naar Peppol".
3. Verwacht: toast met Billit Order ID, factuur krijgt `peppol_status='sent'`, één rij in `billit_api_calls` met `endpoint='POST /v1/orders'` + één met `endpoint='POST /v1/orders/commands/send'`.

### 3b. Idempotency
4. Klik direct daarna "Opnieuw versturen".
5. Verwacht: response `{ok:true, reason:"already_sent"}`, **géén nieuwe rijen** in `billit_api_calls` voor deze factuur.

SQL-check:
```sql
SELECT COUNT(*) AS calls
FROM billit_api_calls
WHERE manual_invoice_id = '<UUID>';
-- Moet 2 zijn (create + send) — niet 4 na de tweede klik.
```

### 3c. Race / dubbele klik
6. Maak nieuwe factuur, klik 2× snel achter elkaar "Verstuur naar Peppol".
7. Verwacht: ten hoogste 1 succesvolle `/v1/orders` aanroep, de andere ofwel `already_sent` ofwel idem (er kan een kleine window zijn tussen create en update; bij twijfel: voeg later een `UPDATE … RETURNING` lock toe).

### 3d. Retry na falen
8. Forceer een fout (bv. Billit secret tijdelijk leeg): klik "Verstuur naar Peppol".
9. Verwacht: `billit_status='failed'`, `billit_attempts` verhoogt, `billit_order_id` blijft `NULL`.
10. Herstel secret, klik opnieuw: factuur krijgt nu wél een `billit_order_id`.

## 4. Wat we NIET testen automatisch (bewust)

- Echte HTTP-call naar Billit (vereist sandbox-account, traag, fragiel).
- Supabase Postgres-trigger of RLS — die paden hebben hun eigen migratietests.
- Stripe-pad (`send-invoice-to-billit`) — ongewijzigd door deze feature.

## 5. Regressie-vangnet

Zodra `idempotency_test.ts` faalt, mag deze function niet gedeployed worden:
de test bewaakt zowel de pure helper als het contract dat productie-code de
helper aanroept vóór elke Billit-fetch.
