# Plan: vervoersbewijs en rittenstaat volgens referentie-opmaak

## Vastgestelde huidige situatie

- De PDF-code gebruikt al `jsPDF` en `jspdf-autotable`, maar beide documenten hebben nu een veel eenvoudigere indeling dan de gevraagde referentie.
- Downloads bestaan op twee plaatsen: de live rittenlijst en de Chiron-testfase. De testfase leest uit de blijvende `chiron_test_ride_archive`.
- Het archief bevat de volledige vertrek- en aankomstpayload. Live gecontroleerd: `rit.afstand.waarde`, `rit.kostprijs.waarde`, beide tijdstippen, beide coördinaten, nummerplaat en bestuurderspasnummer zijn daar aanwezig. De huidige omzetting leest afstand en prijs nog niet uit.
- De huidige automatische testbatch geeft alle ritten nagenoeg dezelfde vertrektijd; de aankomsttijden lopen wel op. Daardoor overlappen de ritten.
- Adressen bestaan op live ritten als `pickup_address` en `dropoff_address`. De bestaande beveiligde `maps-proxy` ondersteunt reverse geocoding, maar documentdownloads gebruiken die nog niet.
- De huidige rittenstaat-download bundelt alle zichtbare voltooide ritten, ook wanneer chauffeur of voertuig verschilt. Het gebruikte dienstnummer wordt bovendien lokaal verzonnen en is niet opgeslagen.

## Ontbrekende velden en oplossing

| Doelveld | Huidige toestand | Oplossing |
|---|---|---|
| BTW-tarief personenvervoer | Ontbreekt | `companies.vat_rate_passenger numeric`, standaard `6`, met geldige bereikcontrole. |
| Klachteninstantie | Ontbreekt | `companies.complaint_authority text`, optioneel; verplicht controleren vóór vervoersbewijsdownload. |
| Klachtentelefoon | Ontbreekt | `companies.complaint_phone text`, optioneel; samen met instantie invulbaar bij Bedrijf-instellingen. |
| Intern wagennummer | Ontbreekt | `vehicles.internal_number text`, optioneel, invulbaar in het bestaande voertuigformulier. |
| Intern personeelsnummer | Ontbreekt | `drivers.internal_number text`, optioneel, invulbaar in het bestaande chauffeurformulier. |
| Voornaam en achternaam afzonderlijk | Alleen `drivers.name` bestaat | Geen naamdelen gokken. Voeg optionele `first_name` en `last_name` toe en maak ze invulbaar. Bestaande volledige naam blijft bruikbaar; als naamdelen ontbreken, wordt die ongewijzigd getoond in plaats van kunstmatig gesplitst. |
| Kilometerstand begin/einde | Ontbreekt volledig | Geen waarden verzinnen: `KM start` en `KM einde` tonen `-`; `Kilometers` gebruikt de som van ritafstanden zoals gevraagd. Er worden nu geen extra tellerkolommen toegevoegd, omdat er geen invoerflow of betrouwbare bron is. |
| Pauzeduur | Ontbreekt | Gebruik de expliciet voorgeschreven standaard `0` minuten; geen opslagwijziging nodig. |
| Overig / Verrekenen / Extern / Min | Ontbreken als bron | Gebruik uitsluitend de expliciet voorgeschreven nullen (`0`, `0.00`) in de doelopmaak. |
| Dienstnummer / dienstregistratie | Niet opgeslagen; huidige code maakt ter plekke twee verschillende nummers | Maak één deterministische dienstgroepering per chauffeur, voertuig en Brusselse kalenderdatum, en één gedeelde dienstnummerfunctie. De testbatch vormt één dienst. Zo bevat ieder document precies één consistente dienst zonder een nieuw, onbeheerd dienstmodel te introduceren. |
| Adressen in testarchief | Ontbreken | Voeg optionele ophaal- en bestemmingsadresvelden toe aan het archief. Reverse-geocode ontbrekende adressen één keer via `maps-proxy` en bewaar ze via een beperkt, bedrijfsgebonden databasepad; bij mislukking blijft de PDF-waarde `-`. |
| Testrit-klant, betaalwijze en toegewezen tijd | Niet aanwezig in de Chiron-payload of het archief | Toon geen fictieve data: reiziger `INSTAPRIT`, betaalwijze `-`, toegewezen tijd `-`. |

## Uitvoering

1. **Database uitbreiden**
   - Voeg de drie bedrijfsinstellingen, interne voertuig-/chauffeursnummers en optionele naamdelen toe.
   - Voeg cachevelden voor beide adressen aan het testarchief toe.
   - Pas grants/RLS veilig toe: managers alleen voor hun eigen bedrijf, platformadmins waar al toegestaan; adresverrijking kan alleen de twee cachevelden wijzigen.
   - Werk de gegenereerde clienttypes bij via de normale backend-tooling, zonder auto-generated bestanden handmatig te wijzigen.

2. **Bedrijf en vloot invulbaar maken**
   - Breid Bedrijf-instellingen uit met BTW-tarief, klachteninstantie en klachtentelefoon.
   - Breid voertuig- en chauffeurformulieren uit met de optionele interne nummers en afzonderlijke naamdelen.
   - Houd bestaande gegevens en flows intact.

3. **Eén documentgegevenslaag bouwen**
   - Haal voor live ritten bedrijf + facturatieadres, klant, chauffeur en voertuig in één consistente vorm op.
   - Gebruik `company_billing_details` als primaire adres/BTW-bron en de bestaande bedrijfsvelden als gecontroleerde fallback; lege regels worden overgeslagen.
   - Lees testafstand, testprijs, tijden, coördinaten, nummerplaat en pasnummer exact uit de opgeslagen payloads. Zoek de chauffeur op via het pasnummer, niet via “eerste actieve chauffeur”.
   - Vul ontbrekende live adressen via `maps-proxy` aan en sla ze op in `rides`; doe hetzelfde éénmalig voor de adrescache van het testarchief.
   - Parseer opgeslagen adressen in “straat + nummer” en “postcode gemeente”; als dit niet betrouwbaar lukt, behoud de beschikbare adresregel en toon `-` voor het ontbrekende deel.
   - Format­teer alle datums en tijden expliciet in `Europe/Brussels`.

4. **Vervoersbewijs herbouwen**
   - A4 staand, Helvetica, vijf blokken in exact de gevraagde volgorde en uitlijning.
   - Bedrijfsblok rechts; titel `VERVOERSBEWIJS #<ritnummer>` links met ritgegevens rechts; traject- en prijstabellen met RGB `238,238,238`; exacte slottekst en vetgedrukte klachtgegevens.
   - Coördinaten met zes decimalen, afstand en bedragen met twee decimalen en punt; prijs inclusief BTW terugrekenen met correcte centafronding.
   - Ontbrekende waarden als `-`, behalve expliciet voorgeschreven nullen.
   - Footer links `APEX Tracker`, rechts Brusselse afdruktijd; bestaande bestandsnaam behouden.

5. **Rittenstaat herbouwen**
   - A4 liggend, Helvetica, exact kopblok, tweeregelig dienstblok, compacte tweeregelige rittabel, totalen, afrekening en footer.
   - Definieer alle rittabelkolommen in één configuratiearray met `key`, kop, breedte, uitlijning en waardefunctie.
   - Gebruik de gevraagde betaalcodes, klant/instapritlogica, statuscodes, rit- en kilometertotalen en veilige `KM/res`-berekening.
   - Geen gekleurde kop of rasterlijnen; bedragen en afstanden exact formatteren.
   - Download per gegroepeerde dienst in plaats van één document over gemengde chauffeurs/voertuigen; bestandsnaam blijft `rittenstaat_<dienstnummer>_<yyyyMMdd>.pdf`.

6. **Downloadblokkades en meldingen**
   - Blokkeer het vervoersbewijs als klachteninstantie of klachtentelefoon ontbreekt en toon de voorgeschreven melding met verwijzing naar Bedrijf-instellingen.
   - Blokkeer relevante documenten als adres, BTW-nummer of exploitatievergunning ontbreekt, met een concrete melding die het ontbrekende gegeven noemt.
   - Toon pas een succesmelding nadat een PDF werkelijk is aangemaakt.

7. **Testbatch-tijden corrigeren zonder Chiron-contract te wijzigen**
   - Leg één basistijdstip per batch vast en plan tien afgeronde ritten sequentieel in het verleden, telkens minimaal één minuut tussen vorige aankomst en volgende vertrek.
   - Laat payload-builders, serializer, endpoints, foutafhandeling en de regel “geen Updates in de testfase” ongewijzigd.

8. **Tests en verificatie**
   - Voeg per document een Vitest-test toe die via gemockte jsPDF-uitvoer alle labels, veldwaarden en berekende totalen controleert.
   - Dek expliciet af: ritprijs `1.00` bij 6% → `0.94` + `0.06`; klantnaam versus `INSTAPRIT`; 11 cashritten van `1.00`; nul kilometer zonder delingsfout; testarchiefafstand en -prijs; uitsluitend `APEX Tracker` in de footer.
   - Voeg gerichte tests toe voor Brusselse tijdzone, adresfallback/cache, kolomconfiguratie en niet-overlappende testtijden.
   - Controleer bestaande tests, actuele buildstatus en beide PDF-downloadpaden. De Chiron-verzendketen buiten de toegestane testtijdwijziging blijft onaangeroerd.

## Technische afbakening

- Behouden: `jsPDF`, `jspdf-autotable`, Helvetica en A4.
- Niet wijzigen: outbox, worker, proxy, productie-payload-builder of serializer.
- Geen externe softwarebranding, geen fictieve waarden en geen reverse-geocoding bij iedere download.
- Bestaande archiefpayloads blijven de bron voor testdocumenten; de nieuwe adresvelden zijn alleen een herbruikbare weergavecache.
