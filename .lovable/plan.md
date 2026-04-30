# Strikte completion-validatie + opkuis historische ritten

## Achtergrond

Uit de analyse van Ionmobiliteitplus blijkt dat 10 live ritten in onze database als `chiron_status='aankomst'` met `is_error=false` staan, maar dat **`afstand_km` en `kostprijs_eur` NULL zijn**. Chiron heeft die aankomstberichten dus altijd geweigerd met **CH1108 (Afstand ontbreekt)** en **CH1109 (Kostprijs ontbreekt)** — vandaar 0 succesvolle aankomstberichten in het Chiron-portaal.

De huidige `chiron-proxy` weigert vandaag aankomstpayloads zonder die velden, maar:
1. De `TripCompletionModal` heeft `kostprijs="0.00"` als default — een driver kan onbedoeld een rit afsluiten met €0 zonder contract.
2. Default `afstand` = GPS-Haversine-schatting (kan 0 zijn bij slecht signaal).
3. Geen visuele blokkade bij lege velden voordat de gebruiker op "Bevestigen" drukt.

## Wat dit plan oplevert

1. **Driver flow blokkeert effectief** elke aankomst zonder geldige afstand én kostprijs.
2. **Historische "fantoom-aankomsten" worden gewist** zodat de manager een schone testbatch kan opnieuw draaien.

---

## Wijzigingen

### 1. `src/components/driver/TripCompletionModal.tsx` — strikte validatie

- Default-waarde voor `afstand` = leeg veld als GPS-schatting 0 is (geen misleidende "0.000" tonen).
- Default-waarde voor `kostprijs` = **leeg** (geen "0.00") zodat de driver het bewust moet invullen.
- `handleConfirm` weigert met expliciete Chiron-foutcodes:
  - leeg afstandveld → "Afstand is verplicht voor Chiron (CH1108)"
  - leeg kostprijsveld → "Kostprijs is verplicht voor Chiron (CH1109)"
  - `afstand <= 0` → "Afstand moet groter zijn dan 0 km"
  - `kostprijs == 0` zonder contract → "Bij kostprijs €0 zijn contractnummer en contractant verplicht (CH1110)"
- "Bevestigen"-knop blijft **disabled** tot beide velden iets bevatten (defense in depth).

### 2. Opkuis historische data Ionmobiliteitplus

Via insert-tool uitvoeren:

```sql
-- Wis 10 fantoom-aankomsten zonder afstand/kostprijs
DELETE FROM rides
WHERE company_id = '871f1f23-0019-4eac-8670-d517e875d878'
  AND afstand_km IS NULL
  AND kostprijs_eur IS NULL;

-- Wis oude testritten (10 vertrek + 10 aankomst van 2026-04-19) zodat manager opnieuw kan testen
DELETE FROM chiron_test_rides
WHERE company_id = '871f1f23-0019-4eac-8670-d517e875d878';

-- Reset testfase-vlag op credentials
UPDATE company_api_credentials
SET test_phase_completed_at = NULL
WHERE company_id = '871f1f23-0019-4eac-8670-d517e875d878'
  AND provider = 'chiron';
```

### 3. Geen wijziging nodig in `chiron-proxy`

Bevat al de `DISTANCE_OR_PRICE_MISSING`-guard. Server-side validatie blijft als laatste vangnet.

## Wat dit NIET doet

- Geen wijziging aan de test-batch edge function (werkt al correct met afstand+kostprijs).
- Geen retroactieve "alsnog naar Chiron sturen" voor de 10 gewiste ritten — die zijn historisch verloren en moeten door de manager met een nieuwe testbatch worden vervangen.
- Geen wijziging aan i18n-keys — foutmeldingen blijven in NL omdat ze direct naar Chiron-foutcodes verwijzen (consistent met bestaande modal).

## Test na deploy

1. Manager logt in → API-tab → "Genereer 10 testritten" → moet nu 10/10 succesvol tonen (vertrek + aankomst).
2. Driver opent de PWA → start rit → tikt STOP → completion-modal kan **niet** worden bevestigd zonder afstand én kostprijs.
3. Chiron-portaal van Ionmobiliteitplus toont na nieuwe testbatch: 10 vertrek + 10 aankomst succesvol.
