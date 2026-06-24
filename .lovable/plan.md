## Doel
Geen Billit-webhook meer in het project — geen code, geen config-blok, geen secret.

## Wijzigingen
1. **`supabase/functions/billit-webhook/`** — map + `index.ts` verwijderen. Edge function deployment verwijderen via `delete_edge_functions`.
2. **`supabase/config.toml`** — het blok `[functions.billit-webhook] verify_jwt = false` (regels 4-5) schrappen.
3. **Secret `BILLIT_WEBHOOK_SECRET`** — bestaat niet (meer) in de project secrets; geen actie nodig.
4. **`.lovable/plan.md`** — bullet over `billit-webhook` in sectie 1 schrappen zodat het Stripe-only plan consistent blijft.

## Niet aanraken
- `send-invoice-to-billit`, `send-manual-invoice-to-billit`, `retry-billit-invoice` (outbound calls, geen webhook).
- `BILLIT_DISPATCH_ENABLED` flag.
- `billit_api_calls` tabel.

## Verificatie
- `supabase/functions/billit-webhook` bestaat niet meer.
- `supabase/config.toml` bevat geen verwijzing naar billit-webhook.
- Geen build- of typecheck-fouten.
