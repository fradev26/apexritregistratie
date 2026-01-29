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
          Chiron is het officiële registratiesysteem van de Vlaamse overheid voor het individueel bezoldigd personenvervoer (IBP). 
          Het systeem is ontwikkeld om toezicht te houden op de taxisector en zorgt ervoor dat alle ritten correct worden 
          geregistreerd bij de overheid.
        </p>
        
        <p>
          De naam "Chiron" verwijst naar het digitale portaal waar alle gegevens van taxiritten worden verzameld. 
          Voor elke rit die een Vlaams taxibedrijf uitvoert, moeten bepaalde gegevens naar dit systeem worden verstuurd:
        </p>
        
        <ul>
          <li><strong>Starttijd en -locatie</strong> van de rit</li>
          <li><strong>Eindtijd en -locatie</strong> van de rit</li>
          <li><strong>Voertuiggegevens</strong> (nummerplaat)</li>
          <li><strong>Chauffeursinformatie</strong> (bestuurderspas)</li>
          <li><strong>Ritprijs</strong> (indien van toepassing)</li>
        </ul>
        
        <p>
          Het doel is transparantie: de overheid wil kunnen controleren of taxibedrijven zich aan de regels houden, 
          of chauffeurs de juiste vergunningen hebben, en of de sector eerlijk opereert.
        </p>
      </section>

      <ArticleCTA variant="minimal" />

      <section id="wettelijk-kader">
        <h2>Het Wettelijk Kader: Decreet IBP</h2>
        
        <p>
          De wettelijke basis voor Chiron is het <strong>Decreet betreffende het individueel bezoldigd personenvervoer</strong>, 
          ook wel het "IBP-decreet" genoemd. Dit decreet, goedgekeurd door het Vlaams Parlement, stelt dat:
        </p>
        
        <blockquote>
          "Elke exploitant van een vergunde taxidienst is verplicht om ritgegevens elektronisch te registreren 
          en door te sturen naar het door de Vlaamse overheid aangewezen platform."
        </blockquote>
        
        <p>
          Dit betekent concreet dat <strong>geen enkele rit</strong> mag worden uitgevoerd zonder correcte registratie. 
          Of u nu een klein taxibedrijf met één voertuig runt of een grotere vloot beheert: de verplichting geldt voor iedereen.
        </p>
        
        <h3>Wie Valt Onder de Verplichting?</h3>
        
        <p>Alle vormen van individueel bezoldigd personenvervoer in Vlaanderen:</p>
        
        <ul>
          <li>Straattaxi's</li>
          <li>Standplaatstaxi's</li>
          <li>Ceremonieel vervoer (met vergunning)</li>
          <li>Openbaarvervoertaxi's (OV-taxi)</li>
          <li>Vervoer via app-platforms (indien vergund)</li>
        </ul>
        
        <p>
          Meer informatie over de specifieke wetgeving vindt u op onze <Link to="/chiron-wetgeving">Chiron Wetgeving pagina</Link>.
        </p>
      </section>

      <section id="verplichtingen">
        <h2>Concrete Verplichtingen voor Taxibedrijven</h2>
        
        <p>Als exploitant heeft u verschillende verplichtingen:</p>
        
        <h3>1. Real-time Registratie</h3>
        <p>
          Ritten moeten <strong>bij aanvang en bij beëindiging</strong> worden geregistreerd. 
          Dit moet in real-time gebeuren, niet achteraf. Het systeem moet dus tijdens de rit actief zijn.
        </p>
        
        <h3>2. Correcte Gegevens</h3>
        <p>
          Alle geregistreerde gegevens moeten <strong>accuraat en volledig</strong> zijn. 
          Foutieve locatiegegevens of verkeerde tijdstippen worden beschouwd als overtredingen.
        </p>
        
        <h3>3. Koppeling met Chiron API</h3>
        <p>
          Uw registratiesysteem moet correct zijn gekoppeld aan de Chiron API. 
          Dit vereist geldige API-credentials (client_id en client_secret) die u via de Vlaamse overheid kunt aanvragen.
        </p>
        
        <p>
          Lees meer over hoe deze koppeling technisch werkt op onze <Link to="/chiron-koppeling">Chiron Koppeling pagina</Link>.
        </p>
        
        <h3>4. Beschikbaarheid voor Controle</h3>
        <p>
          Bij een controle moet u kunnen aantonen dat uw systeem correct functioneert. 
          Inspecteurs kunnen via het Chiron-portaal uw ritgegevens opvragen.
        </p>
      </section>

      <section id="sancties">
        <h2>Sancties bij Niet-Naleving</h2>
        
        <p>
          De gevolgen van onjuiste of ontbrekende registratie kunnen ernstig zijn:
        </p>
        
        <h3>Administratieve Boetes</h3>
        <ul>
          <li><strong>€250 - €500</strong> per niet-geregistreerde rit</li>
          <li>Bij herhaalde overtredingen kunnen boetes oplopen</li>
          <li>Elk ontbrekend gegeven telt als aparte overtreding</li>
        </ul>
        
        <h3>Schorsing Exploitatievergunning</h3>
        <p>
          Bij structurele niet-naleving kan de Vlaamse overheid uw exploitatievergunning 
          <strong>tijdelijk of permanent schorsen</strong>. Dit betekent dat u geen ritten meer mag uitvoeren.
        </p>
        
        <h3>Reputatieschade</h3>
        <p>
          Controles zijn openbaar en herhaalde overtredingen kunnen uw reputatie als betrouwbaar taxibedrijf schaden.
        </p>
        
        <p>
          Meer details over boetes en hoe u ze kunt vermijden vindt u op onze <Link to="/chiron-boetes-taxi">Chiron Boetes pagina</Link>.
        </p>
      </section>

      <ArticleCTA variant="default" />

      <section id="oplossing">
        <h2>De Oplossing: Automatische Ritregistratie</h2>
        
        <p>
          Handmatige registratie is foutgevoelig en tijdrovend. Daarom kiezen steeds meer taxibedrijven voor 
          <strong>automatische ritregistratie</strong> via software zoals APEX Tracker.
        </p>
        
        <h3>Hoe Werkt Automatische Registratie?</h3>
        
        <ol>
          <li><strong>Chauffeur start de rit</strong> met één druk op de knop in de app</li>
          <li><strong>GPS-locatie wordt automatisch vastgelegd</strong></li>
          <li><strong>Real-time synchronisatie</strong> met de Chiron API</li>
          <li><strong>Bij eindigen rit</strong> worden alle gegevens automatisch verzonden</li>
        </ol>
        
        <h3>Voordelen van Automatisering</h3>
        
        <ul>
          <li><strong>Geen handmatige fouten</strong>: het systeem doet het werk</li>
          <li><strong>Altijd compliant</strong>: elke rit wordt correct geregistreerd</li>
          <li><strong>Offline-modus</strong>: werkt ook zonder internetverbinding</li>
          <li><strong>Tijdsbesparing</strong>: geen administratie meer na werktijd</li>
          <li><strong>Audit-ready</strong>: alle gegevens direct beschikbaar bij controle</li>
        </ul>
        
        <p>
          Ontdek hoe APEX Tracker dit voor uw bedrijf kan regelen op onze <Link to="/chiron-taxi-software">Chiron Taxi Software pagina</Link>.
        </p>
      </section>

      <section>
        <h2>Conclusie</h2>
        
        <p>
          De Chiron-wetgeving is geen optie maar een verplichting voor elk Vlaams taxibedrijf. 
          De risico's van niet-naleving zijn te groot om te negeren: financiële boetes, mogelijke schorsing van uw vergunning, 
          en de stress van elke controle.
        </p>
        
        <p>
          Door te investeren in een betrouwbare automatische registratieoplossing, beschermt u uw bedrijf, 
          bespaart u tijd, en zorgt u ervoor dat u altijd compliant bent met de Vlaamse wetgeving.
        </p>
      </section>
    </ArticleLayout>
  );
};

export default ChironWetgevingArticle;
