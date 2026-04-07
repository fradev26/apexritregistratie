

## Plan: Fix check-subscription voor company_managers

### Probleem
Op regel 134-138 zoekt de normale flow het bedrijf op via `companies.contact_email = userEmail`. Wanneer het auth-emailadres van de manager afwijkt van het `contact_email` veld in de `companies` tabel, faalt de lookup. De functie valt dan door naar de Stripe-check met het auth-email, wat ook kan mislukken als Stripe een ander e-mailadres heeft.

### Oplossing
Vervang de `contact_email`-lookup door een `user_roles`-lookup. Zoek eerst de `company_id` op via `user_roles` voor de ingelogde gebruiker, en haal dan het bedrijf op via die `company_id`.

### Wijzigingen

**`supabase/functions/check-subscription/index.ts`** (regels 133-182)

Vervang de huidige normale flow door:

1. Zoek de user's role en company_id op via `user_roles` tabel
2. Als de user een `company_manager` is met een `company_id`, haal het bedrijf op via die ID
3. Check `is_internal` via het bedrijf (niet via contact_email matching)
4. Voor Stripe lookup: gebruik het auth-email van de ingelogde gebruiker (dit matcht hoe `create-checkout` de Stripe customer aanmaakt)
5. Behoud de bestaande `platform_admin` check
6. Voeg ook een null-check toe voor `current_period_end` en `trial_end` (lost de 10 "Invalid time value" crashes op)

Concreet wordt de flow:

```
// 1. Check user_roles voor role + company_id
const { data: userRole } = await supabaseClient
  .from('user_roles')
  .select('role, company_id')
  .eq('user_id', userId)
  .maybeSingle();

// 2. Platform admin → return admin response
if (userRole?.role === 'platform_admin') { ... }

// 3. Company manager → lookup company by ID
if (userRole?.role === 'company_manager' && userRole.company_id) {
  const { data: company } = await supabaseClient
    .from('companies')
    .select('is_internal')
    .eq('id', userRole.company_id)
    .single();
  
  if (company?.is_internal) → return internal response
  
  // Use auth email for Stripe lookup
  return checkSubscriptionForEmail(userEmail, ...)
}

// 4. Driver of andere rol → geen subscription nodig
return { subscribed: false }
```

Dit lost twee problemen tegelijk op:
- **403-fouten (34x)**: managers worden nu herkend via `user_roles` i.p.v. `contact_email`
- **500 "Invalid time value" (10x)**: null-check toevoegen voor `current_period_end` en `trial_end` in `checkSubscriptionForEmail`

