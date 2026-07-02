# Plan: Directe doorschakeling na Stripe-betaling

## Probleem
Na een succesvolle Stripe-betaling redirect Stripe naar `/manager?payment=success&session_id=…`. De huidige flow in `src/components/manager/ManagerLayout.tsx` (regel 128-195) roept `verify-checkout-session` aan maar **negeert de response** en gaat direct polling op `companies.lifecycle_state`. Als die polling traag is (webhook lag, read-replica), blijft de gebruiker hangen op de "Abonnement"-tab zonder vinkje of doorschakeling naar "Vloot".

`verify-checkout-session` retourneert echter al **direct** `lifecycle_state`, `subscription_status` en `synced` — voldoende om onmiddellijk door te schakelen.

## Wijziging (frontend-only)

Refactor het `payment=success`-effect in `src/components/manager/ManagerLayout.tsx`:

### 1. Vertrouw verify-response als primaire bron
Zodra `verify-checkout-session` teruggeeft dat het abonnement actief is (`lifecycle_state === 'active_paid_subscription'` óf `subscription_status ∈ {trialing, active}` óf `synced === true`), direct:
- Toon success-toast
- `setHasSelectedPlan(true)`
- `setActiveTab('fleet')`
- `fetchPlanStatus()` + `refreshProgress()` aanroepen zodat het vinkje op stap 3 verschijnt

**Geen polling meer nodig in dit pad** — de gebruiker ziet binnen 1-2 seconden de doorschakeling.

### 2. Polling als pure fallback
Alleen als verify géén activatie-signaal geeft (bijv. subscription-object nog niet gekoppeld):
- Verleng polling naar 60 s (20×3 s ipv 10×3 s)
- Accepteer bredere signalen: lifecycle óf status óf aanwezigheid van `stripe_subscription_id`
- Roep tijdens polling elke ~6 s `fetchPlanStatus()` + `refreshProgress()` aan → vinkje updatet live

### 3. Graceful timeout
Als polling timeoute maar verify eerder `synced: true` gaf, tóch doorschakelen naar Vloot (subscription bestaat, alleen lifecycle-flag hangt achter).

## Wat niet verandert
- Edge Functions (geen deploys)
- Database schema
- `payment=canceled` handler
- Foutafhandeling van verify-call (bestaande i18n error-toast)

## Technische details

Enige aangepaste file: `src/components/manager/ManagerLayout.tsx`, useEffect regel 128-195. Nieuwe helpers binnen het effect:
- `isActivated(lifecycle, status)` — centrale check
- `advanceToFleet()` — bundelt toast + tab-switch + state-refresh

Idempotent: verify én webhook gebruiken beide `syncSubscription` → dubbele calls zijn veilig.

## Klaar wanneer
- Klant met succesvolle Stripe-betaling ziet binnen ~2 s vinkje op stap 3 én doorschakeling naar "Vloot"
- Bij trage webhook (>30 s) blijft de flow werken dankzij verlengde poll + verify-fallback
- Bij totale mislukking krijgt de gebruiker een duidelijke error-toast
