

## Plan: Testdata afstemmen op productieformaat voor geldige Chiron-export

### Probleem
De testrit-functies (`chiron-test-ride` en `chiron-test-batch`) gebruiken hardcoded nep-data:
- `nummerplaat: '1TEST123'` / `'TEST001'`
- `bestuurderspasnummer: '0000000001'` / `'TESTDRIVER001'`

Deze data wordt door Chiron geaccepteerd als API-test, maar wanneer het bedrijf later hun data exporteert via Chiron voor de overheid, worden deze testritten afgekeurd omdat de nummerplaat en het bestuurderspasnummer niet overeenkomen met geregistreerde voertuigen/chauffeurs.

De productie-proxy (`chiron-proxy`) gebruikt wél de echte gegevens van de chauffeur en het voertuig.

### Oplossing
Beide test-functies aanpassen zodat ze echte bedrijfsgegevens gebruiken:
1. Haal een actief voertuig op uit de `vehicles` tabel van het bedrijf
2. Haal een actieve chauffeur op uit de `drivers` tabel van het bedrijf
3. Gebruik hun echte `nummerplaat` en `bestuurderspasnummer`
4. Normaliseer de nummerplaat (verwijder streepjes/spaties) zoals de productie-proxy doet
5. Fallback naar de huidige hardcoded waarden als er nog geen voertuigen/chauffeurs zijn aangemaakt

### Technische wijzigingen

**1. `supabase/functions/chiron-test-ride/index.ts`**
- Na het ophalen van bedrijfsgegevens: query `vehicles` (actief, company_id) en `drivers` (actief, company_id, met bestuurderspasnummer)
- Gebruik echte `nummerplaat` (genormaliseerd) en `bestuurderspasnummer` in de payload
- Importeer of dupliceer `normalizeLicensePlate` uit de proxy

**2. `supabase/functions/chiron-test-batch/index.ts`**
- Zelfde aanpassing: haal echte voertuig- en chauffeurgegevens op
- Gebruik deze in alle 10 testritten
- Normaliseer nummerplaat

**3. Beide functies: validatie toevoegen**
- Als het bedrijf nog geen voertuigen of chauffeurs heeft, geef een duidelijke foutmelding: "Voeg eerst een voertuig en chauffeur toe voordat u de testfase start"

### Wat niet verandert
- De payload-structuur (geneste Chiron-formaat) blijft identiek
- KBO-verwerking blijft identiek
- OAuth-flow blijft identiek
- Timestamp-formattering blijft identiek
- De productie-proxy wordt niet aangepast

