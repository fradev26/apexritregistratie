# Plan: publieke website juridisch en commercieel consistent maken

## Uitgangspunt en afbakening

- Alleen publieke teksten, vertalingen, SEO/meta en structured data worden aangepast. App-functionaliteit, abonnementen en Stripe blijven ongemoeid.
- De inhoud wordt in NL, EN en FR gelijkgetrokken; hieronder staat de Nederlandse brontekst. EN/FR worden inhoudelijk gelijkwaardig vertaald.
- Juridische sanctietekst baseert zich uitsluitend op het Taxidecreet (art. 31 §3, 33 §2–3, 34 §2 4° en §3, 35) en het besluit van 9 juni 2023 (art. 17, 5° en 8°, art. 59).
- De bestaande identiteit “Frades BV • Gent • KBO 1022.876.282” blijft ongewijzigd.

## 1. Proefperiode: overal hetzelfde model

**Vaste lange tekst**

> Start met een 7-daagse gratis proefperiode. U registreert uw betaalmethode bij aanvang; de eerste afschrijving gebeurt pas op dag 8. Opzegbaar op elk moment.

Korte knoppen worden consequent **“Start 7 dagen gratis”**. Korte onderschriften worden **“7 dagen gratis • eerste afschrijving op dag 8 • opzegbaar op elk moment”**.

### Home en gedeelde onderdelen

| Bestand/component + pagina | Huidig | Nieuw |
|---|---|---|
| `src/i18n/locales/{nl,en,fr}.json` → `HeroSection`, home | “Start gratis — betaal pas zodra u live gaat” | “Start 7 dagen gratis” |
| dezelfde locale-bestanden → `BillingPeppolSection`, home | “Bij het kiezen van een abonnement (gratis tot uw Chiron-koppeling live is) …” | “Bij het kiezen van een abonnement verzamelen we uw facturatiegegevens. …” |
| locale FAQ → `FAQSection` en FAQ structured data, home | “Ja! U start met een 7-daagse gratis trial. … zonder kosten.” | vaste lange tekst |
| `OnboardingPage` registratieblok, home | “Start direct met een 7-daagse gratis trial via Stripe. …” | vaste lange tekst |
| `OnboardingPage` meta-description, home | “Gratis onboarding, u betaalt pas zodra uw Chiron-koppeling live gaat.” | “Start met een 7-daagse gratis proefperiode; de eerste afschrijving gebeurt op dag 8.” |
| `PricingSection`, home | knoppen “Start nu” | “Start 7 dagen gratis” |
| `StepsSection`, home stap 6 | “Activeren & Betalen — Maak driver accounts aan en activeer uw abonnement.” | “Activeren & Betalen — Registreer uw betaalmethode en start uw 7-daagse gratis proefperiode.” |
| `FeaturesPreview`, home | “7-daagse gratis trial — opzegbaar op elk moment.” | korte vaste tekst |
| `ArticleCTA` + `BlogIndexPage`, alle bronartikels/blog | “Gratis starten” / “Start gratis proefperiode” en wisselende onderschriften | knop “Start 7 dagen gratis”; onderschrift vaste lange tekst |

### Publieke product- en bronpagina’s

De volgende letterlijke varianten worden gelijkgetrokken:

| Bestand + pagina | Huidig | Nieuw |
|---|---|---|
| `ApiIntegratiePage`, `/api-integratie` | “Gratis proefperiode starten” | “Start 7 dagen gratis” |
| `DashboardFeaturePage`, `/dashboard` | “Probeer gratis”, “Probeer het dashboard gratis”, “Gratis proefperiode starten” | “Start 7 dagen gratis” / meta: “Probeer 7 dagen gratis.” |
| `GpsTrackingPage`, `/gps-tracking` | “Probeer gratis”, “Gratis proefperiode starten” | “Probeer 7 dagen gratis”, “Start 7 dagen gratis” |
| `RittenplanningPage`, `/rittenplanning` | “Probeer gratis”, “Gratis proefperiode starten” | “Probeer 7 dagen gratis”, “Start 7 dagen gratis” |
| `ChironKoppelingPage` + locales, `/chiron-koppeling` | “Probeer 7 dagen gratis”, varianten zonder dag 8; EN/FR bevatten nog “gratis tot live” en dubbele woorden | knop “Start 7 dagen gratis”; onderschrift korte vaste tekst; foutieve EN/FR-knoppen grammaticaal herstellen |
| `ChironReadyTaxiPage`, `/chiron-ready-taxi` | “Start nu gratis”; “7 dagen gratis via Stripe • Opzegbaar …” | “Start 7 dagen gratis”; korte vaste tekst |
| `ChironRitregistratiePage`, `/chiron-ritregistratie` | “Start vandaag gratis”; “7 dagen gratis via Stripe …” | “Start 7 dagen gratis”; korte vaste tekst |
| `ChironTaxiSoftwarePage`, `/chiron-taxi-software` | FAQ “7 dagen gratis toegang …”, “7 Dagen Gratis Testen”, “Registreer gratis” en varianten | FAQ vaste lange tekst; overige knoppen “Start 7 dagen gratis”; onderschriften korte vaste tekst |
| `TaxiSoftwarePage`, `/taxi-software` | FAQ “7 dagen gratis toegang …”, “Registreer gratis” en varianten | FAQ vaste lange tekst; knoppen “Start 7 dagen gratis”; onderschriften korte vaste tekst |
| `RittenregistratiePage`, `/rittenregistratie` | “Inclusief 7 dagen gratis proefperiode”, “Registreer gratis” en onderschrift zonder dag 8 | FAQ vaste lange tekst; knoppen “Start 7 dagen gratis”; onderschrift korte vaste tekst |
| `FleetManagementPage`, `/fleet-management` | “Registreer gratis”; onderschrift met Stripe | “Start 7 dagen gratis”; korte vaste tekst |
| `VoertuigbeheerPage`, `/voertuigbeheer` | “Registreer gratis”; onderschrift met Stripe | “Start 7 dagen gratis”; korte vaste tekst |
| `TaxibedrijvenPage`, `/taxibedrijven` | “Probeer 7 dagen gratis”, “Gratis proefperiode starten” | “Start 7 dagen gratis”; waar toelichting staat: vaste lange tekst |
| `ChironDigitaalVsFysiekPage` + EN/FR locales | EN/FR: “Free until your Chiron connection goes live.” | vertaling van korte vaste tekst |
| `ChironBoetesTaxiPage`, `ChironControlePage`, `ChironApiUitlegPage` | “Start 7 dagen gratis” | blijft ongewijzigd; al correct |

**Werkelijke proeflogica, alleen melden:** beide checkoutfuncties zetten aantoonbaar `trial_period_days: 7`; er is geen betaling-tot-Chiron-live-logica. `useSubscription.ts` bevat wel een verouderde opmerking dat het 7-dagenconcept niet meer bestaat, terwijl checkout en het zichtbare proefbannermechanisme nog 7 dagen gebruiken. Dit plan wijzigt die code niet.

## 2. Boetes en sancties corrigeren

### Canonieke vervangteksten

1. **Registratieplicht:** “De vergunninghouder bezorgt de ritgegevens aan de gegevensbank bij de reservatie, bij de start en bij het einde van de rit.”
2. **Geldboete:** “Een inbreuk op het Taxidecreet of de uitvoeringsbesluiten kan door de politierechtbank worden bestraft met een geldboete van €26 tot €10.000 en/of een gevangenisstraf van 8 dagen tot 3 maanden.”
3. **Onmiddellijke inning:** “Controleurs en politie kunnen, met instemming van de overtreder, ter plaatse een geldsom innen.” Er wordt geen bedrag genoemd.
4. **Vergunning:** “De gemeente kan de vergunning voor een bepaalde tijd schorsen of intrekken als de exploitatievoorwaarden niet worden nageleefd of gevraagde gegevens bij een controle niet worden voorgelegd. Een controleur kan de vergunning inhouden tot de inbreuk ophoudt.”
5. **PV:** “Inbreuken worden vastgesteld in een proces-verbaal.”

Bij elke volwaardige sanctiesectie komen zichtbare bronlinks naar het Taxidecreet en het besluit van 9 juni 2023; in algemene Chiron-uitleg komt ook de link naar de officiële Chiron-pagina.

### Home, FAQ en meertalige wetgevingspagina

| Bestand/component + pagina | Huidig | Nieuw |
|---|---|---|
| locales → `HeroSection`, home | “Zonder correcte registratie: €250-€500 per rit, mogelijke schorsing …” | “Ritgegevens moeten bij reservatie, start en einde aan de gegevensbank worden bezorgd.” |
| locales → `InspectionTimeline`, home, stap 3 | “€250-€500 per overtreding — Administratieve boetes …” | “Geldboete of onmiddellijke inning — Een inbreuk kan leiden tot een geldboete van €26 tot €10.000 via de politierechtbank, of tot een onmiddellijke inning ter plaatse.” |
| dezelfde sectie, stap 4 | “Schorsing vergunning — Bij herhaalde overtredingen: tijdelijke of permanente schorsing” | “Schorsing of intrekking — De gemeente kan uw vergunning schorsen of intrekken als u de exploitatievoorwaarden niet naleeft.” |
| locales → `ProblemSection`, home | “Administratieve boetes tot €500 …”; “Mogelijke schorsing …” | “Geldboete van €26 tot €10.000 en/of gevangenisstraf van 8 dagen tot 3 maanden”; “De gemeente kan de vergunning schorsen of intrekken.” |
| locales → FAQ + `FAQPageSchema`, home | antwoorden met “€250-€500”, “administratieve boetes”, automatische/tijdelijke/permanente schorsing en “elimineert … volledig” | antwoorden opgebouwd uit canonieke teksten 1–5, zonder garantie dat APEX alle risico’s uitsluit |
| `ChironWetgevingPage`, `/chiron-wetgeving` | “€250-€500”, “€500-€2.500”, “progressieve” sancties | één feitelijke sectie met canonieke teksten 2–4 en bronlinks; meta blijft algemeen “sancties bij overtreding” |

### Specifieke publieke pagina’s

| Bestand + pagina | Huidig | Nieuw |
|---|---|---|
| `ChironBoetesTaxiPage`, `/chiron-boetes-taxi` | alle bedragen €100/€250/€500/€2.500, “eerste/herhaalde overtreding”, “administratieve audit”, 30-dagenbezwaar en “0 boetes” | pagina herformuleren rond canonieke teksten 1–5; kaarten worden “Politierechtbank”, “Onmiddellijke inning”, “Schorsing/intrekking”; bronlinks toevoegen; onbevestigde bezwaar- en controleclaims verwijderen |
| `ChironReadyTaxiPage`, `/chiron-ready-taxi` | vier kaarten “€250-€500”, “€2.500+”, “Schorsing”, “Intrekking bij herhaling” | kaarten voor wettelijke plicht, strafsanctie, onmiddellijke inning en vergunningmaatregel volgens canonieke tekst |
| `ChironRitregistratiePage`, `/chiron-ritregistratie` | FAQ “administratieve boete €250-€500”; meta “boetes tot €2.500” | FAQ canonieke teksten 2–4; meta “Lees de wettelijke plicht en mogelijke sancties.” |
| `ChironTaxiSoftwarePage`, `/chiron-taxi-software` | “€250-€500”, “€1.000+”, “Schorsing” | canonieke teksten 2–4; bronlink |
| `RittenregistratiePage`, `/rittenregistratie` | FAQ/kaarten “€250-€500 per rit”, “boetes tot €500”, “geen boetes” | canonieke teksten 1–4; productbelofte wordt “helpt registratiefouten te beperken” |
| `TaxiSoftwarePage`, `/taxi-software` | FAQ/kaarten/tabel “boetes tot €500”, “€250-€500/rit”, “geen boetes” | canonieke teksten 1–4; tabel “Wettelijk risico bij niet-naleving” zonder verzonnen per-ritbedrag |
| `TaxibedrijvenPage`, `/taxibedrijven` | “Vergeet één rit en u riskeert €250-€500”; “Nooit meer boetes” | canonieke registratieplicht; “helpt ontbrekende registraties voorkomen” |
| `ChironControlePage`, `/chiron-controle-wat-te-doen` | vast “30 dagen bezwaar”, “officieel PV per post met boetebedrag”, “geen boetes” | alleen: “Inbreuken worden vastgesteld in een proces-verbaal. Volg de procedure en termijn in de ontvangen kennisgeving”; producttekst “beter voorbereid bij controles” |

### Artikels onder “Bronnen”

| Bestand + artikel | Huidig | Nieuw |
|---|---|---|
| `BoetesVermijdenArticle` | alle bedragen €100–€1.000, rekenvoorbeeld €4.200, cumulatieve per-ritclaim, 40/25/15%-verdeling, €4.000 besparing | sanctie-overzicht met canonieke teksten 1–5; fictieve percentages en rekenvoorbeelden verwijderen; preventie feitelijk houden |
| `TaxiBoetesBelgieArticle` | €100–€5.000 per type, 40/25/15/10/5%, “65%”, cumulatieve rekening | artikel beperken tot de officiële regeling uit de opgegeven bronnen; alle onbevestigde bedragen/statistieken verwijderen; bronlinks toevoegen |
| `RitregistratieVerplichtArticle` | “binnen 24 uur”, €100–€1.000, cumulatief €2.500–€5.000 | “bij reservatie, start en einde”; canonieke teksten 2–4; rekenvoorbeeld verwijderen |
| `ChironWetgevingArticle` | fout artikelnummer, €100–€500, cumulatief €3.750–€7.500, “verhoogd toezicht” | verwijzen naar art. 31 §3; canonieke teksten 1–5; onbevestigde datums/handhavingsclaim controleren en zo nodig verwijderen |
| `DigitaliseringArticle` | “geen boetes”, “boetes tot €500 per rit”, fictief risico €500/maand in ROI | “minder risico op ontbrekende registraties”; boetebedrag en boetebesparing uit ROI verwijderen en totalen herberekenen |
| `BestPracticesArticle` | “Deel succesverhalen (geen boetes bij controle!)” | “Deel aantoonbare verbeteringen in het registratieproces.” |
| `ComplianceVlaanderenArticle` | “automatische software elimineert dit risico volledig” | “automatische software helpt registratiefouten en opvolgingsrisico’s te beperken” |

De bijbehorende `blog.articles.*.description`-teksten in de drie locale-bestanden en daardoor de meta-, Open Graph-, Twitter- en Article JSON-LD-beschrijvingen worden dezelfde ronde aangepast.

## 3. Niet-onderbouwde cijfers en getuigenissen verwijderen

| Bestand/component + pagina | Huidig | Nieuw |
|---|---|---|
| locales → `InspectionTimeline`, home | “Statistiek: Bij handmatige registratie zien wij fouten bij 4 op de 10 controles. Met APEX Tracker: 0 sancties …” | volledig blok verwijderen |
| locales → `SocialProofSection` | “0 sancties bij klanten” | sublabel verwijderen; live aantallen blijven alleen staan als ze uit de database komen |
| `RittenregistratiePage`, `TaxiSoftwarePage`, `ChironTaxiSoftwarePage` | 40% foutkans, 0% fouten, 0 boetes/sancties, “geen boetes” | verwijderen of vervangen door “minder handmatige invoer” / “helpt registratiefouten te beperken” |
| `TestimonialsSection`, `OnboardingPage`, `useTestimonials`, locale-bestanden | “Wat onze klanten zeggen”, “Taxibedrijven in heel Vlaanderen …”, drie citaten Antwerpen/Gent/Brussel en privacyclaim | gehele sectie en locale-fallback verwijderen; geen fictieve terugvalgetuigenissen |
| `TestimonialsSection` en `OnboardingPage` structured data | Review/aggregate-rating JSON-LD afgeleid van testimonials | volledig verwijderen zodat citaten of beoordelingen niet in zoekresultaten terugkomen |

De database bevat drie zichtbare testimonialrecords, maar de globale zichtbaarheid staat momenteel uit. Omdat de opdracht de volledige sectie verwijdert, worden die records niet gepubliceerd; er is voor deze tekstcorrectie geen databasewijziging nodig.

## 4. Juridische entiteit

- `HeroSection`, `Footer` en `CompanyInfoSection`: bestaande vermelding van Frades BV, Gent en KBO 1022.876.282 blijft exact behouden.
- **Twijfelgeval:** `legalContent.ts` toont nu “KBO-nummer: wordt aangevuld door Frades BV”, terwijl het officiële nummer elders al staat. Voorgesteld: dit alleen in de juridische documenten vervangen door “KBO-nummer: 1022.876.282” (en gelijkwaardig EN/FR). Dit wijzigt de beschermde footerregel niet, maar verhelpt wel de huidige juridische inconsistentie.

## Twijfelgevallen die niet stilzwijgend worden aangepast

1. De opdracht noemt “alle artikels onder Bronnen”. Naast sanctieartikels bevatten oudere artikels meer onbewezen marketingcijfers, zoals “4+ uur per week”, “0 minuten administratie”, ROI-percentages en absolute claims als “100% compliant”. Voorgesteld: in dezelfde tekstcorrectieronde ook deze direct aangrenzende, niet onderbouwde claims neutraliseren waar ze op de hierboven genoemde pagina’s voorkomen; overige losstaande bedrijfscijfers buiten proefperiode/sancties/getuigenissen blijven buiten scope.
2. `ChironControlePage` bevat meerdere procedurele claims (recht op kopie, telefooncontrole, verplichte medewerking) die niet door de drie opgegeven bronnen zijn bevestigd. Voorgesteld: alleen de expliciete 30-dagentermijn en automatische toezendingsclaim verwijderen; de overige claims apart juridisch laten verifiëren in plaats van nu nieuwe tekst te verzinnen.
3. “Gratis checklist”, “gratis support-gesprek” en “gratis onboarding” beschrijven afzonderlijke gratis diensten, niet de softwareproef. Die blijven staan zolang ze werkelijk kosteloos zijn.
4. Managerteksten “factuur zodra Chiron live gaat” zijn niet publiek en vallen buiten deze opdracht; ze worden gemeld maar niet aangepast.

## Uitvoering en controle na goedkeuring

1. Locale- en paginacopy aanpassen met één canonieke NL-bron en inhoudelijk gelijke EN/FR-vertalingen.
2. Getuigenissectie en alle bijbehorende Review/aggregate-rating structured data verwijderen.
3. Op elke sanctiepagina bronlinks toevoegen naar Taxidecreet, besluit 9 juni 2023 en waar relevant Chiron.
4. Sitebreed opnieuw zoeken op `gratis`, `betaal pas`, `live gaat`, `trial`, `proef`, `uitproberen`, `€250`, `€500`, `€2.500`, `administratieve boete`, `40%`, `4 op de 10`, `0 boetes`, `0 sancties`, testimonialcitaten en Review-schema.
5. Vertaaltests en bestaande tests uitvoeren; vervolgens home, prijzen, FAQ, onboarding, footer, bronartikels, meta/OG/Twitter en JSON-LD in de browser controleren.