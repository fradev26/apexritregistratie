

## Plan: Chiron Ritregistratie Herdenkening

### Probleemanalyse

De Chiron API logs tonen 4 specifieke fouten:

| Code | Fout | Oorzaak |
|------|------|---------|
| CH1102 | Vertrektijdstip ontbreekt | Bij aankomst worden vertrekgegevens niet meegezonden |
| CH1103 | Vertrekpunt lengtegraad ontbreekt | Vertreklokatie ontbreekt bij aankomstmelding |
| CH1104 | Vertrekpunt breedtegraad ontbreekt | Vertreklokatie ontbreekt bij aankomstmelding |
| CH1212 | Kentekenplaat mag enkel alfanumerieke tekens bevatten | Streepjes in nummerplaat (bv. T-XAS-686) zijn niet toegestaan |

### Kernprobleem

Chiron vereist dat de aankomstmelding **alle ritgegevens** bevat (zowel vertrek- als aankomstdata). De huidige implementatie stuurt alleen de aankomstgegevens.

### Oplossing in 3 Stappen

#### 1. Nummerplaat Normalisatie
- Nummerplaat opschonen voordat het naar Chiron wordt gestuurd
- Alle niet-alfanumerieke tekens verwijderen (streepjes, spaties)
- Implementeren in `chiron-proxy` edge function

#### 2. Vertrekgegevens Opslaan bij Start
De huidige flow is:
```text
START RIT -> localStorage (ritnummer, startTime, startLocation)
EINDE RIT -> Chiron (alleen aankomstdata)
```

De nieuwe flow wordt:
```text
START RIT -> localStorage + Database (volledige vertrekdata)
EINDE RIT -> Chiron (vertrek + aankomstdata)
```

#### 3. Chiron Proxy Aanpassen
Bij status "aankomst" moeten de vertrekgegevens uit de database worden opgehaald en meegezonden.

### Technische Implementatie

**Stap 1: ActiveTrip Type Uitbreiden**

Huidige ActiveTrip:
```typescript
interface ActiveTrip {
  ritnummer: string;
  startTime: string;
  startLocation: { latitude: number; longitude: number };
  rideId?: string;
}
```

Nieuw (ongewijzigd, data komt uit database):
```typescript
// Geen wijziging nodig - we halen vertrekdata uit rides tabel
```

**Stap 2: Chiron Proxy Edge Function Aanpassen**

- Bij status `aankomst`: ritnummer gebruiken om vertrekgegevens op te halen uit `rides` tabel
- Vertrekdata toevoegen aan Chiron payload
- Nummerplaat normaliseren (streepjes verwijderen)

Nieuwe Chiron payload voor aankomst:
```json
{
  "status": "aankomst",
  "ritnummer": "RIT-XXX",
  "rit": {
    "voertuig": { "nummerplaat": "TXAS686" },
    "vertrektijdstip": "2026-02-07T19:20:33Z",
    "vertrekpunt": { "lengtegraad": 3.67, "breedtegraad": 51.03 },
    "aankomsttijdstip": "2026-02-07T19:38:23Z",
    "aankomstpunt": { "lengtegraad": 3.74, "breedtegraad": 51.02 }
  }
}
```

**Stap 3: Validatie Schema Aanpassen**

Zod schema voor aankomst uitbreiden om optionele vertrekvelden te accepteren (worden door proxy toegevoegd).

### Bestanden te Wijzigen

1. **`supabase/functions/chiron-proxy/index.ts`**
   - Functie `normalizeLicensePlate()` toevoegen
   - Bij aankomst: vertrekdata ophalen uit rides tabel
   - Volledige payload bouwen met vertrek + aankomst data

2. **`src/lib/chironApi.ts`**
   - Geen wijzigingen nodig (logica verplaatst naar backend)

3. **`src/components/driver/DriverDashboard.tsx`**
   - Geen wijzigingen nodig (database opslag werkt al correct)

### Dataflow Na Implementatie

```text
1. Chauffeur start rit
   ├─> Payload naar chiron-proxy (status: vertrek)
   ├─> Genormaliseerde nummerplaat (zonder streepjes)
   ├─> Chiron ontvangt correcte data
   └─> Rit opgeslagen in database met start_time, start_lat, start_lng

2. Chauffeur eindigt rit
   ├─> Payload naar chiron-proxy (status: aankomst, ritnummer)
   ├─> Proxy haalt vertrekdata op uit database via ritnummer
   ├─> Combineert vertrek + aankomst data
   ├─> Genormaliseerde nummerplaat
   └─> Chiron ontvangt volledige ritdata
```

### Voordelen

- **Geen frontend wijzigingen**: Alle logica in backend
- **Volledigheid**: Chiron ontvangt altijd complete ritgegevens
- **Robuust**: Database als bron van waarheid voor vertrekdata
- **Backward compatible**: Bestaande chauffeur app werkt zonder updates

