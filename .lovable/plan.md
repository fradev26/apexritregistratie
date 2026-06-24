## Root cause
De checkout-call faalt omdat de admin handmatig `price_12` invult; Stripe antwoordt `No such price: 'price_12'`. De edge function wikkelt dat in een generieke HTTP 500, waardoor het eruitziet als een systeemfout. Auth, sessie, refresh, RLS en webhook-config functioneren correct (bewijs in dezelfde request-batch).

## Wijzigingen

### 1. `supabase/functions/stripe-test-scenario/index.ts`
- Nieuwe action `list_test_prices`: haalt actieve recurring prices op via Stripe API (test of live afhankelijk van `STRIPE_SECRET_KEY`), inclusief product-naam, bedrag, interval. Beperkt tot 50.
- Geeft ook `stripe_mode` (`test`/`live`, afgeleid uit `sk_test_` vs `sk_live_` prefix) zodat de UI dit kan tonen.
- `create_trial_checkout`: vangt `Stripe.errors.StripeError` apart af en retourneert **HTTP 400** met `{error, code, param}` i.p.v. 500. Schrijft duidelijke `console.error` met action + price_id.
- Generieke `catch` logt nu `console.error("[stripe-test-scenario] unhandled", err)` met stacktrace, zodat toekomstige fouten in de function-logs zichtbaar zijn.

### 2. `src/components/admin/tabs/StripeTestPanel.tsx`
- Vervang de vrije `Input` voor `price_id` door een `Select` gevuld via `list_test_prices` (bij mount). Toont `product naam — €X / interval (price_xxx)`.
- Behoud een "Custom price ID"-fallback (collapsible) voor zeldzame gevallen.
- Toon een `Badge` met de huidige Stripe-mode (test/live) naast de checkout-card-titel.
- Client-side guard: weiger submit als `priceId` niet matcht `/^price_[A-Za-z0-9]{6,}$/`.
- Bij `error.context?.body` met `{code:"resource_missing"}` toon een vriendelijke `toast.error("Deze price_id bestaat niet in de huidige Stripe-omgeving (mode: …)")`.

### 3. `src/lib/errorLogger.ts`
- Voeg toe: voor `/functions/v1/stripe-test-scenario` met status **400** → skip logging (input-validatie, geen systeemfout). 500 blijft gelogd worden.

## Wat niet wijzigt
- AuthContext / sessie-refresh: bewijs toont dat dit werkt. Geen aanpassingen.
- Webhook secret, signature, RLS, success/cancel URLs: ongewijzigd, allemaal correct.
- Geen schema-migratie nodig.

## Verificatie na implementatie
1. Open `/admin` → Stripe-tab → Live test-mode checkout: dropdown toont reële test-mode prices.
2. Kies een price → "Open checkout" → Stripe Checkout opent in nieuwe tab.
3. Typ een fake price via fallback → krijgt nette toast, géén `client_error_logs` entry, géén 500.
