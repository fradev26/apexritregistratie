

## Plan: Fix 406 fouten op company_api_credentials queries

### Probleem
Twee plekken gebruiken `.single()` zonder environment filter op de `company_api_credentials` tabel. Wanneer een bedrijf meerdere records heeft (bijv. test + productie), retourneert Postgres meer dan 1 rij en gooit een 406 error.

### Wijzigingen

**`src/hooks/useChironTestPhase.ts`** (regel 96-101)
- Vervang `.single()` door `.maybeSingle()` op de credentials query (regel 101)
- De error-check op `PGRST116` (regel 103) kan dan ook vereenvoudigd worden

**`src/components/manager/tabs/api/ChironTestPhase.tsx`** (regel 53-59)
- Vervang `.single()` door `.maybeSingle()` op de demo-mode check query (regel 59)
- Voeg `.eq('is_active', true)` toe als extra filter (consistent met andere queries)

Beide fixes zijn minimaal: alleen de query-methode wijzigen van `.single()` naar `.maybeSingle()`. De rest van de code werkt al correct met `null` resultaten.

