## Doel
Een directe Manual Invoice → Billit → Peppol-flow zonder dat Stripe ergens in de keten zit. Vandaag werkt alleen `stripe_invoices` → `send-invoice-to-billit`; `manual_invoices` (gegenereerd door `activate_manual_subscription`, herinneringen via `billing-notifications-cron`) hebben géén Peppol-uitgang.

## Eindresultaat
- Wanneer een `manual_invoices`-rij `status='sent'` krijgt (of via admin-knop), wordt automatisch een Billit Order aangemaakt en via Peppol verstuurd.
- Alle facturen (Stripe én Manual) hebben dezelfde audit trail in `billit_api_calls` en dezelfde statusvelden (`billit_status`, `peppol_status`, retries).
- De bestaande Stripe-flow blijft 100% ongewijzigd.

---

## Stap 1 — Datamodel uitbreiden (migratie)

**`manual_invoices`** — Peppol/Billit trackingvelden toevoegen (mirror van `stripe_invoices`):
- `billit_order_id text`, `billit_status text` (`pending|sent|failed|blocked|send_failed`)
- `billit_attempts int default 0`, `billit_last_attempt_at timestamptz`, `billit_last_error text`
- `peppol_status text`, `peppol_sent_at timestamptz`, `peppol_message_id text`

**`billit_api_calls`** — generiek maken zodat ook manual facturen erin passen:
- `stripe_invoice_id` nullable maken
- `manual_invoice_id uuid` toevoegen (FK → manual_invoices.id, nullable)
- CHECK: precies één van beide gevuld
- Index op `manual_invoice_id`

Geen schemawijzigingen aan `stripe_invoices`, `companies`, of de bestaande RLS-policies van `billit_api_calls` — die blijven werken (admin-only read, append-only).

## Stap 2 — Shared helper generiek maken

`supabase/functions/_shared/billit.ts`:
- `buildBillitOrder()` accepteert nu óf een Stripe Invoice óf een nieuwe `ManualInvoiceInput` (factuurnummer, datum, vervaldatum, periode, regels, totalen). Refactor naar een tussenliggend `NormalizedInvoice` type dat beide bronnen voeden.
- Geen breaking change voor `send-invoice-to-billit`: die blijft Stripe-invoice doorgeven via een dunne adapter.

## Stap 3 — Nieuwe edge function `send-manual-invoice-to-billit`

Spiegel van `send-invoice-to-billit` maar zonder Stripe SDK:

1. Input: `{ manual_invoice_id: uuid }`. Auth via service role (server-to-server) of admin JWT.
2. Idempotentie: skip als `billit_order_id` al gezet.
3. Laad `manual_invoices` + `companies` + `v_company_billing` + `assert_billing_complete`.
4. Resolve Peppol-identifier via bestaande `resolvePeppolIdentifier`.
5. Bouw één PDF (via bestaande PDF-generator als die er is, of optioneel: alleen gestructureerde data — Billit genereert dan zelf de PDF). MVP: geen PDF-attachment vereist; alleen orderlines met plan/voertuigaantal/periode.
6. POST `/v1/orders` → POST `/v1/orders/commands/send` met `Transporttypes: ["Peppol"]`.
7. Log elke call in `billit_api_calls` (met `manual_invoice_id` ipv `stripe_invoice_id`).
8. Update `manual_invoices` met `billit_*`, `peppol_*` velden, en bij succes `status='sent'` + `sent_at`.
9. Errors mapt naar `billit_status='blocked|failed|send_failed'` zoals Stripe-pad.

## Stap 4 — Auto-trigger

Twee triggers, gekozen om dubbele verzending te vermijden:

**A. Database trigger** op `manual_invoices` (AFTER UPDATE OF status):
- Als nieuwe status = `sent` en `billit_order_id IS NULL`, plaats een job in `pgmq` queue `billit_manual_send` (gebruik bestaande `enqueue_email` patroon, nieuwe queue).
- Cron-functie (zie B) verwerkt queue.

**B. Cron edge function `billit-manual-cron`** (elke 5 min):
- Leest `billit_manual_send` queue (batch).
- Roept `send-manual-invoice-to-billit` aan per ID.
- Retry-logica via queue (max 5 attempts → DLQ).

Voordeel boven directe HTTP-call vanuit trigger: bestand tegen Billit-downtime, geen blocking RPC, sluit aan bij bestaande pgmq-patroon (`enqueue_email`, `move_to_dlq`).

## Stap 5 — Manuele "Verstuur naar Peppol" admin actie

In `src/components/admin/tabs/InvoicesTab.tsx`: per manual invoice rij een knop "Verstuur naar Peppol" (alleen zichtbaar voor `platform_admin` als `billit_order_id IS NULL`). Roept `send-manual-invoice-to-billit` direct aan zodat admins kunnen forceren / opnieuw proberen los van de cron.

Toon `billit_status` / `peppol_status` badges naast bestaande factuurstatus.

## Stap 6 — Retry-functie veralgemenen

`retry-billit-invoice` uitbreiden zodat het zowel `stripe_invoice_id` als `manual_invoice_id` als input accepteert. Vandaag werkt het alleen voor Stripe.

## Stap 7 — Configuratie

Hergebruikt bestaande secrets: `BILLIT_API_KEY`, `BILLIT_PARTY_ID`, `BILLIT_BASE_URL`. Géén nieuwe secrets nodig.

`supabase/config.toml`: nieuwe function `send-manual-invoice-to-billit` krijgt `verify_jwt = true` (alleen admin/service mag invoken). Cron-function `billit-manual-cron` krijgt `verify_jwt = false` (zoals andere cron-functies).

---

## Niet in scope
- PDF-generatie van manual invoices (kan later — Billit kan zelf renderen).
- Wijzigingen aan Stripe-flow.
- Auto-mark `manual_invoices.status='sent'` zonder dat een mens of `activate_manual_subscription` dat triggert — we vertrouwen op bestaande flow.

## Risicocheck
- `billit_api_calls.stripe_invoice_id` nullable maken is backwards-compatible (bestaande rijen blijven gevuld).
- RLS van `billit_api_calls` blijft admin-only → geen lek.
- Idempotentie via `billit_order_id IS NULL` voorkomt dubbele Peppol-verzendingen.

## Vragen voor je akkoord
1. **PDF-attachment**: MVP zonder PDF (Billit rendert zelf) — akkoord, of moeten we direct een PDF-generator bouwen?
2. **Trigger-keuze**: pgmq queue + cron (robuust, ~5 min vertraging) — akkoord, of liever directe synchrone call vanuit `activate_manual_subscription` RPC (sneller maar fragieler)?
