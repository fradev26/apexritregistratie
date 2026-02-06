

# Plan: Optimalisatie Ritregistratie Systeem

## Probleemanalyse

Na uitgebreid onderzoek van de codebase heb ik de volgende kernproblemen geïdentificeerd:

### Probleem 1: Numerieke Parsing Faalt bij Lege of Ongeldige Invoer

De huidige `parseLocalizedNumber` functie retourneert `0` wanneer een veld leeg is of ongeldig invoer bevat. Dit veroorzaakt problemen bij validatie:

```typescript
// Huidige code (problematisch)
const parseLocalizedNumber = (value: string): number => {
  if (!value || value === '') return 0;  // ← Leeg = 0, maar dat is een geldige waarde
  const normalized = value.replace(',', '.');
  const parsed = parseFloat(normalized);
  return isNaN(parsed) ? 0 : parsed;  // ← NaN wordt ook 0
};
```

**Effect**: Als de chauffeur per ongeluk het veld leegmaakt en daarna "22,44" typt, kan de parsing nog steeds falen als er ongeldige karakters in de string zitten.

### Probleem 2: Input Velden Accepteren Ongeldige Karakters

De huidige `type="text"` inputs met `inputMode="decimal"` accepteren alle karakters. Wanneer gebruikers per ongeluk tekst of speciale karakters invoeren, faalt de parsing.

### Probleem 3: State Reset Issue bij Modal Sluiten

Wanneer de modal wordt gesloten met gegevens maar de rit niet wordt opgeslagen, worden de states gereset. Maar bij het heropenen van de modal kunnen er race conditions ontstaan met de `priceCalculation` memo.

### Probleem 4: Pre-fill Logica Overschrijft Handmatige Invoer

De `useEffect` dependency array bevat `priceCalculation` waardoor de pre-fill logica opnieuw kan triggeren wanneer de GPS-positie verandert, zelfs als `hasInitialized` al `true` is.

---

## Oplossing: Robuuste Input Validatie & State Management

### Stap 1: Verbeterde Invoer Sanitatie

Vervang de huidige `limitDecimals` functie door een robuustere versie die ongeldige karakters filtert:

```typescript
// Nieuwe sanitizeDecimalInput functie
const sanitizeDecimalInput = (value: string, decimals: number): string => {
  if (!value) return '';
  
  // Verwijder alle karakters behalve cijfers, punten en komma's
  let cleaned = value.replace(/[^0-9.,]/g, '');
  
  // Vervang komma door punt voor consistentie
  cleaned = cleaned.replace(',', '.');
  
  // Voorkom meerdere punten
  const parts = cleaned.split('.');
  if (parts.length > 2) {
    cleaned = parts[0] + '.' + parts.slice(1).join('');
  }
  
  // Beperk decimalen
  const [integerPart, decimalPart] = cleaned.split('.');
  if (decimalPart && decimalPart.length > decimals) {
    cleaned = integerPart + '.' + decimalPart.slice(0, decimals);
  }
  
  return cleaned;
};
```

### Stap 2: Verbeterde Parsing met NaN Detectie

```typescript
const parseLocalizedNumber = (value: string): number | null => {
  if (!value || value.trim() === '') return null;
  
  const sanitized = value.replace(',', '.').trim();
  const parsed = parseFloat(sanitized);
  
  return isNaN(parsed) ? null : parsed;
};
```

### Stap 3: Verbeterde Validatie in handleSubmit

```typescript
const handleSubmit = () => {
  setError('');

  const kostprijsNum = parseLocalizedNumber(kostprijs);
  const afstandNum = parseLocalizedNumber(afstand);

  // Check voor null (ongeldige invoer) vs 0 (geldige waarde)
  if (kostprijsNum === null) {
    setError(t('driver.costModal.invalidCost'));
    return;
  }

  if (kostprijsNum < 0) {
    setError(t('driver.costModal.invalidCost'));
    return;
  }

  // Minimum alleen voor automatische berekening
  if (!isManualPrice && kostprijsNum < 5) {
    setError(t('driver.costModal.minimumPrice', { min: '5,00' }));
    return;
  }

  if (afstandNum === null || afstandNum < 0) {
    setError(t('driver.costModal.invalidDistance'));
    return;
  }

  onSubmit(kostprijsNum, afstandNum);
  // Reset state na succesvolle submit
  setKostprijs('');
  setAfstand('');
  setIsManualPrice(false);
};
```

### Stap 4: Stabiele Pre-fill Logica

Verwijder `priceCalculation` uit de dependency array en gebruik alleen `open` en `hasInitialized`:

```typescript
useEffect(() => {
  if (open && !hasInitialized) {
    // Bereken prijs eenmalig wanneer modal opent
    const initialPriceCalc = calculatedDistance && durationMinutes && startTime
      ? calculateRidePrice(calculatedDistance, durationMinutes, new Date(startTime), endTime ? new Date(endTime) : new Date())
      : null;
    
    setIsManualPrice(false);
    setError('');
    
    if (calculatedDistance !== undefined && calculatedDistance > 0) {
      setAfstand(calculatedDistance.toFixed(1).replace('.', ','));
    } else {
      setAfstand('');
    }
    
    if (initialPriceCalc) {
      setKostprijs(formatPriceForInput(initialPriceCalc.totalPrice));
    } else {
      setKostprijs('');
    }
    
    setHasInitialized(true);
  }
  
  if (!open) {
    setHasInitialized(false);
  }
}, [open, hasInitialized]); // Alleen deze dependencies
```

### Stap 5: Betere Loading State tijdens Verzenden

Voeg een `isSubmitting` state toe om dubbele submits te voorkomen:

```typescript
const [isSubmitting, setIsSubmitting] = useState(false);

const handleSubmit = async () => {
  if (isSubmitting) return;
  setIsSubmitting(true);
  
  try {
    // ... validatie en submit logica
    onSubmit(kostprijsNum, afstandNum);
  } finally {
    setIsSubmitting(false);
  }
};
```

---

## Bestanden te Wijzigen

| Bestand | Wijziging |
|---------|-----------|
| `src/components/CostInputModal.tsx` | Volledige refactor van input handling, parsing en validatie |

---

## Verwachte Resultaten

Na implementatie:
1. **Robuuste invoer**: Alleen geldige numerieke karakters worden geaccepteerd
2. **Betrouwbare parsing**: Duidelijk onderscheid tussen "0" (geldig) en "leeg/ongeldig"
3. **Stabiele pre-fill**: Waarden worden niet overschreven door re-renders
4. **Betere UX**: Loading state tijdens verzenden voorkomt dubbele clicks
5. **Foutbestendig**: Ongeldige invoer wordt vriendelijk afgewezen met duidelijke foutmelding

---

## Technische Details

### Data Flow na Optimalisatie

```text
1. Chauffeur klikt op gauge om rit te stoppen
   └── handleStop() → setShowCostModal(true)

2. Modal opent → useEffect triggert eenmalig
   ├── Bereken prijs op basis van GPS + duur
   ├── Pre-fill kostprijs veld (met komma)
   └── Pre-fill afstand veld (met komma)

3. Chauffeur past prijs aan (optioneel)
   ├── sanitizeDecimalInput() filtert ongeldige karakters
   ├── setIsManualPrice(true) als waarde afwijkt
   └── State wordt NIET gereset door re-renders

4. Chauffeur klikt "Rit afronden"
   ├── parseLocalizedNumber() converteert "22,44" → 22.44
   ├── Validatie: null check + minimum check (alleen auto)
   ├── onSubmit(kostprijs, afstand) naar Dashboard
   └── Dashboard stuurt naar Chiron API

5. Chiron-proxy ontvangt correct geformatteerde data
   └── { kostprijs: 22.44, afstand: 5.2 } ✓
```

