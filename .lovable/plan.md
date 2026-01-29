
# Plan: KBO Nummer Automatische Formattering

## Probleemanalyse

Na onderzoek van de codebase blijkt dat:

1. **Database waarde**: Frades BV's KBO is opgeslagen als `1022876282` (10 cijfers - correct)
2. **Inconsistente logica**: Verschillende Edge Functions formatteren KBO nummers anders
3. **Geen centrale utility**: Er is geen gedeelde functie voor KBO validatie en formattering

## Oplossing

### Stap 1: Centrale KBO Utility Functie

Maak een gedeelde utility in `supabase/functions/_shared/kbo.ts`:

```text
+---------------------------+
|  formatKboNumber(raw)     |
+---------------------------+
| 1. Verwijder alle niet-   |
|    numerieke karakters    |
| 2. Pad naar 10 cijfers    |
|    met leading zeros      |
| 3. Valideer modulo 97     |
| 4. Return geformatteerd   |
+---------------------------+
```

### Stap 2: Update Edge Functions

Update de volgende files om de centrale utility te gebruiken:
- `chiron-test-batch/index.ts`
- `chiron-test-ride/index.ts`  
- `chiron-proxy/index.ts`

### Stap 3: Database Update (optioneel)

Overweeg een database trigger die KBO nummers automatisch normaliseert bij INSERT/UPDATE.

---

## Technische Details

### Nieuwe file: `supabase/functions/_shared/kbo.ts`

```typescript
/**
 * Formats and validates Belgian KBO numbers
 * KBO numbers are exactly 10 digits, with optional leading zeros
 */
export function formatKboNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  
  // Remove all non-digit characters (dots, spaces, etc.)
  const digits = raw.replace(/\D/g, '');
  
  // Pad to 10 digits with leading zeros
  const padded = digits.padStart(10, '0');
  
  // If more than 10 digits, take last 10 (in case of prefix)
  const formatted = padded.slice(-10);
  
  // Basic validation: must be exactly 10 digits
  if (!/^\d{10}$/.test(formatted)) {
    return null;
  }
  
  return formatted;
}

/**
 * Validates KBO number using modulo 97 check
 */
export function validateKboNumber(kbo: string): boolean {
  const formatted = formatKboNumber(kbo);
  if (!formatted) return false;
  
  // Belgian KBO uses modulo 97 validation
  const base = parseInt(formatted.substring(0, 8), 10);
  const check = parseInt(formatted.substring(8, 10), 10);
  
  return (97 - (base % 97)) === check;
}
```

### Update `chiron-test-batch/index.ts` (regels 148-160)

Vervang:
```typescript
let kboNumber = company.kbo_number?.replace(/\D/g, '') || '';
if (kboNumber.length === 9) {
  kboNumber = '0' + kboNumber;
}
```

Met:
```typescript
import { formatKboNumber } from '../_shared/kbo.ts';

const kboNumber = formatKboNumber(company.kbo_number);
if (!kboNumber) {
  console.error('Invalid KBO number:', company.kbo_number);
  return new Response(
    JSON.stringify({ success: false, error: 'Ongeldig KBO-nummer' }),
    { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}
```

### Update `chiron-test-ride/index.ts` (regels 197-201)

Vervang:
```typescript
const rawKbo = company.kbo_number?.replace(/\D/g, '') || '';
const kboNummer = rawKbo.padStart(10, '0');
```

Met:
```typescript
import { formatKboNumber } from '../_shared/kbo.ts';

const kboNummer = formatKboNumber(company.kbo_number);
if (!kboNummer) {
  return new Response(
    JSON.stringify({ success: false, error: 'Ongeldig KBO-nummer' }),
    { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}
```

### Update `chiron-proxy/index.ts` (regel 29-32)

Voeg KBO-formattering toe aan de validatieschema:
```typescript
import { formatKboNumber } from '../_shared/kbo.ts';

// In de schema validatie, transform het nummer
kboNummerExploitant: z.string()
  .transform(val => formatKboNumber(val) || val)
  .refine(val => /^\d{10}$/.test(val), "KBO must be 10 digits"),
```

---

## Samenvatting

| Component | Wijziging |
|-----------|-----------|
| `_shared/kbo.ts` | Nieuwe centrale utility |
| `chiron-test-batch` | Import + gebruik utility |
| `chiron-test-ride` | Import + gebruik utility |
| `chiron-proxy` | Import + gebruik utility |

Dit zorgt voor:
- Consistente KBO formattering over alle edge functions
- Automatische padding naar 10 cijfers
- Betere foutmeldingen bij ongeldige KBO nummers
- Optionele modulo-97 validatie voor extra zekerheid
