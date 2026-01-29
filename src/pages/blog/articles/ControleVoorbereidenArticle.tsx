import { Link } from "react-router-dom";
import ArticleLayout from "@/components/blog/ArticleLayout";
import ArticleCTA from "@/components/blog/ArticleCTA";
import TableOfContents from "@/components/blog/TableOfContents";

const ControleVoorbereidenArticle = () => {
  const tocItems = [
    { id: "wat-verwachten", titleKey: "blog.articles.controleVoorbereiden.toc.whatToExpect" },
    { id: "voorbereiding", titleKey: "blog.articles.controleVoorbereiden.toc.preparation" },
    { id: "tijdens-controle", titleKey: "blog.articles.controleVoorbereiden.toc.during" },
    { id: "na-controle", titleKey: "blog.articles.controleVoorbereiden.toc.after" },
  ];

  return (
    <ArticleLayout
      slug="chiron-controle-voorbereiden"
      titleKey="blog.articles.controleVoorbereiden.title"
      descriptionKey="blog.articles.controleVoorbereiden.description"
      category="Compliance"
      categoryColor="destructive"
      readingTime={7}
      publishDate="2024-02-25"
      modifiedDate="2024-11-15"
      keywords={[
        "chiron controle voorbereiden",
        "taxi inspectie belgie",
        "chiron controle procedure",
        "taxi controle vlaanderen",
        "inspectie ritregistratie"
      ]}
    >
      <TableOfContents items={tocItems} />

      <p>
        Een controle door de taxi-inspectie hoeft geen stress te veroorzaken – mits u goed voorbereid bent. 
        In dit artikel leggen we uit wat u kunt verwachten en hoe u zich optimaal voorbereidt.
      </p>

      <section id="wat-verwachten">
        <h2>Wat Kunt U Verwachten bij een Controle?</h2>
        
        <p>
          Controles door de Vlaamse taxi-inspectie kunnen zowel aangekondigd als onaangekondigd plaatsvinden. 
          Inspecteurs controleren:
        </p>
        
        <h3>Documenten</h3>
        <ul>
          <li>Exploitatievergunning</li>
          <li>Bestuurderspas chauffeur</li>
          <li>Voertuigdocumenten (keuring, verzekering)</li>
          <li>Arbeidsovereenkomst of zelfstandigenstatuut</li>
        </ul>
        
        <h3>Ritregistratie</h3>
        <ul>
          <li>Chiron API-koppeling en status</li>
          <li>Recent geregistreerde ritten</li>
          <li>Volledigheid van ritgegevens</li>
          <li>Synchronisatiestatus</li>
        </ul>
        
        <h3>Voertuig</h3>
        <ul>
          <li>Taxilicht en herkenningstekens</li>
          <li>Taximeter (indien vereist)</li>
          <li>Algemene staat van het voertuig</li>
        </ul>
      </section>

      <ArticleCTA variant="minimal" />

      <section id="voorbereiding">
        <h2>Hoe Bereidt U Zich Voor?</h2>
        
        <h3>Stap 1: Documenten op Orde</h3>
        <p>
          Zorg dat alle documenten actueel en beschikbaar zijn:
        </p>
        <ul>
          <li>Digitale kopieën in de cloud of op een tablet</li>
          <li>Fysieke kopieën in het voertuig</li>
          <li>Verlopen documenten direct vernieuwen</li>
        </ul>
        
        <h3>Stap 2: Systeem Testen</h3>
        <p>
          Test regelmatig of uw registratiesysteem correct werkt:
        </p>
        <ul>
          <li>Voer maandelijks een testrit uit</li>
          <li>Controleer de Chiron-synchronisatie</li>
          <li>Bekijk het dashboard op fouten</li>
        </ul>
        
        <h3>Stap 3: Chauffeurs Informeren</h3>
        <p>
          Zorg dat alle chauffeurs weten:
        </p>
        <ul>
          <li>Welke documenten ze moeten kunnen tonen</li>
          <li>Hoe ze het registratiesysteem demonstreren</li>
          <li>Wat ze moeten doen bij problemen</li>
        </ul>
        
        <h3>Stap 4: Export Klaar</h3>
        <p>
          Zorg dat u snel een overzicht van recente ritten kunt genereren. 
          APEX Tracker biedt export naar Excel of PDF direct vanuit het dashboard.
        </p>
      </section>

      <section id="tijdens-controle">
        <h2>Tijdens de Controle</h2>
        
        <h3>DO's</h3>
        <ul>
          <li>✓ Blijf kalm en professioneel</li>
          <li>✓ Werk volledig mee met de inspecteur</li>
          <li>✓ Toon alle gevraagde documenten</li>
          <li>✓ Demonstreer uw registratiesysteem indien gevraagd</li>
          <li>✓ Vraag om verduidelijking als iets onduidelijk is</li>
          <li>✓ Noteer de naam van de inspecteur</li>
        </ul>
        
        <h3>DON'Ts</h3>
        <ul>
          <li>✗ Discussieer niet met de inspecteur</li>
          <li>✗ Geef geen valse informatie</li>
          <li>✗ Probeer niet om gegevens te manipuleren</li>
          <li>✗ Word niet agressief of onbeleefd</li>
        </ul>
      </section>

      <ArticleCTA variant="default" />

      <section id="na-controle">
        <h2>Na de Controle</h2>
        
        <h3>Bij Geen Overtredingen</h3>
        <p>
          Gefeliciteerd! Documenteer de controle voor uw administratie en ga door met 
          uw goede praktijken.
        </p>
        
        <h3>Bij Waarschuwingen of Boetes</h3>
        <ol>
          <li>Vraag om een schriftelijk verslag</li>
          <li>Lees de bevindingen zorgvuldig</li>
          <li>Bepaal of bezwaar mogelijk en zinvol is</li>
          <li>Los de geconstateerde problemen direct op</li>
          <li>Documenteer de genomen maatregelen</li>
        </ol>
        
        <h3>Preventieve Maatregelen</h3>
        <p>
          Na elke controle – ongeacht de uitkomst – evalueer uw processen:
        </p>
        <ul>
          <li>Waar waren zwakke punten?</li>
          <li>Wat kan worden verbeterd?</li>
          <li>Welke extra training is nodig?</li>
        </ul>
        
        <p>
          Lees ook onze <Link to="/chiron-boetes-taxi">gids over Chiron boetes</Link> en 
          hoe u ze kunt vermijden.
        </p>
      </section>
    </ArticleLayout>
  );
};

export default ControleVoorbereidenArticle;
