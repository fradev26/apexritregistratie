

# Plan: Hernoemen naar "Bronnen" + Volledige Content Optimalisatie

## Overzicht

Dit plan omvat twee hoofdonderdelen:
1. **Hernoeming**: "Kennisbank" wordt "Bronnen" in alle bestanden
2. **Content optimalisatie**: Alle 10 blog artikelen worden herschreven met professionele, waardevolle content

---

## Deel 1: Hernoeming "Kennisbank" → "Bronnen"

### Bestanden die gewijzigd worden:

| Bestand | Wijzigingen |
|---------|-------------|
| `src/i18n/locales/nl.json` | `knowledgeBase` → "Bronnen", blog meta/hero teksten |
| `src/i18n/locales/en.json` | `knowledgeBase` → "Resources" |
| `src/i18n/locales/fr.json` | `knowledgeBase` → "Ressources" |
| `src/components/onboarding/Footer.tsx` | Footer sectie titel update |

---

## Deel 2: Content Optimalisatie Artikelen

### Huidige Problemen
De huidige artikelen hebben:
- Repetitieve "promotionele" taal (te veel "APEX Tracker is geweldig")
- Oppervlakkige informatie zonder echte diepgang
- Te korte secties zonder concrete voorbeelden
- Gebrek aan autoriteit en echte expertise

### Verbeterstrategie
Elk artikel wordt herschreven met:
- **Expertise-first**: Eerst waarde leveren, dan (subtiel) product noemen
- **Concrete voorbeelden**: Echte scenario's, cijfers, praktijkcases
- **Diepere informatie**: Technische details waar relevant
- **Betere structuur**: Langere, meer informatieve secties
- **Interne links**: Strategisch geplaatst, niet pusherig

---

## Artikel 1: Chiron Wetgeving (ChironWetgevingArticle.tsx)

### Huidige staat
- ✗ Te generiek over "wat is Chiron"
- ✗ Boetebedragen zonder bron
- ✗ Eindigt met pure promo

### Verbeteringen
- **Nieuwe intro**: Specifieke context over IBP-decreet 2023
- **Uitgebreidere sectie "Wettelijk Kader"**: Verwijzing naar officiële decreettekst, datums, updates
- **Gedetailleerde verplichtingen**: Welke data exact vereist is per rittype
- **Realistische sancties**: Met nuance over hoe handhaving werkt
- **Historische context**: Wanneer Chiron startte, waarom het werd ingevoerd

---

## Artikel 2: Automatische Ritregistratie (AutomatischeRitregistratieArticle.tsx)

### Huidige staat
- ✗ "4+ uur per week besparing" zonder onderbouwing
- ✗ Oppervlakkige vergelijking
- ✗ Te veel focus op "APEX Tracker specifiek"

### Verbeteringen
- **Concrete workflow vergelijking**: Stap-voor-stap wat een chauffeur doet
- **Echte tijdsanalyse**: Berekening met aannames uitgelegd
- **Technische uitleg**: Hoe GPS-tracking werkt, wat "real-time sync" betekent
- **Objectieve voor- en nadelen**: Ook wanneer automatisch niet de beste keuze is
- **Case study stijl**: "Een typisch taxibedrijf met 5 voertuigen..."

---

## Artikel 3: Boetes Vermijden (BoetesVermijdenArticle.tsx)

### Huidige staat
- ✗ Generieke boetebedragen
- ✗ "Veelvoorkomende overtredingen" zonder echte cases
- ✗ Oppervlakkige "preventiestappen"

### Verbeteringen
- **Bronvermelding boetes**: Verwijzing naar officiële bronnen
- **Echte overtredingsvoorbeelden**: Concrete scenario's
- **Uitgebreide preventiechecklists**: Dagelijks, wekelijks, maandelijks
- **Juridische nuance**: Bezwaarprocedures, termijnen
- **Financiële impact berekening**: Wat kosten boetes over een jaar

---

## Artikel 4: Fleet Management Tips (FleetManagementArticle.tsx)

### Huidige staat
- ✗ Te kort (minst informatieve artikel)
- ✗ Generieke tips zonder diepgang
- ✗ Weinig praktische waarde

### Verbeteringen
- **Uitgebreide sectie "Uitdagingen"**: Specifiek voor Belgische context
- **5 concrete tips** (ipv 3): Elk met implementatiedetails
- **KPI's en metrics**: Welke cijfers een fleet manager moet volgen
- **Documentbeheer**: Vervaldatums, reminders, digitale opslag
- **Personeelsbeheer**: Roostering, communicatie, training

---

## Artikel 5: API Integratie (ApiIntegratieArticle.tsx)

### Huidige staat
- ✓ Technisch artikel (relatief goed)
- ✗ Code voorbeelden kunnen beter
- ✗ Mist troubleshooting sectie

### Verbeteringen
- **Uitgebreidere code voorbeelden**: Meer realistisch
- **Troubleshooting sectie**: Veelvoorkomende problemen + oplossingen
- **Security best practices**: Credential opslag, rotatie
- **Rate limiting details**: Exactere informatie
- **Testomgeving instructies**: Stap-voor-stap

---

## Artikel 6: Compliance Vlaanderen (ComplianceVlaanderenArticle.tsx)

### Huidige staat
- ✗ Overlap met Wetgeving artikel
- ✗ Checklist te oppervlakkig
- ✗ Geen echte "hoe-te" informatie

### Verbeteringen
- **Focus differentiëren**: Dit artikel = praktische actie-checklist
- **Downloadbare checklist referentie**: Suggestie voor PDF
- **Tijdlijnen**: Wanneer wat aanvragen, hoelang processen duren
- **Kosten overzicht**: Wat kost een vergunning, keuring, etc.
- **Contactinformatie overheid**: Waar naartoe voor specifieke vragen

---

## Artikel 7: Veelgemaakte Fouten (VeelgemaakteFoutenArticle.tsx)

### Huidige staat
- ✗ Slechts 5 fouten uitgewerkt (belooft 10)
- ✗ Oppervlakkige "oplossingen"
- ✗ Te veel "APEX Tracker lost dit op"

### Verbeteringen
- **Alle 10 fouten volledig uitwerken**: Elk met context
- **Herkenbare scenario's**: "Dit komt voor wanneer..."
- **Zelf-diagnose**: Hoe weet u of dit bij u speelt?
- **Stapsgewijze oplossingen**: Onafhankelijk van software
- **Preventie tips per fout**: Proactieve maatregelen

---

## Artikel 8: Best Practices (BestPracticesArticle.tsx)

### Huidige staat
- ✗ Te kort
- ✗ Generieke bullet points
- ✗ Weinig praktische waarde

### Verbeteringen
- **Dagschema template**: Concrete ochtend/middag/avond routine
- **Checklists per rol**: Chauffeur vs Manager gedetailleerd
- **Communicatietips**: Hoe problemen melden, escalatie
- **Seizoensgerelateerde tips**: Drukkere periodes, vakanties
- **Trainingssuggesties**: Hoe nieuwe chauffeurs onboarden

---

## Artikel 9: Controle Voorbereiden (ControleVoorbereidenArticle.tsx)

### Huidige staat
- ✓ Structuur is redelijk
- ✗ "Wat te verwachten" te vaag
- ✗ Mist psychologische voorbereiding

### Verbeteringen
- **Realistische controle-scenario**: Hoe verloopt een inspectie echt?
- **Documentenlijst uitgebreid**: Alles wat klaar moet liggen
- **Rechten en plichten**: Wat moet u doen, wat mag u weigeren?
- **Communicatietips**: Hoe omgaan met de inspecteur
- **Na de controle**: Bezwaartermijnen, vervolgstappen

---

## Artikel 10: Digitalisering (DigitaliseringArticle.tsx)

### Huidige staat
- ✗ Te abstract
- ✗ ROI berekening te simpel
- ✗ Mist concrete implementatiestappen

### Verbeteringen
- **Digitaliseringsroadmap**: Fases met tijdlijnen
- **Gedetailleerde ROI**: Met alle kostenfactoren
- **Weerstand overwinnen**: Hoe om te gaan met chauffeurs die tegen zijn
- **Tooling opties**: Objectief overzicht (niet alleen APEX)
- **Risico's en valkuilen**: Wat kan misgaan bij digitalisering

---

## Technische Wijzigingen

### Bestanden die gewijzigd worden:

| Bestand | Geschatte wijzigingen |
|---------|----------------------|
| `src/pages/blog/articles/ChironWetgevingArticle.tsx` | ~150 regels herschreven |
| `src/pages/blog/articles/AutomatischeRitregistratieArticle.tsx` | ~140 regels herschreven |
| `src/pages/blog/articles/BoetesVermijdenArticle.tsx` | ~160 regels herschreven |
| `src/pages/blog/articles/FleetManagementArticle.tsx` | ~120 regels herschreven |
| `src/pages/blog/articles/ApiIntegratieArticle.tsx` | ~80 regels toegevoegd |
| `src/pages/blog/articles/ComplianceVlaanderenArticle.tsx` | ~100 regels herschreven |
| `src/pages/blog/articles/VeelgemaakteFoutenArticle.tsx` | ~150 regels herschreven |
| `src/pages/blog/articles/BestPracticesArticle.tsx` | ~100 regels herschreven |
| `src/pages/blog/articles/ControleVoorbereidenArticle.tsx` | ~80 regels verbeterd |
| `src/pages/blog/articles/DigitaliseringArticle.tsx` | ~120 regels herschreven |
| `src/i18n/locales/nl.json` | Hernoeming + article metadata |
| `src/i18n/locales/en.json` | Hernoeming |
| `src/i18n/locales/fr.json` | Hernoeming |
| `src/components/onboarding/Footer.tsx` | Sectie titel |

---

## Implementatie Aanpak

1. **Stap 1**: Hernoeming "Kennisbank" → "Bronnen" in alle locales en componenten
2. **Stap 2**: Artikelen 1-5 optimaliseren
3. **Stap 3**: Artikelen 6-10 optimaliseren
4. **Stap 4**: Meta-descriptions en article titles updaten in nl.json

---

## Content Richtlijnen

Bij het herschrijven van elk artikel:

- **Toon**: Professioneel, behulpzaam, niet-pusherig
- **Lengte**: Minimaal 800 woorden per artikel
- **Structuur**: H2 voor hoofdsecties, H3 voor subsecties
- **Interne links**: 2-3 per artikel, contextually relevant
- **CTA's**: Subtiel, aan het einde van artikel
- **Expertise signalen**: Specifieke cijfers, bronverwijzingen, nuance

