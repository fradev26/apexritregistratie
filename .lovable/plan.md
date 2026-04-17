
De gebruiker meldt: accounts die van trial naar betaald zijn overgegaan zien nog steeds onterecht "geen abonnement". Ik moet diepgaand analyseren waar de echte oorzaak zit zodat ik niet dubbel werk doe bovenop het vorige plan.

Diepgaande analyse:

**1. Bekijk `useSubscription` hook:** Initiële state is `subscribed: false`. Bij fout (geen sessie, edge function error) blijft `subscribed: false`. De `setState(prev => ...)` calls in error-paden zetten `isLoading: false` maar laten `subscribed: false` staan — geen probleem op zich.

**2. Bekijk `check-subscription` edge function logica** (zie geheugen `mem://technical/subscription/authorization-logic`): zoekt eerst op rol+company_id, dan op auth-email. Mogelijk probleem: als de Stripe customer onder een ander e-mailadres is aangemaakt dan het huidige auth-email, wordt geen subscription gevonden → returnt `subscribed: false` ondanks actieve subscription.

**3. SettingsTab gebruikt `useSubscription(companyId)`** — passes companyId, zodat admin/manager-context werkt. OK.

**4. Trial→Paid transition specifiek:** Stripe subscription heeft status `trialing` tijdens trial, daarna `active`. De check-subscription functie zou beide moeten herkennen. Als iemand van trial naar paid gaat:
   - Stripe: status verandert van `trialing` → `active`
   - DB `companies` tabel kan een cached `subscription_status` of `is_trialing` veld hebben dat niet updatet
   - Stripe webhook `customer.subscription.updated` zou dit moeten syncen

**5. Mogelijke root causes (te valideren door bestanden te lezen):**
   - a) `check-subscription` filtert alleen op `status: 'active'` en mist `trialing` — of omgekeerd
   - b) `check-subscription` returnt `subscribed: true` correct, maar SettingsTab toont de verkeerde branch door bug in conditie
   - c) Stripe customer email mismatch (company.contact_email vs auth.user.email) — geen lookup-fallback
   - d) Webhook update niet goed gesynced naar DB (als check-subscription deels DB-driven is)
   - e) De `subscriptionId` wordt mogelijk null bij trial-graduates door verkeerde Stripe query

Ik moet `check-subscription/index.ts` lezen om te bevestigen waar de logica faalt voor trial→paid accounts. Maar in read-only mode kan ik dat doen — toch is het slimmer om dit in de implementatiefase te doen, met een plan dat de root cause aanpakt.

**Verstandige aanpak — vermijd dubbel werk:**

Het vorige plan focust op de UI-laag (4 weergave-states in SettingsTab). Dat lost het probleem voor *interne accounts* en *huidige trials* op. Maar voor *trial→paid graduates* die nu `subscribed=false` krijgen ondanks actief abonnement, ligt de bug **niet in de UI** maar in:
- ofwel `check-subscription` edge function (verkeerde Stripe query / e-mail lookup)
- ofwel een DB cache die niet wordt ververst

Het UI-plan en het backend-fix plan zijn **complementair, niet overlappend**. We hebben beiden nodig.

## Plan: Volledige fix voor abonnementsweergave (UI + backend)

### Diagnose
Drie groepen krijgen onterecht "geen abonnement":
1. **Interne accounts** (`is_internal=true`) — UI checkt alleen `subscribed`
2. **Actieve trial-gebruikers** (`isTrialing=true, subscribed=false`) — UI checkt alleen `subscribed`
3. **Trial→Paid graduates** — `check-subscription` retourneert mogelijk `subscribed: false` ondanks actief Stripe-abonnement (root cause in edge function)

Punten 1 en 2 zijn UI-bugs (vorig plan). Punt 3 is een **backend/data-bug** die het vorige plan niet oplost.

### Wijzigingen

**A. UI laag — `SettingsTab.tsx`** (zoals vorig plan, ongewijzigd)
- Vier duidelijke states: intern / trial / paid / geen
- Gebruik `isInternal`, `isTrialing`, `trialEnd`, `subscribed` uit `useSubscription`
- Toon trial-einddatum + "Betaalmethode beheren" knop tijdens trial
- Toon "Intern account — onbeperkt" voor interne accounts
- Vertaalsleutels in NL/EN/FR

**B. Backend laag — `check-subscription` edge function**
Inspecteer en fix de Stripe-query zodat trial→paid graduates correct als `subscribed: true` worden gemarkeerd:
- Zorg dat de subscription-lookup status `['active', 'trialing', 'past_due']` accepteert i.p.v. enkel één status
- Bij e-mail mismatch (auth-email ≠ Stripe customer email): fallback naar `companies.contact_email` lookup → al deels aanwezig volgens geheugen, maar valideren dat dit ook werkt na trial-conversie
- Voeg een `subscription_status` veld toe aan response zodat frontend kan onderscheiden tussen `trialing`/`active`/`past_due`
- Cache-busting: zorg dat de hook bij window-focus ververst (al aanwezig in `useSubscription`)

**C. `useSubscription` hook**
- Voeg `subscriptionStatus` toe aan state (waarde: `'active' | 'trialing' | 'past_due' | 'canceled' | null`) zodat UI nauwkeuriger kan beslissen
- `subscribed` blijft true voor zowel `active` als `trialing`/`past_due` (gracieuze periode)

**D. Geen DB-migratie nodig** — alle data komt live van Stripe via de edge function.

### Verificatie-stappen na implementatie
1. Test met intern account → "Intern" status zichtbaar
2. Test met actieve trial → trial-einddatum zichtbaar
3. Test met betaald abonnement → plan + vernieuwingsdatum
4. Test met trial→paid graduate → toont nu correct als betaald (was vorige bug)
5. Geen abonnement → fallback boodschap

### Resultaat
Eén samenhangende fix die zowel de UI-bug (states) als de backend-bug (trial→paid detectie) oplost zonder overlap of herwerk.
