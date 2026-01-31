import { Link } from "react-router-dom";
import ArticleLayout from "@/components/blog/ArticleLayout";
import ArticleCTA from "@/components/blog/ArticleCTA";
import TableOfContents from "@/components/blog/TableOfContents";

const ChironWetgevingArticle = () => {
  const tocItems = [
    { id: "wat-is-chiron", titleKey: "blog.articles.chironWetgeving.toc.whatIs" },
    { id: "wettelijk-kader", titleKey: "blog.articles.chironWetgeving.toc.legalFramework" },
    { id: "verplichtingen", titleKey: "blog.articles.chironWetgeving.toc.obligations" },
    { id: "sancties", titleKey: "blog.articles.chironWetgeving.toc.sanctions" },
    { id: "oplossing", titleKey: "blog.articles.chironWetgeving.toc.solution" },
  ];

  return (
    <ArticleLayout
      slug="chiron-wetgeving-belgie-2024"
      titleKey="blog.articles.chironWetgeving.title"
      descriptionKey="blog.articles.chironWetgeving.description"
      category="Wetgeving"
      categoryColor="default"
      readingTime={8}
      publishDate="2024-01-15"
      modifiedDate="2024-12-01"
      keywords={[
        "chiron wetgeving belgie",
        "chiron ritregistratie verplicht",
        "taxi wetgeving vlaanderen",
        "chiron taxi software",
        "ibp decreet vlaanderen"
      ]}
    >
      <TableOfContents items={tocItems} />

      <section id="wat-is-chiron">
        <h2>Wat is Chiron en Waarom Bestaat Het?</h2>
        
        <p>
          Chiron is het centrale digitale registratieplatform van de Vlaamse overheid voor alle vormen van 
          individueel bezoldigd personenvervoer (IBP). Het platform werd gelanceerd als onderdeel van de 
          modernisering van de Vlaamse taxiwetgeving en vervangt het oude papieren rittenboek dat tot 2020 
          wettelijk verplicht was.
        </p>
        
        <p>
          De ontwikkeling van Chiron kadert in een bredere beleidsvisie: de Vlaamse overheid wil de taxisector 
          transparanter, veiliger en eerlijker maken. Door elke rit digitaal te registreren, kan de overheid:
        </p>
        
        <ul>
          <li><strong>Zwartwerk bestrijden</strong>: niet-vergunde chauffeurs en voertuigen worden snel gedetecteerd</li>
          <li><strong>Passagiersveiligheid waarborgen</strong>: alleen gekeurde voertuigen met geldige documenten mogen rijden</li>
          <li><strong>Eerlijke concurrentie bevorderen</strong>: bedrijven die de regels volgen worden niet benadeeld door cowboys</li>
          <li><strong>Beleidsdata verzamelen</strong>: inzicht in vervoersstromen voor betere regelgeving</li>
        </ul>

        <h3>Welke Gegevens Worden Geregistreerd?</h3>
        
        <p>
          Voor elke rit die onder de Chiron-verplichting valt, moeten de volgende gegevens worden doorgestuurd 
          naar het overheidsplatform:
        </p>
        
        <ul>
          <li><strong>Starttijdstip</strong>: exact moment waarop de rit begint (ISO 8601 formaat)</li>
          <li><strong>Startlocatie</strong>: GPS-coördinaten van de ophaallocatie (latitude/longitude)</li>
          <li><strong>Eindtijdstip</strong>: exact moment waarop de rit eindigt</li>
          <li><strong>Eindlocatie</strong>: GPS-coördinaten van de afzetlocatie</li>
          <li><strong>Voertuigidentificatie</strong>: nummerplaat van het gebruikte voertuig</li>
          <li><strong>Chauffeuridentificatie</strong>: uniek bestuurderspasnummer</li>
          <li><strong>Ritprijs</strong>: het gefactureerde bedrag (bij bepaalde vervoertypes)</li>
          <li><strong>Uniek ritnummer</strong>: een door uw systeem gegenereerde referentie</li>
        </ul>
      </section>

      <ArticleCTA variant="minimal" />

      <section id="wettelijk-kader">
        <h2>Het Wettelijk Kader: Decreet van 29 maart 2019</h2>
        
        <p>
          De wettelijke basis voor Chiron is het <strong>Decreet betreffende het individueel bezoldigd 
          personenvervoer</strong>, goedgekeurd door het Vlaams Parlement op 29 maart 2019. Dit decreet 
          verving de verouderde taxiwetgeving uit 2003 en introduceerde een volledig nieuw kader voor 
          de sector.
        </p>
        
        <p>
          Artikel 27 van het decreet stelt expliciet:
        </p>
        
        <blockquote>
          "De exploitant registreert voor elke rit minstens de volgende gegevens elektronisch en stuurt 
          die door naar het door de Vlaamse Regering aangewezen platform: de datum, het begin- en einduur, 
          de begin- en eindlocatie, de nummerplaat van het voertuig en het identificatienummer van de 
          bestuurder."
        </blockquote>

        <h3>Belangrijke Datums en Overgangstermijnen</h3>
        
        <ul>
          <li><strong>29 maart 2019</strong>: Decreet goedgekeurd door Vlaams Parlement</li>
          <li><strong>1 januari 2020</strong>: Inwerkingtreding nieuwe regelgeving</li>
          <li><strong>1 juli 2020</strong>: Einde overgangstermijn, volledige handhaving gestart</li>
          <li><strong>2023</strong>: Aanscherping handhavingsbeleid, meer controles</li>
          <li><strong>2024</strong>: Uitbreiding naar nieuwe vervoerscategorieën</li>
        </ul>

        <h3>Wie Valt Onder de Chiron-Verplichting?</h3>
        
        <p>
          De registratieplicht geldt voor <strong>alle vergunde exploitanten</strong> van individueel 
          bezoldigd personenvervoer in Vlaanderen:
        </p>
        
        <ul>
          <li><strong>Taxidiensten</strong>: straattaxi's, standplaatstaxi's, luchthaven-taxi's</li>
          <li><strong>Openbaarvervoertaxi</strong> (OV-taxi): vervoer in opdracht van De Lijn</li>
          <li><strong>Ceremonieel vervoer</strong>: trouwauto's, begrafenisvervoer (met vergunning)</li>
          <li><strong>Platformdiensten</strong>: Uber, Bolt en andere app-gebaseerde diensten (indien vergund)</li>
          <li><strong>Collectief vervoer op maat</strong>: bepaalde categorieën</li>
        </ul>
        
        <p>
          <strong>Let op:</strong> Ook als u slechts één voertuig exploiteert, bent u volledig onderworpen 
          aan de Chiron-registratieplicht. Er zijn geen uitzonderingen op basis van bedrijfsgrootte.
        </p>
      </section>

      <section id="verplichtingen">
        <h2>Concrete Verplichtingen voor Exploitanten</h2>
        
        <p>
          Als vergunninghouder heeft u meerdere wettelijke verplichtingen met betrekking tot ritregistratie. 
          Het niet naleven van één van deze verplichtingen kan leiden tot sancties.
        </p>

        <h3>1. Real-time Registratie Vereist</h3>
        
        <p>
          De wetgeving is duidelijk: ritten moeten <strong>op het moment van uitvoering</strong> worden 
          geregistreerd, niet achteraf. Dit betekent:
        </p>
        
        <ul>
          <li>Bij <strong>aanvang van de rit</strong>: starttijd en -locatie worden vastgelegd</li>
          <li>Bij <strong>beëindiging van de rit</strong>: eindtijd, -locatie en prijs worden toegevoegd</li>
          <li><strong>Synchronisatie</strong>: gegevens worden zo snel mogelijk naar Chiron verstuurd</li>
        </ul>
        
        <p>
          Achteraf handmatig invoeren van ritten (bijvoorbeeld aan het einde van de dag of week) is 
          technisch gezien een overtreding van de real-time vereiste.
        </p>

        <h3>2. Nauwkeurigheid van Gegevens</h3>
        
        <p>
          Alle geregistreerde gegevens moeten <strong>correct en verifieerbaar</strong> zijn. De inspectie 
          kan uw registraties vergelijken met andere databronnen (camera's, klachten, eigen waarnemingen). 
          Discrepanties worden onderzocht.
        </p>
        
        <ul>
          <li><strong>Tijdstippen</strong>: afwijkingen van meer dan enkele minuten zijn verdacht</li>
          <li><strong>Locaties</strong>: GPS-coördinaten moeten overeenkomen met werkelijke adressen</li>
          <li><strong>Voertuig/chauffeur</strong>: moeten overeenkomen met de werkelijke bezetting</li>
        </ul>

        <h3>3. Werkende API-Koppeling</h3>
        
        <p>
          Uw registratiesoftware moet correct gekoppeld zijn aan de Chiron API. Dit vereist:
        </p>
        
        <ul>
          <li><strong>Geldige API-credentials</strong>: client_id en client_secret van de Vlaamse overheid</li>
          <li><strong>Correcte configuratie</strong>: juiste endpoints, authenticatie, dataformaten</li>
          <li><strong>Regelmatige verificatie</strong>: test periodiek of de koppeling nog werkt</li>
        </ul>
        
        <p>
          Meer technische details vindt u in onze <Link to="/blog/chiron-api-integratie-gids">API integratiegids</Link>.
        </p>

        <h3>4. Beschikbaarheid voor Inspectie</h3>
        
        <p>
          Bij een controle moet u kunnen aantonen dat uw registratiesysteem correct functioneert. 
          Inspecteurs hebben toegang tot het Chiron-portaal en kunnen uw ritgegevens vergelijken 
          met hun eigen waarnemingen.
        </p>
      </section>

      <section id="sancties">
        <h2>Sancties bij Niet-Naleving</h2>
        
        <p>
          De Vlaamse overheid neemt handhaving serieus. De sancties zijn zo opgesteld dat niet-naleving 
          financieel onaantrekkelijk is.
        </p>

        <h3>Administratieve Geldboetes</h3>
        
        <p>
          De boetebedragen worden vastgesteld in het Besluit van de Vlaamse Regering en kunnen worden 
          aangepast. Huidige richtbedragen:
        </p>
        
        <ul>
          <li><strong>€250 - €500 per niet-geregistreerde rit</strong>: afhankelijk van de omstandigheden</li>
          <li><strong>€100 - €250 per onvolledige registratie</strong>: ontbrekende velden</li>
          <li><strong>Cumulatieve boetes</strong>: elke ontbrekende rit telt als aparte overtreding</li>
          <li><strong>Verhoogde tarieven bij recidive</strong>: herhaalde overtredingen worden zwaarder bestraft</li>
        </ul>
        
        <p>
          <strong>Rekenvoorbeeld:</strong> Een controle waarbij 15 ritten van de afgelopen maand niet correct 
          zijn geregistreerd, kan resulteren in boetes van €3.750 tot €7.500. Eén slechte maand kan dus 
          meer kosten dan een heel jaar software-abonnement.
        </p>

        <h3>Schorsing of Intrekking Vergunning</h3>
        
        <p>
          Bij structurele of ernstige overtredingen kan de vergunningverlenende overheid besluiten tot:
        </p>
        
        <ul>
          <li><strong>Tijdelijke schorsing</strong>: u mag tijdelijk geen ritten uitvoeren</li>
          <li><strong>Gedeeltelijke intrekking</strong>: bepaalde voertuigen of chauffeurs worden uitgesloten</li>
          <li><strong>Volledige intrekking</strong>: in extreme gevallen verliest u uw exploitatierecht</li>
        </ul>

        <h3>Bijkomende Gevolgen</h3>
        
        <ul>
          <li><strong>Verhoogd toezicht</strong>: meer frequente controles na een eerste overtreding</li>
          <li><strong>Reputatieschade</strong>: controleresultaten kunnen openbaar worden</li>
          <li><strong>Juridische kosten</strong>: bezwaarprocedures kosten tijd en geld</li>
        </ul>
        
        <p>
          Gedetailleerde informatie over boetes en hoe u ze kunt vermijden vindt u in ons artikel 
          <Link to="/blog/chiron-boetes-vermijden">Chiron boetes vermijden</Link>.
        </p>
      </section>

      <ArticleCTA variant="default" />

      <section id="oplossing">
        <h2>Praktische Oplossing: Automatische Registratie</h2>
        
        <p>
          De wetgeving stelt hoge eisen, maar de technologie maakt compliance eenvoudig. 
          Automatische ritregistratiesoftware neemt het handwerk volledig over.
        </p>

        <h3>Hoe Werkt Automatische Registratie?</h3>
        
        <ol>
          <li>
            <strong>Chauffeur start de rit</strong>: één tik op de START-knop in de app
          </li>
          <li>
            <strong>GPS legt locatie vast</strong>: automatisch, op de achtergrond
          </li>
          <li>
            <strong>Gegevens worden gesynchroniseerd</strong>: real-time naar de Chiron API
          </li>
          <li>
            <strong>Chauffeur beëindigt de rit</strong>: één tik op STOP
          </li>
          <li>
            <strong>Complete registratie</strong>: alle verplichte velden zijn ingevuld
          </li>
        </ol>

        <h3>Waarom Automatisering de Beste Keuze Is</h3>
        
        <ul>
          <li>
            <strong>Eliminatie van menselijke fouten</strong>: geen vergeten ritten, geen typfouten, 
            geen verkeerde tijden
          </li>
          <li>
            <strong>Real-time compliance</strong>: gegevens worden direct verstuurd, niet achteraf
          </li>
          <li>
            <strong>Offline-functionaliteit</strong>: werkt ook in tunnels of bij netwerkproblemen, 
            synchroniseert automatisch later
          </li>
          <li>
            <strong>Audit-trail</strong>: complete logging voor bij controles
          </li>
          <li>
            <strong>Tijdsbesparing</strong>: uw chauffeurs en uzelf zijn bevrijd van administratie
          </li>
        </ul>

        <h3>Kiezen van de Juiste Software</h3>
        
        <p>
          Bij het selecteren van registratiesoftware, let op:
        </p>
        
        <ul>
          <li>Volledige Chiron API-integratie (niet alleen "Chiron-ready")</li>
          <li>Betrouwbare offline-modus</li>
          <li>Eenvoudige chauffeur-interface</li>
          <li>Manager dashboard voor monitoring</li>
          <li>Belgische support in uw taal</li>
        </ul>
      </section>

      <section>
        <h2>Conclusie</h2>
        
        <p>
          De Chiron-wetgeving is een realiteit waar elk Vlaams taxibedrijf mee te maken heeft. 
          De verplichting is niet nieuw, en de handhaving wordt alleen maar strenger. De risico's 
          van niet-naleving — financiële boetes, schorsing van uw vergunning, reputatieschade — 
          zijn te groot om te negeren.
        </p>
        
        <p>
          Het goede nieuws: met de juiste software is compliance eenvoudig en automatisch. 
          Investeer in betrouwbare ritregistratie, train uw chauffeurs (5 minuten volstaat bij 
          een goede app), en u hoeft zich nooit meer zorgen te maken over controles.
        </p>
        
        <p>
          Vragen over de wetgeving of uw specifieke situatie? 
          <Link to="/contact">Neem contact op</Link> met ons team voor persoonlijk advies.
        </p>
      </section>
    </ArticleLayout>
  );
};

export default ChironWetgevingArticle;