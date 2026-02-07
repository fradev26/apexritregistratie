

## Plan: Herontwerp Testrittencyclus - Fouten Detecteren in Testfase

### Probleem Analyse

Er zijn twee kritieke problemen met de huidige testfase:

#### Probleem 1: Verschillende Codepaden
De testfase gebruikt **andere Edge Functions** dan de productie:
- **Testfase**: `chiron-test-ride` en `chiron-test-batch` - genereren eigen dummy data
- **Productie**: `chiron-proxy` - leest echte data uit database

Dit betekent dat fouten die in productie optreden (zoals het datetime formaat probleem) **niet** worden gedetecteerd in de testfase.

#### Probleem 2: Datetime Formaat
De huidige fout in de logs:
```
DateTimeParseException: Text '2026-02-07T20:29:55.978+00:00' could not be parsed
```
Chiron verwacht `LocalDateTime` formaat (zonder timezone), maar:
- Database retourneert: `2026-02-07T20:29:55.978+00:00`
- Chiron verwacht: `2026-02-07T20:29:55`

### Oplossing Architectuur

```text
HUIDIGE SITUATIE (Foutief)
+-------------------------+     +--------------------------+
|   chiron-test-ride      |     |     chiron-proxy         |
|   chiron-test-batch     |     |   (productie ritten)     |
+-------------------------+     +--------------------------+
| - Eigen dummy data      |     | - Leest uit database     |
| - toISOString() direct  |     | - Database timestamp     |
| - Geen database I/O     |     | - Ander datetime formaat |
+-------------------------+     +--------------------------+
           |                               |
           v                               v
    TEST API (mow-acc)              PROD API (mow)
           |                               |
           v                               v
       ✅ Slaagt                     ❌ Faalt (CH1102+)

NIEUWE SITUATIE (Correct)
+-------------------------+
|     chiron-proxy        | <-- Eén codepad voor ALLES
+-------------------------+
| - Leest uit database    |
| - Normaliseert datetime |
| - Dezelfde logica voor  |
|   test EN productie     |
+-------------------------+
           |
           v
    API (test of prod)
           |
           v
       Consistente resultaten
```

### Stap 1: Fix Datetime Formaat in chiron-proxy

De proxy moet timestamps normaliseren naar Chiron-compatibel formaat:

```typescript
/**
 * Formatteert een timestamp naar Chiron-compatibel LocalDateTime formaat.
 * Chiron verwacht: "2026-02-07T20:29:55" (zonder milliseconds of timezone)
 */
function formatChironDateTime(isoString: string): string {
  // Parse de ISO string en formatteer naar LocalDateTime
  const date = new Date(isoString);
  return date.toISOString().slice(0, 19); // "2026-02-07T20:29:55"
}
```

Aanpassen in `chiron-proxy/index.ts`:
- `rit.vertrektijdstip` → `formatChironDateTime(departureData.start_time)`
- `rit.aankomsttijdstip` → `formatChironDateTime(payload.aankomsttijdstip)`
- `broncreatiedatum` → `formatChironDateTime(now.toISOString())`

### Stap 2: Herontwerp Testfase - Gebruik Echte Flow

In plaats van dummy data in `chiron-test-batch`, laten we de testfase de **echte productie flow** simuleren:

**Optie A: Behoud aparte test functions met identieke logica**
- Pas `chiron-test-ride` aan om dezelfde datetime formatting te gebruiken
- Dit zorgt ervoor dat test en productie dezelfde fouten genereren

**Optie B (Aanbevolen): Laat testfase via chiron-proxy lopen**
- Maak een "test mode" parameter in chiron-proxy
- Testfase stuurt echte payloads door chiron-proxy met `isTest: true`
- Proxy stuurt naar test API (mow-acc) in test mode
- Dit garandeert 100% identieke codepaden

### Stap 3: Implementatie Details

#### Wijziging 1: `chiron-proxy/index.ts` - Datetime Formatting

```typescript
// Toevoegen aan helper functions
function formatChironDateTime(isoString: string): string {
  const date = new Date(isoString);
  // Format: YYYY-MM-DDTHH:mm:ss (zonder Z of +00:00)
  return date.toISOString().slice(0, 19);
}

// Aanpassen in payload building:
if (payload.status === 'vertrek') {
  rit.vertrektijdstip = formatChironDateTime(payload.vertrektijdstip);
  // ...
} else if (payload.status === 'aankomst') {
  rit.vertrektijdstip = formatChironDateTime(departureData.start_time);
  rit.aankomsttijdstip = formatChironDateTime(payload.aankomsttijdstip);
  // ...
}

// broncreatiedatum ook aanpassen:
const chironPayload = {
  // ...
  broncreatiedatum: formatChironDateTime(now.toISOString()),
  // ...
};
```

#### Wijziging 2: `chiron-test-batch/index.ts` - Consistente Formatting

Dezelfde `formatChironDateTime` functie toevoegen zodat testfase identieke fouten toont.

#### Wijziging 3: `chiron-test-ride/index.ts` - Consistente Formatting

Identieke aanpassing voor manuele test ritten.

### Stap 4: Validatie & Foutweergave

Verbeter de UI om Chiron API fouten duidelijk te tonen:

```text
+------------------------------------------+
| Testrit #3: RIT-ABC123                   |
| ❌ Vertrek: Mislukt                       |
|    Fout: "vertrektijdstip ongeldig"      |
| ⏸️ Aankomst: Wachtend                     |
+------------------------------------------+
```

### Bestanden te Wijzigen

| Bestand | Wijziging | Prioriteit |
|---------|-----------|------------|
| `supabase/functions/chiron-proxy/index.ts` | Voeg `formatChironDateTime()` toe en pas alle datetime velden aan | 🔴 Kritiek |
| `supabase/functions/chiron-test-batch/index.ts` | Voeg identieke datetime formatting toe | 🟠 Hoog |
| `supabase/functions/chiron-test-ride/index.ts` | Voeg identieke datetime formatting toe | 🟠 Hoog |
| `supabase/functions/_shared/chiron.ts` | **Nieuw**: Gedeelde utilities voor Chiron (datetime, normalisatie) | 🟡 Medium |

### Technische Details: Chiron DateTime Formaat

Chiron API verwacht `LocalDateTime` zonder timezone informatie:

```text
❌ Fout:    "2026-02-07T20:29:55.978+00:00"  (met timezone offset)
❌ Fout:    "2026-02-07T20:29:55.978Z"       (met Z suffix)
✅ Correct: "2026-02-07T20:29:55"            (LocalDateTime)
```

### Verwachte Resultaten

Na implementatie:

1. **Testfase detecteert dezelfde fouten als productie** - geen verrassingen meer
2. **Datetime formaat is consistent** - CH1102/CH1103/CH1104 fouten opgelost
3. **Foutmeldingen zijn duidelijk** - managers zien exact wat er mis is
4. **Eén bron van waarheid** - datetime formatting in gedeelde utility

### Volgende Stappen

1. Implementeer `formatChironDateTime()` in alle Edge Functions
2. Test met een nieuwe testrit in de testfase
3. Controleer Chiron logs voor succesvolle registratie
4. Pas UI aan om foutdetails te tonen (optioneel)

