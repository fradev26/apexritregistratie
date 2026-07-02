# Plan: Robuuste redirect na Stripe-betaling

## Probleem
Een klant meldt dat hij na een succesvolle Stripe-betaling niet naar de volgende pagina werd doorverwezen. De redirect (`/manager?payment=success&session_id=…`) landt correct, maar de UI blijft op de "Abonnement"-tab hangen zonder vinkje of doorverwijzing naar "Vloot".

## Analyse
In `src/components/manager/ManagerLayout.tsx` (regel 128-195) verwerkt een `useEffect` de terugkeer uit Stripe Checkout:

1. Roept `verify-checkout-session` aan → deze functie **retourneert al** `lifecycle_state` en `subscription_status`, maar de client negeert dat antwoord.
2. Polt vervolgens `companies.lifecycle_state === 'active_paid_subscription'` in maximaal 10×3 s = 30 s.
3. Als die exacte lifecycle-state niet binnen 30 s zichtbaar is (read-replica lag, langzame webhook, of alleen `subscription_status='trialing'` zonder lifecycle-update), wordt alleen een "duurt iets langer"-toast getoond → gebruiker blijft geblokkeerd op stap 3.
4. Ook `hasSelectedPlan`, `fetchPlanStatus` en `refreshProgress` worden pas ná de poll aangeroepen, dus tijdens het wachten verschijnt er geen vinkje.

## Oplossing (frontend only, `src/components/manager/ManagerLayout.tsx`)
Refactor het `payment=success`-effect naar een robuustere flow:

1. **Vertrouw verify-response als bron van waarheid.**
   Zodra `verify-checkout-session` teruggeeft dat `lifecycle_state === 'active_paid_subscription'` óf `subscription_status ∈ {trialing, active}`, direct doorschakelen — geen poll meer nodig.

2. **Robuustere fallback-poll (60 s ipv 30 s).**
   Als verify nog niet activeerbaar is (bijv. subscription_id nog niet gekoppeld), 20×3 s polling. Accepteer meerdere signalen als "actief":
   - `lifecycle_state === 'active_paid_subscription'`, of
   - `subscription_status ∈ {trialing, active}`, of
   - `stripe_subscription_id` aanwezig (fallback voor manual RPC-syncs).

3. **Live UI-refresh tijdens polling.**
   Elke 2 iteraties (~6 s) `fetchPlanStatus()` + `refreshProgress()` aanroepen zodat het vinkje op stap 3 verschijnt zodra de RPC/DB dat toelaat — ook als de gebruiker nog niet is doorgeschakeld.

4. **Doorschakelen naar Vloot ook als verify.synced === true.**
   Als de poll timeoute maar verify wél een subscription heeft gesynct, tóch doorschakelen (`setActiveTab('fleet')` + `setHasSelectedPlan(true)`).

5. **Behoud van bestaand gedrag:**
   - `payment=canceled` → info-toast.
   - Foutafhandeling van `verify-checkout-session` → error-toast (bestaande i18n key).
   - Geen aanpassingen aan Edge Functions of database — `verify-checkout-session` levert al de benodigde velden.

## Impactanalyse
- **Alleen frontend**: geen migraties, geen edge-function deploys.
- **Idempotent**: dubbele activatie is onmogelijk (verify + webhook zijn beide idempotent via `syncSubscription`).
- **Backward compatible**: bestaande gebruikers die al doorgeschakeld waren zien geen verschil (de `useEffect` triggert alleen bij `?payment=success` in de URL).

## Klaar wanneer
- Klant met succesvolle Stripe-betaling ziet binnen enkele seconden het vinkje op stap 3 én wordt automatisch doorgeschakeld naar "Vloot".
- Bij trage webhook (>30 s) blijft de flow werken dankzij directe verify-trust en verlengde poll.
