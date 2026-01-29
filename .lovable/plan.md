

# Plan: Fix Chiron Test Batch OAuth Endpoint

## Diagnose Samenvatting

De "Edge Function returned a non-2xx status code" fout wordt veroorzaakt doordat de `chiron-test-batch` edge function een **verkeerde OAuth URL** gebruikt die niet bereikbaar is vanuit Supabase.

### Gevonden Probleem

| Aspect | Detail |
|--------|--------|
| **Fout** | DNS lookup failure voor `authenticatie-acc.vlaanderen.be` |
| **Oorzaak** | Verkeerde OAuth endpoint in `chiron-test-batch` |
| **Impact** | Alle testritten falen voordat ze beginnen |
| **Eerder testritten?** | Nee, 0 testritten gevonden in database |

### Vergelijking URLs

```text
❌ chiron-test-batch:
   https://authenticatie-acc.vlaanderen.be/op/v1/token

✅ validate-api-credentials (werkt):
   https://mow-acc.api.vlaanderen.be/oauth/token

✅ chiron-proxy (werkt):
   https://mow-acc.api.vlaanderen.be/oauth/token
```

## Technische Oplossing

### Bestand: `supabase/functions/chiron-test-batch/index.ts`

**Wijziging op regel 10:**

```typescript
// WAS (verkeerd):
const CHIRON_TEST_TOKEN_URL = 'https://authenticatie-acc.vlaanderen.be/op/v1/token';

// WORDT (correct):
const CHIRON_TEST_TOKEN_URL = 'https://mow-acc.api.vlaanderen.be/oauth/token';
```

**Optioneel - Productie URL toevoegen (regel 11):**

```typescript
// WAS:
const CHIRON_TEST_API_URL = 'https://mow-acc.api.vlaanderen.be/chiron/taxirit/v1/taxirit';

// WORDT (voeg productie ondersteuning toe):
const CHIRON_TOKEN_URLS = {
  test: 'https://mow-acc.api.vlaanderen.be/oauth/token',
  production: 'https://mow.api.vlaanderen.be/oauth/token',
};
const CHIRON_API_URLS = {
  test: 'https://mow-acc.api.vlaanderen.be/chiron/taxirit/v1/taxirit',
  production: 'https://mow.api.vlaanderen.be/chiron/taxirit/v1/taxirit',
};
```

**Wijziging in token ophalen logica (regel ~131):**

```typescript
// Gebruik environment-aware URL
const tokenUrl = CHIRON_TOKEN_URLS[credentials.environment] || CHIRON_TOKEN_URLS.test;

const tokenResponse = await fetch(tokenUrl, {
  // ... rest van de code
});
```

## Samenvatting Wijzigingen

| Bestand | Wijziging |
|---------|-----------|
| `supabase/functions/chiron-test-batch/index.ts` | Corrigeer OAuth token URL naar `mow-acc.api.vlaanderen.be` |

## Verwacht Resultaat

Na de fix:
1. OAuth token wordt succesvol opgehaald
2. 10 testritten worden verstuurd naar de Chiron TEST omgeving
3. Voortgang wordt correct bijgewerkt (0/20 → 20/20)
4. Testfase kan worden afgerond

