
## Root cause

De gebruiker `fkkdlrtpyyxhkmizmm@jbsze.com` (Test Ion) heeft **twee rijen** in `user_roles`: `company_manager` én `driver` (omdat hij zichzelf als chauffeur heeft aangemaakt). 

In `supabase/functions/check-subscription/index.ts` wordt de rol opgezocht met:
```ts
.from('user_roles').select('role, company_id').eq('user_id', userId).maybeSingle();
```

`.maybeSingle()` retourneert `null` zodra er meer dan één rij bestaat → de functie valt in de tak `"No subscription role found"` en geeft `subscribed: false` terug. **Stripe heeft het abonnement (status `trialing`, Starter Yearly) wél correct aangemaakt**, maar de UI ziet het nooit.

De logs bevestigen dit exact: `"User role lookup - {}"` gevolgd door `"No subscription role found"`.

## Structurele fix (2 lagen)

### 1. `check-subscription` robuust maken tegen meerdere rollen
Vervang de single-row lookup door een lijst en kies de hoogst geprivilegieerde rol:
- `platform_admin` > `company_manager` > `driver`
- Voor abonnementscheck heeft `company_manager` voorrang (heeft `company_id`).

```ts
const { data: roles } = await supabaseClient
  .from('user_roles').select('role, company_id').eq('user_id', userId);

const priority = ['platform_admin','company_manager','driver','sales'];
const userRole = roles?.sort((a,b) => priority.indexOf(a.role) - priority.indexOf(b.role))[0];
```

Hierdoor blijft de logica correct ook al heeft een gebruiker meerdere rollen.

### 2. Database-constraint om herhaling te voorkomen
Voeg een **UNIQUE constraint** toe op `user_roles(user_id)` is te streng (admins hebben soms meerdere rollen nodig in andere systemen). In plaats daarvan: voorkom duplicaten op (user_id, role) — die constraint bestaat mogelijk al, controleer.

Voor het echte probleem (één persoon = manager én chauffeur tegelijk binnen hetzelfde bedrijf): voeg een **trigger of CHECK** toe die voorkomt dat dezelfde user zowel `company_manager` als `driver` is. Of, pragmatisch: laat het toe maar zorg dat `check-subscription` het altijd correct afhandelt (fix #1).

Aanvullend: voeg in `create-driver-user` een check toe dat het e-mailadres niet al een `company_manager`-rol heeft → toon duidelijke foutmelding.

### 3. Data-fix voor Test Ion
Verwijder de `driver`-rij uit `user_roles` voor user `3d1c162b...` (de gebruiker heeft een manager-rol nodig, niet ook een driver-rol — driverschap loopt via de `drivers`-tabel + `get_current_user_auth_info` fallback).

### 4. Defensieve logging
Voeg in `check-subscription` een waarschuwing toe wanneer er >1 rol gevonden wordt, zodat dit in de toekomst direct opvalt in `edge_function_logs`.

## Bestanden gewijzigd
- `supabase/functions/check-subscription/index.ts` — multi-role-lookup + warning log
- `supabase/functions/create-driver-user/index.ts` — pre-check op bestaande manager-rol
- Migratie/insert: verwijder dubbele `driver`-rij voor user `3d1c162b...`

## Validatie
1. Deploy `check-subscription` → `supabase--curl_edge_functions` aanroepen als Test Ion → verifieer `subscribed: true, tier_name: "Starter", is_trialing: true`.
2. UI verversen — abonnement zichtbaar in `SubscriptionTab`.
3. Check `edge_function_logs` op nieuwe warning-log voor multi-role users.

## Wat ik NIET doe
- Geen wijziging aan Stripe-data of webhook-logica (werken correct).
- Geen wijziging aan `companies.selected_plan_id` direct — die wordt door de webhook geüpdatet zodra trial → active gaat (en is sowieso niet de bron voor de subscription-display).
