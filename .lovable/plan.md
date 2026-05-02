# Robuuste prijsinvoer met auto-correctie

## Doel
Eén consistente manier van prijsinvoer in alle rit-dialogen:
- Komma én punt geaccepteerd ("12,5", "12.5", "12,50", "€12,50", "  12 ").
- Automatische normalisatie naar correcte waarde met **exact 2 decimalen** (`12.50`).
- Duidelijke, vertaalde foutmelding bij echt ongeldige invoer (bv. "12,5,5" of "abc").
- Chauffeur hoeft niets handmatig op te lossen — bij `blur` wordt waarde "schoongepoetst" en in het veld geplaatst.

## Waar dit toegepast wordt
1. `src/components/driver/NewRideDialog.tsx` — Quick book ride (chauffeur).
2. `src/components/manager/dispatch/ManagerNewRideDialog.tsx` — Manager nieuwe rit.
3. `src/components/driver/RideCompletionDialog.tsx` — Eindprijs bij afronden rit.
4. `src/components/manager/dashboard/tabs/PricingConfigCard.tsx` — Tarief-config (km/min/start/min) hergebruikt dezelfde util voor consistentie.

## Aanpak

### 1. Nieuwe util: `src/lib/priceInput.ts`
Eén bron van waarheid. API:

```ts
export type PriceParseResult =
  | { ok: true; value: number; formatted: string }   // formatted = "12.50"
  | { ok: false; reason: "empty" | "invalid" | "negative" | "tooLarge" };

export function parsePriceInput(raw: string): PriceParseResult;
export function formatPrice(n: number): string;       // altijd 2 decimalen "12.50"
export function sanitizePriceWhileTyping(raw: string): string; // tijdens onChange: alleen 0-9 , .
```

**Parsing-regels (`parsePriceInput`)**
1. Trim + verwijder valuta-symbolen (`€`, spaties, NBSP).
2. Verwerp string als hij iets anders bevat dan `0-9 , . -`.
3. Tel separators:
   - 0 separators → integer.
   - 1 separator (`,` of `.`) → decimaal scheidingsteken.
   - 2+ separators → de **laatste** is decimaal, de rest zijn duizendtal-scheiders en worden gestript (bv. `1.234,56` → `1234.56`, `1,234.56` → `1234.56`). Als de laatste-sectie meer dan 2 cijfers heeft → `invalid` (voorkomt `12,5,5`).
4. `parseFloat` → `Math.round(n*100)/100` (rounding-veilig, geen floating drift).
5. `< 0` → `negative`; `> 99999` → `tooLarge`.

### 2. UI-gedrag (overal hetzelfde)

| Event | Gedrag |
|---|---|
| `onChange` | `sanitizePriceWhileTyping` (laat alleen cijfers/`,`/`.` toe). Geen foutmelding. |
| `onBlur` | `parsePriceInput` → bij `ok` veld vervangen door `formatted` ("12.50") + foutstaat wissen. Bij fout: foutmelding tonen onder veld + rode border, veld behoudt user input zodat ze kunnen corrigeren. |
| `submit` | `parsePriceInput` opnieuw; bij fout: blokkeer + focus veld + toast met i18n-bericht. Leeg veld blijft toegestaan waar prijs optioneel is (driver). |

Visueel: `aria-invalid`, `aria-describedby` naar foutmelding-`<p>`. Behoud `inputMode="decimal"` maar **wijzig `type="number"` → `type="text"`** (anders accepteert de browser geen komma en blokkeert hij plak-acties zoals "€ 12,50").

### 3. Component-integratie
Kleine wrapper `<PriceInput>` (`src/components/ui/price-input.tsx`) die input + foutmelding + onBlur-normalisatie inkapselt. Props: `value`, `onChange(raw)`, `onValidChange(number|null)`, `required`, `placeholder`, `id`, `label?`. De drie ride-dialogen vervangen hun bestaande `<Input type="number">` blokjes hierdoor; de submit-handlers gebruiken de laatst-gevalideerde number.

### 4. i18n
Nieuwe keys (NL/EN/FR) onder `common.price.*`:
- `invalidFormat` — "Ongeldig prijsformaat. Gebruik bv. 12,50 of 12.50"
- `negative` — "Prijs mag niet negatief zijn"
- `tooLarge` — "Prijs is te hoog"
- `required` — "Vul een prijs in"

### 5. Tests / verificatie (handmatig in preview)
Test-cases die moeten slagen (auto-corrigeren naar getoonde waarde):
- `12` → `12.00`
- `12,5` → `12.50`
- `12.5` → `12.50`
- `12,50` → `12.50`
- `€ 12,50` → `12.50`
- ` 12.50 ` → `12.50`
- `1.234,56` → `1234.56`
- `1,234.56` → `1234.56`

Test-cases die fout moeten geven (geen submit):
- `12,5,5`, `12..5`, `abc`, `-5`, `1000000`

## Out of scope
- Lokale-display formatter met komma per gebruikers-taal. We slaan altijd op met punt (`12.50`) en tonen ook met punt in input — eenvoudig en consistent met huidige DB/types. Kan later toegevoegd worden zonder breaking change.
- Server-side dubbele validatie (al afgedekt door bestaande Zod `z.number().min(0)` in dialogen; we voeden er nu altijd een schone number aan).
