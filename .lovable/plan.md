
## Plan: Behoud Start-knop met Correcte Chiron-gegevens

### Huidige Status & Analyse

De implementatie is **grotendeels correct**, maar we moeten controleren en valideren dat alles samen werkt:

**Wat werkt al:**
1. ✅ **Startknop (handleStart)**: Slaat ritnummer, vertrektijd en vertreklocatie op in database en localStorage
2. ✅ **Stopknop (handleStop)**: Opent modal voor invoer prijs/afstand
3. ✅ **Chiron-proxy Normalisatie**: Verwijdert streepjes uit nummerplaat (CH1212 fix)
4. ✅ **Chiron-proxy Data Merge**: Bij "aankomst" haalt proxy vertrekdata uit database en voegt toe
5. ✅ **Database Opslag**: Ritten worden correct opgeslagen met start_time, start_lat, start_lng

**Hoe het samen werkt:**

```
1. START KLIK
   ├─ Genereer ritnummer
   ├─ Zend "vertrek" naar Chiron (met genormaliseerde nummerplaat)
   └─ Sla op in database: start_time, start_lat, start_lng, ritnummer

2. STOP KLIK
   ├─ Vraag prijs en afstand
   ├─ Zend "aankomst" naar Chiron-proxy (ritnummer + aankomstdata)
   ├─ Proxy haalt vertrekdata op uit database via ritnummer
   ├─ Proxy combineert: vertrek + aankomst data (incl. nummerplaat normalisatie)
   ├─ Stuurt complete payload naar Chiron
   └─ Chiron ontvangt: vertrektijd, vertreklocatie, aankomsttijd, aankomstlocatie, afstand, prijs
```

### Validatie & Tests

De implementatie moet nu volgende problemen **opgelost** hebben:

| Code | Probleem | Oplossing | Status |
|------|----------|-----------|--------|
| CH1102 | Vertrektijdstip ontbreekt | Proxy voegt start_time toe uit database | ✅ Implementeerd |
| CH1103 | Vertrekpunt lengtegraad ontbreekt | Proxy voegt start_lng toe uit database | ✅ Implementeerd |
| CH1104 | Vertrekpunt breedtegraad ontbreekt | Proxy voegt start_lat toe uit database | ✅ Implementeerd |
| CH1212 | Kentekenplaat met streepjes | normalizeLicensePlate() verwijdert streepjes | ✅ Implementeerd |

### Plan: Verificatie & Fijnafstelling

**Stap 1: Validatie Error Handling**
- Zorg dat als de proxy geen vertrekdata kan vinden (rijid niet in database), een duidelijke fout wordt getoond
- Dit is al geïmplementeerd (regel 387-396 in chiron-proxy/index.ts)

**Stap 2: Logging Verbeteringen**
- Voeg extra logging toe aan handleCostSubmit om te zien welke payload naar Chiron gaat
- Dit helpt bij toekomstig debuggen

**Stap 3: End-to-End Test**
- Test volledige flow: Start → Wacht → Stop → Voer prijs in → Verzend
- Controleer Chiron logs voor een succesvolle registratie (geen CH1102/CH1103/CH1104/CH1212 fouten)
- Controleer database: ride record bevat correcte start_time, start_lat, start_lng, end_time, end_lat, end_lng

**Stap 4: Foutafhandeling Verbeteren**
- Voeg betere error handling toe voor wanneer chiron-proxy kan ontdekken dat vertrekdata ontbreekt
- Dit is al geïmplementeerd: de proxy stuurt een DEPARTURE_DATA_MISSING fout terug

### Mogelijke Issues & Fallbacks

1. **Database Opslag Fails**: Als start_time niet wordt opgeslagen, kan proxy geen vertrekdata vinden
   - Oplossing: Controleer in handleStart of database insert geslaagd is, toon fout indien niet

2. **GPS Niet Beschikbaar bij Start**: Position kan null zijn
   - Huiding: Huidge code handelt dit af met try-catch en fallback naar eerder opgeslagen position

3. **Typo in Chiron Payload**: Als velden niet correct zijn gematcht aan Chiron schema
   - Huiding: Proxy valideert en logt alle velden uitgebreid

### Bestanden Status

| Bestand | Status | Nodig? |
|---------|--------|--------|
| `chiron-proxy/index.ts` | ✅ Geïmplementeerd | Nee, werkt al |
| `DriverDashboard.tsx` | ✅ Correct | Nee, werkt al |
| `chironApi.ts` | ✅ Correct | Nee, werkt al |
| `types/driver.ts` | ✅ Correct | Nee, werkt al |

### Aanbevelingen

**Keuze A: Alleen Testen** (Aanbevolen)
- Controleer of de huidige implementatie werkt door een complete ride te registreren
- Bekijk edge function logs om te verifiëren dat Chiron juiste data ontvangt
- Pas alleen aan als er nog problemen zijn

**Keuze B: Aanvullende Logging**
- Voeg meer logging toe aan handleCostSubmit in DriverDashboard
- Dit helpt bij diagnosticeren van toekomstige problemen

**Keuze C: Foutafhandeling Verbeteren**
- Voeg validatie toe in handleStart om te checken of database insert geslaagd is
- Toon duidelijke fout aan driver als database niet beschikbaar is

### Volgende Stappen

1. **Test de complete flow end-to-end**
2. **Bekijk Chiron edge function logs** (check op CH1102/CH1103/CH1104/CH1212 fouten)
3. **Controleer database ride records** (controleer op correcte start/end data)
4. **Monitor productie** voor eventuele terugkomende fouten

Als alles werkt, is het systeem gereed voor gebruik!
