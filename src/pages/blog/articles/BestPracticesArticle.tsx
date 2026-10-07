import { Link } from "react-router-dom";
import ArticleLayout from "@/components/blog/ArticleLayout";
import ArticleCTA from "@/components/blog/ArticleCTA";
import TableOfContents from "@/components/blog/TableOfContents";

const BestPracticesArticle = () => {
  const tocItems = [
    { id: "voor-chauffeurs", titleKey: "blog.articles.bestPractices.toc.forDrivers" },
    { id: "voor-managers", titleKey: "blog.articles.bestPractices.toc.forManagers" },
    { id: "dagelijkse-routine", titleKey: "blog.articles.bestPractices.toc.dailyRoutine" },
  ];

  return (
    <ArticleLayout
      slug="ritregistratie-best-practices"
      titleKey="blog.articles.bestPractices.title"
      descriptionKey="blog.articles.bestPractices.description"
      category="Tips"
      categoryColor="default"
      readingTime={5}
      publishDate="2024-02-20"
      modifiedDate="2024-10-15"
      keywords={[
        "ritregistratie best practices",
        "taxi chauffeur tips",
        "chiron registratie tips",
        "taxi workflow tips",
        "ritregistratie routine"
      ]}
    >
      <TableOfContents items={tocItems} />

      <p>
        Compliance met Chiron-registratie is niet moeilijk — mits u goede gewoontes ontwikkelt. 
        Dit artikel deelt concrete best practices voor zowel chauffeurs als managers, gebaseerd 
        op wat we zien werken bij succesvolle taxibedrijven.
      </p>

      <section id="voor-chauffeurs">
        <h2>Best Practices voor Chauffeurs</h2>
        
        <p>
          Als chauffeur bent u degene die ritten daadwerkelijk registreert. Uw gewoontes bepalen 
          of het bedrijf compliant is.
        </p>

        <h3>1. Controleer Vóór Vertrek (30 seconden)</h3>
        
        <p>
          Voer deze controle uit aan het begin van elke dienst:
        </p>
        
        <ul>
          <li>Is de app gestart en ben ik ingelogd?</li>
          <li>Toont de app het juiste voertuig?</li>
          <li>Werkt de GPS? (controleer of uw locatie correct wordt weergegeven)</li>
          <li>Is de batterij voldoende opgeladen? (minimaal 50% voor een volle dienst)</li>
          <li>Is er internetverbinding? (niet vereist dankzij offline-modus, maar handig)</li>
        </ul>

        <h3>2. START Altijd VÓÓR de Rit Begint</h3>
        
        <p>
          Dit is de belangrijkste gewoonte:
        </p>
        
        <ul>
          <li>Druk op START <strong>voordat</strong> u begint te rijden</li>
          <li>Niet wanneer u al onderweg bent</li>
          <li>Niet wanneer u bent aangekomen</li>
          <li>De starttijd en -locatie moeten overeenkomen met waar de passagier instapte</li>
        </ul>

        <h3>3. STOP Direct na Aankomst</h3>
        
        <p>
          Bij aankomst:
        </p>
        
        <ul>
          <li>Druk op STOP zodra de passagier is uitgestapt</li>
          <li>Wacht niet tot u klaar bent met andere taken</li>
          <li>Wacht niet tot u een nieuwe rit heeft</li>
          <li>Voer het ritbedrag in indien gevraagd</li>
        </ul>

        <h3>4. Controleer de Bevestiging</h3>
        
        <p>
          Na het beëindigen van een rit:
        </p>
        
        <ul>
          <li>Controleer of u een bevestiging ziet dat de rit is opgeslagen</li>
          <li>Bij twijfel: check in de rittenlijst van de app</li>
          <li>Meld problemen direct aan uw manager</li>
        </ul>

        <h3>5. Wat Te Doen Bij Problemen</h3>
        
        <table className="w-full border-collapse my-6">
          <thead>
            <tr className="border-b">
              <th className="text-left py-2">Probleem</th>
              <th className="text-left py-2">Actie</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="py-2">App reageert niet</td>
              <td className="py-2">Herstart de app. Als dat niet helpt: herstart toestel.</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">GPS werkt niet</td>
              <td className="py-2">Controleer locatie-instellingen. Ga naar buiten (beter signaal).</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Geen internet</td>
              <td className="py-2">Geen probleem: ritten worden lokaal opgeslagen.</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Vergeten te starten</td>
              <td className="py-2">Start alsnog zo snel mogelijk. Meld het aan manager.</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Vergeten te stoppen</td>
              <td className="py-2">Stop alsnog. De eindtijd is dan incorrect — meld het.</td>
            </tr>
          </tbody>
        </table>
      </section>

      <ArticleCTA variant="minimal" />

      <section id="voor-managers">
        <h2>Best Practices voor Managers</h2>
        
        <p>
          Als manager bent u verantwoordelijk voor het grotere plaatje: zorgen dat 
          alle chauffeurs correct registreren en dat er geen problemen onopgemerkt blijven.
        </p>

        <h3>1. Dagelijkse Controle (5 minuten)</h3>
        
        <p>
          Controleer elke werkdag:
        </p>
        
        <ul>
          <li>Zijn er openstaande ritten die niet zijn beëindigd?</li>
          <li>Zijn er synchronisatiefouten?</li>
          <li>Komt het aantal ritten overeen met de verwachting?</li>
          <li>Zijn er alerts of waarschuwingen?</li>
        </ul>
        
        <p>
          <strong>Tip:</strong> Plan dit als vast moment in uw agenda, bijvoorbeeld elke 
          ochtend om 09:00.
        </p>

        <h3>2. Wekelijkse Review (15 minuten)</h3>
        
        <p>
          Elke week:
        </p>
        
        <ul>
          <li>Genereer een overzicht van alle ritten</li>
          <li>Vergelijk met uw planning of verwachting</li>
          <li>Identificeer chauffeurs met afwijkende patronen</li>
          <li>Controleer of alle documenten nog geldig zijn</li>
          <li>Bespreek eventuele issues met het team</li>
        </ul>

        <h3>3. Maandelijkse Audit (30 minuten)</h3>
        
        <p>
          Elke maand:
        </p>
        
        <ul>
          <li>Voer een testrit uit om de API-koppeling te verifiëren</li>
          <li>Controleer de resultaten in het Chiron-portaal</li>
          <li>Bekijk verloopdatums van alle documenten (komende 3 maanden)</li>
          <li>Update chauffeurs- en voertuiggegevens indien nodig</li>
          <li>Evalueer of er training of bijsturing nodig is</li>
        </ul>

        <h3>4. Chauffeurstraining</h3>
        
        <p>
          Bij nieuwe chauffeurs:
        </p>
        
        <ul>
          <li>Geef een korte introductie van de app (5-10 minuten)</li>
          <li>Laat ze een testrit uitvoeren onder begeleiding</li>
          <li>Geef schriftelijke instructies mee (one-pager)</li>
          <li>Check na de eerste werkdag of alles duidelijk is</li>
        </ul>

        <h3>5. Documentbeheer</h3>
        
        <ul>
          <li>Registreer alle verloopdata centraal</li>
          <li>Stel herinneringen in op 3 maanden, 1 maand en 2 weken vóór verloop</li>
          <li>Weet voor elk document: waar aanvragen, kosten, doorlooptijd</li>
          <li>Verlopen documenten = niet-compliante ritten</li>
        </ul>
      </section>

      <section id="dagelijkse-routine">
        <h2>De Ideale Dagelijkse Routine</h2>
        
        <p>
          Hier is een complete routine voor een typische werkdag.
        </p>

        <h3>Ochtend (Chauffeur - vóór eerste rit)</h3>
        
        <ol>
          <li>Start de registratie-app</li>
          <li>Controleer of u bent ingelogd</li>
          <li>Bevestig dat het juiste voertuig is geselecteerd</li>
          <li>Test de GPS-verbinding (locatie correct?)</li>
          <li>Controleer batterijniveau (opladen indien nodig)</li>
        </ol>

        <h3>Tijdens de Dienst (Chauffeur)</h3>
        
        <ol>
          <li>Bij elke rit: druk op START vóór vertrek</li>
          <li>Rij de passagier naar de bestemming</li>
          <li>Bij aankomst: druk op STOP</li>
          <li>Voer ritbedrag in indien van toepassing</li>
          <li>Controleer bevestiging</li>
        </ol>

        <h3>Einde Dienst (Chauffeur)</h3>
        
        <ol>
          <li>Controleer of alle ritten zijn beëindigd (geen openstaande ritten)</li>
          <li>Bekijk de synchronisatiestatus (alles verstuurd?)</li>
          <li>Meld eventuele problemen aan de manager</li>
          <li>Sluit de app af</li>
        </ol>

        <h3>Einde Dag (Manager)</h3>
        
        <ol>
          <li>Open het dashboard</li>
          <li>Controleer op openstaande ritten → neem actie</li>
          <li>Controleer synchronisatiestatus → los fouten op</li>
          <li>Vergelijk ritaantallen met verwachting</li>
          <li>Noteer eventuele aandachtspunten voor morgen</li>
        </ol>
      </section>

      <ArticleCTA variant="banner" />

      <section>
        <h2>Communicatie en Cultuur</h2>
        
        <p>
          Best practices werken alleen als ze worden gevolgd. Tips voor implementatie:
        </p>

        <h3>Maak Het Gemakkelijk</h3>
        
        <ul>
          <li>Kies software die zo eenvoudig mogelijk is</li>
          <li>Minimaliseer het aantal stappen voor chauffeurs</li>
          <li>Zorg dat toestellen altijd opgeladen en werkend zijn</li>
        </ul>

        <h3>Communiceer het Waarom</h3>
        
        <ul>
          <li>Leg uit waarom registratie belangrijk is (wetgeving, boetes)</li>
          <li>Deel aantoonbare verbeteringen in het registratieproces</li>
          <li>Maak compliance een teamdoel, niet een straf</li>
        </ul>

        <h3>Wees Consistent</h3>
        
        <ul>
          <li>Dezelfde regels voor iedereen</li>
          <li>Consequent opvolgen van problemen</li>
          <li>Regelmatig terugkomen op het belang</li>
        </ul>
        
        <p>
          Lees meer over <Link to="/blog/veelgemaakte-chiron-fouten">veelgemaakte fouten</Link> 
          en hoe u zich kunt voorbereiden op <Link to="/blog/chiron-controle-voorbereiden">
          een controle</Link>.
        </p>
      </section>
    </ArticleLayout>
  );
};

export default BestPracticesArticle;