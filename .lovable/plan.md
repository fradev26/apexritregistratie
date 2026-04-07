

## Plan: Filter verwachte fouten uit de error logging

### Probleem
De `initNetworkErrorLogging()` interceptor in `src/lib/errorLogger.ts` logt **alle** niet-OK Supabase responses, inclusief verwachte fouten zoals:
- **Login-fouten (400)**: `invalid_credentials` op `/auth/v1/token` — normale user-fouten
- **Validatiefouten (400)**: Edge Functions zoals `validate-api-credentials` die bewust 400 retourneren bij ongeldige input
- **Auth signup fouten**: Duplicate emails, weak passwords op `/auth/v1/signup`

Dit vervuilt de `client_error_logs` tabel met ~37 niet-actionable meldingen.

### Oplossing
Voeg een filter toe in de fetch interceptor die bekende verwachte foutpatronen overslaat voordat `logClientError` wordt aangeroepen.

### Wijzigingen

**`src/lib/errorLogger.ts`** — in de `initNetworkErrorLogging()` functie (rond regel 84-104):

Na het lezen van de `errorBody` en vóór de `logClientError` call, voeg een check toe:

```typescript
// Skip expected/user-caused errors that are not system issues
const isAuthEndpoint = pathSegment.startsWith('/auth/v1/token') || pathSegment.startsWith('/auth/v1/signup');
const isValidationFunction = pathSegment.includes('validate-api-credentials');

// 400s on auth endpoints = user input errors (wrong password, duplicate email)
// 400s on validation endpoints = expected validation failures
if (response.status === 400 && (isAuthEndpoint || isValidationFunction)) {
  return response;
}

// 422 on auth endpoints = also user input (weak password, invalid email format)
if (response.status === 422 && isAuthEndpoint) {
  return response;
}
```

Dit plaatsen we direct na de `errorBody` read (regel 95) en vóór de `logClientError` call (regel 100). De `return response` zorgt dat de response gewoon doorgestuurd wordt naar de caller zonder te loggen.

### Resultaat
- Login-fouten (`invalid_credentials`) worden niet meer gelogd
- API-validatiefouten worden niet meer gelogd
- Echte 500-fouten, netwerk-fouten en onverwachte 4xx fouten worden wél gelogd
- Eén bestand, ~8 regels toegevoegd

