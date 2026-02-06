

# Plan: Automatische Prijsberekening voor Ritafronding

## Overzicht

Implementeer een prijsberekeningssysteem gebaseerd op de FRADES pricing sheet dat automatisch de ritprijs berekent bij het stoppen van een rit. De chauffeur ziet de berekende prijs maar kan deze handmatig aanpassen indien nodig (bijv. Uber-ritten).

---

## Huidige Situatie

De `CostInputModal` toont momenteel alleen:
- Een leeg prijsveld dat de chauffeur moet invullen
- Een vooraf ingevulde GPS-afstand

**Probleem**: De chauffeur moet handmatig de prijs berekenen of inschatten.

---

## Oplossing

### 1. Nieuwe Prijsberekening Library

Maak `src/lib/pricing.ts` met de FRADES tarieven:

```typescript
// Basis tarieven
const PRICING_CONFIG = {
  basePrice: 5.00,           // €5,00 per rit
  pricePerKm: 0.75,          // €0,75/km
  pricePerMinute: 1.00,      // €1,00/min
  
  // Toeslagen
  nightSurchargePercent: 0.20,  // +20% (22:00-06:00)
  weekendSurchargePercent: 0.20, // +20% (za-zo)
  peakHourMultiplier: 1.15,     // x1,15 (7-9u & 17-19u)
  
  // Luchthaven
  toAirportSurcharge: 20.00,
  fromAirportSurcharge: 10.00,
  
  // Wachttijd
  freeWaitingMinutes: 15,
  waitingPricePerMinute: 1.00,
  
  // Zone positionering (afstand van hub Gent)
  zones: [
    { maxKm: 20, cost: 0 },
    { maxKm: 40, cost: 15 },
    { maxKm: 65, cost: 30 },
    { maxKm: 90, cost: 50 },
  ]
};

interface PriceCalculation {
  basePrice: number;
  distanceCost: number;
  timeCost: number;
  nightSurcharge: number;
  weekendSurcharge: number;
  peakHourSurcharge: number;
  zoneCost: number;
  totalPrice: number;
  breakdown: string[];
}

export function calculateRidePrice(
  distanceKm: number,
  durationMinutes: number,
  startTime: Date,
  endTime: Date
): PriceCalculation { ... }
```

### 2. Verbeterde CostInputModal

Pas de modal aan om:
1. **Berekende prijs te tonen** met breakdown
2. **Pre-fill** het kostprijsveld met de berekende prijs
3. **Toggle** tussen "Berekend" en "Handmatig" modus
4. **Toon breakdown** van de prijscomponenten

```text
┌─────────────────────────────────────────┐
│  Rit Afronden                           │
├─────────────────────────────────────────┤
│  📊 Berekende Prijs                     │
│  ┌─────────────────────────────────────┐│
│  │ Basisprijs:         €5,00           ││
│  │ Afstand (12,5 km):  €9,38           ││
│  │ Tijd (18 min):      €18,00          ││
│  │ Nachttoeslag:       €6,48           ││
│  │ ─────────────────────────           ││
│  │ TOTAAL:             €38,86          ││
│  └─────────────────────────────────────┘│
│                                         │
│  Prijs (€)                              │
│  ┌─────────────────────────────────────┐│
│  │ 38,86                    [✏️ Edit]  ││
│  └─────────────────────────────────────┘│
│  ℹ️ Pas aan indien afwijkend (bijv. Uber)│
│                                         │
│  Afstand (km)                           │
│  ┌─────────────────────────────────────┐│
│  │ 12,5                    📍 GPS      ││
│  └─────────────────────────────────────┘│
│                                         │
│  [────────── STOP RIT ──────────]       │
│  [         Annuleren            ]       │
└─────────────────────────────────────────┘
```

### 3. Data Flow Aanpassingen

Update `DriverDashboard.tsx`:
- Bereken de verstreken tijd in minuten
- Pas de `CostInputModal` aan om meer data te ontvangen:
  - `calculatedDistance` (al aanwezig)
  - `durationMinutes` (nieuw)
  - `startTime` (nieuw)
  - `endTime` (nieuw)

---

## Bestanden te Maken/Wijzigen

| Bestand | Actie | Beschrijving |
|---------|-------|--------------|
| `src/lib/pricing.ts` | **Nieuw** | Prijsberekening logica met FRADES tarieven |
| `src/components/CostInputModal.tsx` | **Wijzigen** | Voeg prijsberekening en breakdown toe |
| `src/components/driver/DriverDashboard.tsx` | **Wijzigen** | Geef extra data door aan modal |
| `src/i18n/locales/nl.json` | **Wijzigen** | Nieuwe vertalingen voor prijscomponenten |
| `src/i18n/locales/en.json` | **Wijzigen** | Engelse vertalingen |
| `src/i18n/locales/fr.json` | **Wijzigen** | Franse vertalingen |

---

## Technische Details

### Prijsberekening Formule

```text
TOTAAL = Basis + (Afstand × €0,75) + (Tijd × €1,00) + Toeslagen

Toeslagen:
- Nacht (22:00-06:00): +20% van subtotaal
- Weekend (za-zo): +20% van subtotaal  
- Piekuur (7-9u, 17-19u): ×1,15
```

### Props Update voor CostInputModal

```typescript
interface CostInputModalProps {
  open: boolean;
  onSubmit: (kostprijs: number, afstand: number) => void;
  onCancel: () => void;
  calculatedDistance?: number;
  // Nieuw:
  durationMinutes?: number;
  startTime?: string;
  endTime?: string;
}
```

### Handmatige Override Flow

1. Modal opent met berekende prijs pre-filled
2. Chauffeur ziet breakdown van prijscomponenten
3. Optie om prijs aan te passen:
   - Klik op "Bewerken" icoon naast prijs
   - Veld wordt bewerkbaar
   - Kleine tekst: "Prijs handmatig aangepast"
4. Bij verzenden: verstuur de (eventueel aangepaste) prijs

---

## UX Overwegingen

1. **Transparantie**: Chauffeur ziet exact hoe prijs is opgebouwd
2. **Flexibiliteit**: Handmatige aanpassing altijd mogelijk
3. **Snelheid**: Pre-filled prijs = minder invoer nodig
4. **Duidelijkheid**: Visuele indicator bij handmatige wijziging

---

## Toekomstige Uitbreidingen (Niet in Scope)

- Luchthaven detectie via GPS
- Zone berekening via Google Maps API
- Surge pricing integratie
- Wachttijd tracking

