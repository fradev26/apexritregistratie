## Doel
Maak het kostprijsveld in de driver-app gebruiksvriendelijk en foutbestendig. Zet het afstandsveld op read-only zodat de GPS-waarde niet per ongeluk wordt overschreven.

## Wijzigingen — `src/components/driver/TripCompletionModal.tsx`

### 1. Afstand → read-only
- Veld krijgt `readOnly` + visueel disabled stijl (`bg-muted cursor-not-allowed`).
- Wijzig naar `type="text"` zodat de waarde altijd met komma getoond wordt (bv. `12,345`).
- Helptekst: "Automatisch berekend via GPS — niet aanpasbaar".
- Als `estimatedDistanceKm === 0`: toon waarschuwing "GPS-tracking niet beschikbaar — neem contact op met manager" en blokkeer submit.

### 2. Kostprijs → robuuste vrije invoer
Vervang `type="number"` door `type="text"` met `inputMode="decimal"` (mobiele numpad mét komma).

**`sanitizePriceInput(raw)` helper:**
- Strip alle tekens behalve cijfers, `,`, `.`
- Reduceer meerdere opeenvolgende scheidingstekens tot één (`10..50` → `10.50`, `10,,50` → `10,50`)
- Sta maximaal één scheidingsteken toe (extra wordt gestript)
- Kap af op max 2 decimalen
- Lege invoer blijft leeg — geen automatische herinvulling

**`parsePrice(value)` helper:**
- Trim, vervang `,` met `.`
- Lege string → `null`
- `parseFloat`, return `null` bij `NaN`

**`formatPriceOnBlur(value)` helper:**
- Geldige waarde → 2 decimalen met komma (`10,5` → `10,50`, `0` → `0,00`)
- Lege invoer blijft leeg
- Ongeldige invoer blijft staan + validatiefout

### 3. State & handlers
- `onChange` → `sanitizePriceInput`
- `onBlur` → `formatPriceOnBlur`
- `canSubmit` → niet-lege afstand + geldige `parsePrice` resultaat ≥ 0
- `handleConfirm` gebruikt `parsePrice` (gestandaardiseerd float met punt) voor de Chiron-payload

### 4. Validatiefouten
Inline onder het veld, bovenop bestaande Chiron-codes (CH1108/1109/1110):
- "Voer een geldig bedrag in"
- "Bedrag moet 0 of meer zijn"

### 5. Edge cases gedekt
| Invoer | Na sanitize | Na blur | Parsed |
|---|---|---|---|
| `""` | `""` | `""` | `null` (blokt submit) |
| `"0"` | `"0"` | `"0,00"` | `0` |
| `"10,50"` | `"10,50"` | `"10,50"` | `10.5` |
| `"10.50"` | `"10.50"` | `"10,50"` | `10.5` |
| `"10..50"` | `"10.50"` | `"10,50"` | `10.5` |
| `"10,,50"` | `"10,50"` | `"10,50"` | `10.5` |
| `"abc12,5x"` | `"12,5"` | `"12,50"` | `12.5` |
| `"10,555"` | `"10,55"` | `"10,55"` | `10.55` |
| `"10000,50"` | `"10000,50"` | `"10000,50"` | `10000.5` |

## Bestanden
- **Edit**: `src/components/driver/TripCompletionModal.tsx`

Geen database-, edge function- of i18n-wijzigingen. Chiron-payload blijft float met punt.