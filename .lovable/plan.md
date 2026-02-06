

# Plan: Fix API Connection Check voor Chauffeurs

## Probleem Analyse

De Driver App controleert of een bedrijf API credentials heeft geconfigureerd, maar de huidige query faalt omdat:

1. **Meerdere actieve records** - Voor bedrijf `29ba6e89...` zijn er **5 actieve production credentials**
2. **`.maybeSingle()` faalt** - Deze functie verwacht 0 of 1 resultaat, niet meerdere
3. **Geen environment filter** - De query filtert niet op `environment = 'production'`
4. **Geen ordering** - Bij meerdere resultaten wordt niet de nieuwste geselecteerd

### Huidige Situatie (Problematische Query)

```typescript
// DriverApp.tsx regel 88-94
const { data: apiCredentials } = await supabase
  .from('company_api_credentials')
  .select('id, is_active')
  .eq('company_id', companyId)
  .eq('provider', 'chiron')
  .eq('is_active', true)
  .maybeSingle();  // ❌ Faalt bij meerdere resultaten
```

### Database Status

| company_id | environment | count | probleem |
|------------|-------------|-------|----------|
| 29ba6e89... | production | 5 | `.maybeSingle()` faalt |
| df19d50a... | test | 2 | `.maybeSingle()` faalt |

## Oplossing

### 1. Verbeter Query in DriverApp.tsx

De query moet:
- Prioriteit geven aan **production** credentials
- Sorteren op **created_at DESC** (nieuwste eerst)
- **Limit 1** gebruiken in plaats van `.maybeSingle()`
- Controleren op **test_phase_completed_at** voor production credentials

```typescript
// Verbeterde query
const { data: apiCredentials } = await supabase
  .from('company_api_credentials')
  .select('id, is_active, environment, test_phase_completed_at')
  .eq('company_id', companyId)
  .eq('provider', 'chiron')
  .eq('is_active', true)
  .order('created_at', { ascending: false })
  .limit(1)
  .maybeSingle();

// Check of er production credentials zijn OF test credentials met voltooide testfase
const hasApiConnection = !!apiCredentials && (
  apiCredentials.environment === 'production' || 
  apiCredentials.test_phase_completed_at !== null
);
```

### 2. Data Cleanup Migratie

Deactiveer oude duplicaten en behoud alleen de nieuwste actieve credential per company/environment:

```sql
-- Deactiveer duplicaten, behoud alleen de nieuwste per (company_id, provider, environment)
WITH latest_credentials AS (
  SELECT id
  FROM company_api_credentials c1
  WHERE c1.is_active = true
    AND c1.created_at = (
      SELECT MAX(c2.created_at)
      FROM company_api_credentials c2
      WHERE c2.company_id = c1.company_id
        AND c2.provider = c1.provider
        AND c2.environment = c1.environment
        AND c2.is_active = true
    )
)
UPDATE company_api_credentials
SET is_active = false, updated_at = now()
WHERE is_active = true
  AND id NOT IN (SELECT id FROM latest_credentials);
```

### 3. Voorkom Toekomstige Duplicaten

Update de `encrypt-credentials` edge function om oude credentials te deactiveren voordat nieuwe worden opgeslagen:

```typescript
// In encrypt-credentials/index.ts, voor het inserten:
await supabase
  .from('company_api_credentials')
  .update({ is_active: false, updated_at: new Date().toISOString() })
  .eq('company_id', companyId)
  .eq('provider', provider)
  .eq('environment', environment)
  .eq('is_active', true);
```

## Bestanden te Wijzigen

| Bestand | Wijziging |
|---------|-----------|
| `src/pages/DriverApp.tsx` | Query verbeteren met ordering, limit, en environment check |
| `supabase/functions/encrypt-credentials/index.ts` | Deactiveer oude credentials voor insert |
| Database migratie | Cleanup bestaande duplicaten |

## Technische Details

### Query Flow (Na Fix)

```text
1. Driver logt in
2. DriverApp fetcht credentials:
   - Filter: company_id, provider=chiron, is_active=true
   - Order: created_at DESC
   - Limit: 1
3. Check hasApiConnection:
   - TRUE als environment=production OF test_phase_completed_at != null
   - FALSE anders
4. Toon Dashboard of NoApiConnectionScreen
```

### Voordelen van Deze Aanpak

- **Robuust** - Werkt zelfs met meerdere actieve records
- **Backwards compatible** - Bestaande credentials blijven werken
- **Consistent** - Zelfde logica als `chiron-proxy` edge function
- **Schoon** - Data cleanup voorkomt toekomstige problemen

## Verwacht Resultaat

Na implementatie:
1. Chauffeurs kunnen inloggen en het dashboard zien zodra production credentials zijn geactiveerd
2. Geen "No API Connection" scherm meer voor bedrijven met actieve credentials
3. Oude duplicaat-credentials worden automatisch gedeactiveerd

