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
        Een controle door de taxi-inspectie kan onaangekondigd plaatsvinden. Voor veel 
        ondernemers is dit een stressmoment. Maar met de juiste voorbereiding hoeft een 
        controle geen probleem te zijn — integendeel, het is uw kans om te tonen dat u 
        uw zaken op orde heeft.
      </p>

      <section id="wat-verwachten">
        <h2>Wat Kunt U Verwachten Bij een Controle?</h2>
        
        <p>
          Controles worden uitgevoerd door inspecteurs van het Departement Mobiliteit en 
          Openbare Werken (MOW) of door politie in samenwerking met MOW. Ze kunnen 
          plaatsvinden:
        </p>
        
        <ul>
          <li><strong>Op straat</strong>: tijdens een rit of op standplaats</li>
          <li><strong>Op specifieke locaties</strong>: luchthaven, station, evenementen</li>
          <li><strong>Administratief</strong>: opvraging van uw Chiron-data zonder fysieke controle</li>
        </ul>

        <h3>Wat Wordt Gecontroleerd?</h3>

        <h4>1. Documenten</h4>
        
        <ul>
          <li>Exploitatievergunning (kopie in voertuig)</li>
          <li>Bestuurderspas van de chauffeur (fysieke pas)</li>
          <li>Rijbewijs</li>
          <li>Voertuigdocumenten: inschrijvingsbewijs, keuringsbewijs, verzekering</li>
          <li>Arbeidsovereenkomst of bewijs zelfstandigenstatuut</li>
        </ul>

        <h4>2. Voertuig</h4>
        
        <ul>
          <li>Taxilicht en herkenningstekens (indien vereist)</li>
          <li>Taximeter (voor straattaxi's)</li>
          <li>Algemene staat van het voertuig</li>
          <li>Nummerplaat overeenkomstig met vergunning</li>
        </ul>

        <h4>3. Ritregistratie (Chiron)</h4>
        
        <ul>
          <li>Werkt de registratiesoftware?</li>
          <li>Zijn recente ritten correct geregistreerd?</li>
          <li>Komt de huidige rit (indien bezig) overeen met de registratie?</li>
          <li>Status van de API-koppeling</li>
        </ul>

        <h3>Hoe Verloopt een Controle op Straat?</h3>
        
        <ol>
          <li><strong>Signaal om te stoppen</strong>: Inspecteur geeft teken, u stopt veilig</li>
          <li><strong>Identificatie</strong>: Inspecteur toont legitimatie</li>
          <li><strong>Documentcontrole</strong>: U toont de gevraagde documenten</li>
          <li><strong>Voertuiginspectie</strong>: Visuele controle van het voertuig</li>
          <li><strong>Chiron-check</strong>: Inspecteur kan uw registraties opvragen</li>
          <li><strong>Afronding</strong>: Bij geen overtredingen: goede reis. Bij overtredingen: PV</li>
        </ol>
      </section>

      <ArticleCTA variant="minimal" />

      <section id="voorbereiding">
        <h2>Hoe Bereidt U Zich Voor?</h2>
        
        <p>
          De beste voorbereiding is structureel in orde zijn — niet pas opruimen wanneer 
          u denkt dat er een controle aankomt.
        </p>

        <h3>Stap 1: Documenten Altijd Aanwezig</h3>
        
        <p>
          <strong>In elk voertuig:</strong>
        </p>
        
        <ul>
          <li>Kopie exploitatievergunning</li>
          <li>Kopie voertuigvergunning</li>
          <li>Keuringsbewijs</li>
          <li>Verzekeringsbewijs</li>
          <li>Inschrijvingsbewijs</li>
        </ul>
        
        <p>
          <strong>Bij de chauffeur:</strong>
        </p>
        
        <ul>
          <li>Bestuurderspas (fysieke kaart)</li>
          <li>Rijbewijs</li>
          <li>Identiteitskaart</li>
        </ul>
        
        <p>
          <strong>Tip:</strong> Bewaar kopieën ook digitaal (in de cloud of op het toestel) 
          als backup.
        </p>

        <h3>Stap 2: Registratiesysteem Testen</h3>
        
        <ul>
          <li>Voer maandelijks een testrit uit</li>
          <li>Controleer of de rit in het Chiron-portaal verschijnt</li>
          <li>Verifieer dat alle velden correct zijn ingevuld</li>
          <li>Test wat er gebeurt bij slechte verbinding (offline-modus)</li>
        </ul>

        <h3>Stap 3: Chauffeurs Informeren</h3>
        
        <p>
          Zorg dat elke chauffeur weet:
        </p>
        
        <ul>
          <li>Welke documenten ze moeten kunnen tonen</li>
          <li>Waar de documenten zich bevinden in het voertuig</li>
          <li>Hoe ze het registratiesysteem kunnen demonstreren</li>
          <li>Hoe ze moeten reageren op vragen van de inspecteur</li>
          <li>Wat te doen bij problemen (manager bellen)</li>
        </ul>

        <h3>Stap 4: Export Functionaliteit Kennen</h3>
        
        <p>
          Weet hoe u snel een overzicht van recente ritten kunt genereren:
        </p>
        
        <ul>
          <li>Export naar PDF of Excel</li>
          <li>Filteren op datum, chauffeur, voertuig</li>
          <li>Tonen van synchronisatiestatus per rit</li>
        </ul>
      </section>

      <section id="tijdens-controle">
        <h2>Tijdens de Controle</h2>

        <h3>DO's: Wat U Wel Moet Doen</h3>
        
        <ul>
          <li>✓ <strong>Blijf kalm en professioneel</strong> — stress werkt averechts</li>
          <li>✓ <strong>Werk volledig mee</strong> — weigeren maakt het erger</li>
          <li>✓ <strong>Toon alle gevraagde documenten</strong> — zonder aarzelen</li>
          <li>✓ <strong>Demonstreer uw registratiesysteem</strong> indien gevraagd</li>
          <li>✓ <strong>Vraag om verduidelijking</strong> als iets onduidelijk is</li>
          <li>✓ <strong>Noteer de naam/nummer van de inspecteur</strong></li>
          <li>✓ <strong>Vraag om schriftelijke bevestiging</strong> van eventuele bevindingen</li>
        </ul>

        <h3>DON'Ts: Wat U Niet Moet Doen</h3>
        
        <ul>
          <li>✗ <strong>Discussiëren of ruzie maken</strong> — lost niets op</li>
          <li>✗ <strong>Valse informatie geven</strong> — is strafbaar</li>
          <li>✗ <strong>Documenten manipuleren</strong> — wordt ontdekt</li>
          <li>✗ <strong>Agressief of onbeleefd worden</strong> — maakt het erger</li>
          <li>✗ <strong>Wegrijden zonder toestemming</strong> — is vluchten</li>
        </ul>

        <h3>Uw Rechten Kennen</h3>
        
        <p>
          U heeft ook rechten tijdens een controle:
        </p>
        
        <ul>
          <li>Recht om de legitimatie van de inspecteur te zien</li>
          <li>Recht op een schriftelijk verslag van bevindingen</li>
          <li>Recht op bezwaar tegen boetes binnen de wettelijke termijn</li>
          <li>Recht om een kopie te ontvangen van eventuele PV's</li>
        </ul>
      </section>

      <ArticleCTA variant="default" />

      <section id="na-controle">
        <h2>Na de Controle</h2>

        <h3>Bij Geen Overtredingen</h3>
        
        <p>
          Gefeliciteerd! Uw systemen werken. Enkele vervolgacties:
        </p>
        
        <ul>
          <li>Documenteer de controle voor uw administratie (datum, plaats, inspecteur)</li>
          <li>Deel de positieve ervaring met uw team (motivatie)</li>
          <li>Ga door met uw goede praktijken</li>
        </ul>

        <h3>Bij Waarschuwingen of Aanmerkingen</h3>
        
        <p>
          Kleinere issues zonder formele boete:
        </p>
        
        <ol>
          <li>Noteer precies wat de aanmerking was</li>
          <li>Los het probleem direct op</li>
          <li>Documenteer welke maatregelen u heeft genomen</li>
          <li>Communiceer naar uw team om herhaling te voorkomen</li>
        </ol>

        <h3>Bij Boetes (Proces-Verbaal)</h3>
        
        <ol>
          <li>
            <strong>Vraag om een schriftelijk PV</strong> — u heeft hier recht op
          </li>
          <li>
            <strong>Lees de bevindingen zorgvuldig</strong> — begrijp de exacte overtreding
          </li>
          <li>
            <strong>Evalueer bezwaarmogelijkheden</strong>:
            <ul>
              <li>Is de overtreding correct vastgesteld?</li>
              <li>Heeft u bewijs dat het anders was?</li>
              <li>Is bezwaar zinvol gegeven de kosten?</li>
            </ul>
          </li>
          <li>
            <strong>Dien bezwaar in binnen de termijn</strong> (doorgaans 30 dagen)
          </li>
          <li>
            <strong>Los de oorzaak direct op</strong> — voorkom herhaling
          </li>
          <li>
            <strong>Documenteer alles</strong> — genomen maatregelen, communicatie, etc.
          </li>
        </ol>

        <h3>Bezwaarprocedure</h3>
        
        <p>
          Als u bezwaar wilt maken tegen een boete:
        </p>
        
        <ol>
          <li>Verzamel bewijsmateriaal (logs, exports, screenshots, getuigenverklaringen)</li>
          <li>Schrijf een duidelijke bezwaarbrief met uw argumenten</li>
          <li>Voeg alle relevante documenten toe</li>
          <li>Verstuur aangetekend binnen de gestelde termijn</li>
          <li>Bewaar een kopie van alles</li>
          <li>Overweeg juridisch advies bij substantiële bedragen</li>
        </ol>

        <h3>Leren en Verbeteren</h3>
        
        <p>
          Elke controle — ongeacht de uitkomst — is een leermoment:
        </p>
        
        <ul>
          <li>Wat ging goed? Behouden.</li>
          <li>Waar waren zwakke punten? Verbeteren.</li>
          <li>Welke vragen werden gesteld? Voorbereiden voor volgende keer.</li>
          <li>Welke extra training is nodig?</li>
        </ul>
        
        <p>
          Lees ook onze gids over <Link to="/blog/chiron-boetes-vermijden">boetes vermijden</Link> 
          en de <Link to="/blog/taxi-compliance-vlaanderen">complete compliance checklist</Link>.
        </p>
      </section>
    </ArticleLayout>
  );
};

export default ControleVoorbereidenArticle;