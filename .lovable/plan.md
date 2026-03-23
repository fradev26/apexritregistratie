

# Plan: Echte data gebruiken voor Vervoersbewijs & Rittenstaat downloads

## Probleem

De downloadknoppen voor Vervoersbewijs en Rittenstaat in `ApiTab.tsx` gebruiken hardcoded testdata (fictieve chauffeur "Voorbeeldchauffeur", kenteken "1-ABC-123", nep-coördinaten). Klanten hebben documenten nodig met hun echte bedrijfsgegevens.

## Oplossing

Haal de meest recente echte ritten, chauffeur(s) en voertuig(en) op uit de database en gebruik die als basis voor de documenten.

## Wijzigingen in `src/components/manager/tabs/ApiTab.tsx`

1. **Extra state toevoegen** voor de meest recente voltooide rit en de laatste paar ritten van één dienst
2. **Data ophalen in `useEffect`** wanneer `isCredentialsSaved` true is:
   - Haal de **laatste voltooide rit** op (chiron_status = 'aankomst') inclusief driver name, vehicle nummerplaat, en bestuurderspasnummer via joins op `drivers` en `vehicles`
   - Haal de **laatste 5-10 ritten van dezelfde chauffeur/voertuig** op voor de rittenstaat
3. **Vervoersbewijs-knop**: gebruik de echte laatste rit ipv hardcoded data
4. **Rittenstaat-knop**: gebruik de echte rittenlijst ipv de 2 nepritten
5. **Fallback**: als er nog geen ritten zijn (net API ingesteld, nog geen productie), toon een melding dat er nog geen ritten beschikbaar zijn, of genereer een voorbeeld met de echte chauffeur/voertuig maar met "voorbeeld" timestamps

## Technische details

- Query joins: `rides` → `drivers(name, bestuurderspasnummer)` + `vehicles(nummerplaat)`
- Filter op `company_id` en `chiron_status = 'aankomst'` voor voltooide ritten
- Sorteer op `end_time DESC`, limit 1 voor vervoersbewijs, limit 10 voor rittenstaat
- Dienstnummer voor rittenstaat: afgeleid van de datum + eerste rit

