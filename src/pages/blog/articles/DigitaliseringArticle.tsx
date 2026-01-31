import { Link } from "react-router-dom";
import ArticleLayout from "@/components/blog/ArticleLayout";
import ArticleCTA from "@/components/blog/ArticleCTA";
import TableOfContents from "@/components/blog/TableOfContents";

const DigitaliseringArticle = () => {
  const tocItems = [
    { id: "waarom", titleKey: "blog.articles.digitalisering.toc.why" },
    { id: "stappen", titleKey: "blog.articles.digitalisering.toc.steps" },
    { id: "voordelen", titleKey: "blog.articles.digitalisering.toc.benefits" },
    { id: "beginnen", titleKey: "blog.articles.digitalisering.toc.getStarted" },
  ];

  return (
    <ArticleLayout
      slug="digitalisering-taxibedrijf"
      titleKey="blog.articles.digitalisering.title"
      descriptionKey="blog.articles.digitalisering.description"
      category="Strategie"
      categoryColor="secondary"
      readingTime={6}
      publishDate="2024-03-01"
      modifiedDate="2024-11-01"
      keywords={[
        "digitalisering taxibedrijf",
        "taxi software moderniseren",
        "papierloze taxi administratie",
        "taxi bedrijf digitaal",
        "modernisering taxisector"
      ]}
    >
      <TableOfContents items={tocItems} />

      <p>
        De taxisector digitaliseert — niet als trend, maar als noodzaak. De Chiron-registratieplicht 
        heeft digitalisering voor veel bedrijven verplicht gemaakt. Maar digitalisering biedt veel 
        meer dan alleen compliance: het is de sleutel tot efficiëntie, kostenbesparing en 
        concurrentievoordeel.
      </p>

      <section id="waarom">
        <h2>Waarom Digitaliseren?</h2>
        
        <p>
          De vraag is niet meer "moeten we digitaliseren?" maar "hoe snel kunnen we digitaliseren?" 
          Hier zijn de belangrijkste redenen.
        </p>

        <h3>1. Wettelijke Verplichting (Chiron)</h3>
        
        <p>
          De Vlaamse overheid vereist digitale ritregistratie. Papieren rittenboeken zijn 
          niet meer toegestaan. Dit alleen al maakt enige vorm van digitalisering onvermijdelijk.
        </p>

        <h3>2. Operationele Efficiëntie</h3>
        
        <ul>
          <li>Minder handmatig werk = meer tijd voor kernactiviteiten</li>
          <li>Automatische processen = minder fouten</li>
          <li>Centrale informatie = snellere besluitvorming</li>
          <li>Real-time data = betere planning</li>
        </ul>

        <h3>3. Kostenbesparing</h3>
        
        <ul>
          <li>Minder administratieve uren</li>
          <li>Geen boetes door compliance-fouten</li>
          <li>Betere resource-planning</li>
          <li>Minder papier en fysieke opslag</li>
        </ul>

        <h3>4. Concurrentievoordeel</h3>
        
        <ul>
          <li>Snellere service door gestroomlijnde processen</li>
          <li>Professionelere uitstraling</li>
          <li>Betere data voor strategische beslissingen</li>
          <li>Aantrekkelijker voor jongere chauffeurs die digitaal gewend zijn</li>
        </ul>

        <h3>De Risico's van Niet-Digitaliseren</h3>
        
        <ul>
          <li><strong>Compliance-risico</strong>: Boetes tot €500 per rit bij Chiron-overtredingen</li>
          <li><strong>Kostenstijging</strong>: Handmatige processen worden steeds duurder t.o.v. digitale alternatieven</li>
          <li><strong>Personeelsproblemen</strong>: Jonge chauffeurs verwachten moderne tools</li>
          <li><strong>Concurrentiepositie</strong>: Gedigitaliseerde concurrenten zijn efficiënter</li>
        </ul>
      </section>

      <ArticleCTA variant="minimal" />

      <section id="stappen">
        <h2>Digitaliseringsroadmap: Stap voor Stap</h2>
        
        <p>
          Digitalisering hoeft niet in één keer. Begin met de hoogste prioriteiten en breid uit.
        </p>

        <h3>Fase 1: Ritregistratie (Prioriteit 1 - Week 1-2)</h3>
        
        <p>
          <strong>Wat:</strong> Automatische Chiron-registratie implementeren
        </p>
        
        <p>
          <strong>Waarom eerst:</strong> Wettelijk verplicht, hoogste boeterisico
        </p>
        
        <p>
          <strong>Acties:</strong>
        </p>
        
        <ul>
          <li>Kies registratiesoftware</li>
          <li>Vraag Chiron API-credentials aan</li>
          <li>Configureer de koppeling</li>
          <li>Train chauffeurs (5-10 minuten per persoon)</li>
          <li>Test met een pilotgroep</li>
          <li>Rol uit naar alle voertuigen</li>
        </ul>

        <h3>Fase 2: Centraal Dashboard (Prioriteit 2 - Week 3-4)</h3>
        
        <p>
          <strong>Wat:</strong> Alle vlootinformatie in één systeem
        </p>
        
        <p>
          <strong>Waarom nu:</strong> Overzicht nodig voor effectief management
        </p>
        
        <p>
          <strong>Acties:</strong>
        </p>
        
        <ul>
          <li>Voeg alle voertuigen toe met gegevens</li>
          <li>Voeg alle chauffeurs toe met bestuurderspassen</li>
          <li>Koppel chauffeurs aan voertuigen</li>
          <li>Importeer of registreer documentverloopdata</li>
        </ul>

        <h3>Fase 3: Documentbeheer (Prioriteit 3 - Week 5-6)</h3>
        
        <p>
          <strong>Wat:</strong> Digitaliseer alle papieren administratie
        </p>
        
        <p>
          <strong>Acties:</strong>
        </p>
        
        <ul>
          <li>Scan alle bestaande documenten</li>
          <li>Upload naar centraal systeem</li>
          <li>Registreer verloopdata</li>
          <li>Stel automatische herinneringen in</li>
        </ul>

        <h3>Fase 4: Rapportage en Analyse (Prioriteit 4 - Week 7-8)</h3>
        
        <p>
          <strong>Wat:</strong> Automatische rapporten en inzichten
        </p>
        
        <p>
          <strong>Acties:</strong>
        </p>
        
        <ul>
          <li>Configureer wekelijkse/maandelijkse rapportages</li>
          <li>Definieer KPI's die u wilt volgen</li>
          <li>Stel alerts in voor afwijkingen</li>
        </ul>
      </section>

      <section id="voordelen">
        <h2>Concrete Voordelen: Cijfers en ROI</h2>
        
        <p>
          Wat levert digitalisering concreet op? Hier zijn realistische berekeningen 
          voor een typisch taxibedrijf met 5 voertuigen.
        </p>

        <h3>Tijdsbesparing</h3>
        
        <table className="w-full border-collapse my-6">
          <thead>
            <tr className="border-b">
              <th className="text-left py-2">Taak</th>
              <th className="text-left py-2">Handmatig</th>
              <th className="text-left py-2">Digitaal</th>
              <th className="text-left py-2">Besparing</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="py-2">Ritregistratie</td>
              <td className="py-2">15 uur/week</td>
              <td className="py-2">0,5 uur/week</td>
              <td className="py-2">14,5 uur/week</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Document check</td>
              <td className="py-2">2 uur/week</td>
              <td className="py-2">0,25 uur/week</td>
              <td className="py-2">1,75 uur/week</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Rapportage</td>
              <td className="py-2">3 uur/week</td>
              <td className="py-2">0,25 uur/week</td>
              <td className="py-2">2,75 uur/week</td>
            </tr>
            <tr className="border-b font-semibold">
              <td className="py-2">Totaal</td>
              <td className="py-2">20 uur/week</td>
              <td className="py-2">1 uur/week</td>
              <td className="py-2">19 uur/week</td>
            </tr>
          </tbody>
        </table>

        <h3>Financiële Impact (per maand)</h3>
        
        <ul>
          <li>
            <strong>Administratietijd bespaard</strong>: 76 uur × €15 = <strong>€1.140</strong>
          </li>
          <li>
            <strong>Vermeden boetes</strong>: Gemiddeld risico €500/maand → <strong>€500</strong>
          </li>
          <li>
            <strong>Softwarekosten</strong>: 5 voertuigen × €50 = <strong>-€250</strong>
          </li>
          <li className="font-semibold">
            <strong>Netto besparing</strong>: <strong>€1.390/maand</strong>
          </li>
        </ul>

        <h3>Return on Investment</h3>
        
        <p>
          Met een implementatiekost van circa €500 (setup, training) en maandelijkse 
          kosten van €250, is de ROI:
        </p>
        
        <ul>
          <li>Break-even: &lt;1 maand</li>
          <li>ROI na 12 maanden: &gt;500%</li>
        </ul>
      </section>

      <ArticleCTA variant="default" />

      <section id="beginnen">
        <h2>Praktische Tips voor een Succesvolle Overgang</h2>

        <h3>Weerstand Overwinnen</h3>
        
        <p>
          Chauffeurs die jarenlang "op de oude manier" werken, kunnen weerstand hebben. 
          Tips om dit te overwinnen:
        </p>
        
        <ul>
          <li>
            <strong>Leg het waarom uit</strong>: Wettelijke verplichting, geen keuze
          </li>
          <li>
            <strong>Benadruk de voordelen voor hen</strong>: Minder nawerk, geen papierwerk thuis
          </li>
          <li>
            <strong>Kies heel eenvoudige software</strong>: Één knop, geen gedoe
          </li>
          <li>
            <strong>Geef voldoende training</strong>: Neem de tijd, beantwoord vragen
          </li>
          <li>
            <strong>Bied support</strong>: Wees beschikbaar in de eerste weken
          </li>
          <li>
            <strong>Vier successen</strong>: Eerste week zonder problemen? Benoem het.
          </li>
        </ul>

        <h3>Veelvoorkomende Valkuilen Vermijden</h3>
        
        <ul>
          <li>
            <strong>Te veel tegelijk willen</strong>: Begin klein (alleen ritregistratie), 
            breid later uit
          </li>
          <li>
            <strong>Verkeerde software kiezen</strong>: Kies specifiek voor taxisector, 
            niet generieke oplossingen
          </li>
          <li>
            <strong>Onvoldoende testen</strong>: Test altijd met een pilotgroep voordat 
            u uitrolt
          </li>
          <li>
            <strong>Training overslaan</strong>: 10 minuten training bespaart uren 
            aan problemen
          </li>
          <li>
            <strong>Geen plan B</strong>: Wat als een toestel kapot is? Reserve hebben.
          </li>
        </ul>

        <h3>Checklist voor een Goede Start</h3>
        
        <ul>
          <li>✓ Software geselecteerd die past bij uw behoeften</li>
          <li>✓ API-credentials aangevraagd bij Chiron</li>
          <li>✓ Alle voertuigen en chauffeurs in het systeem</li>
          <li>✓ Testrit succesvol uitgevoerd</li>
          <li>✓ Alle chauffeurs getraind</li>
          <li>✓ Reserve-toestel beschikbaar</li>
          <li>✓ Support-contactgegevens bekend</li>
          <li>✓ Dagelijkse controle-routine ingesteld</li>
        </ul>
        
        <p>
          Digitalisering is geen project maar een reis. Begin vandaag, leer onderweg, 
          en bouw stap voor stap naar een efficiënter bedrijf.
        </p>
        
        <p>
          Lees meer over <Link to="/blog/automatische-ritregistratie-voordelen">automatische 
          ritregistratie</Link> of bekijk onze <Link to="/blog/fleet-management-tips">fleet 
          management tips</Link>.
        </p>
      </section>
    </ArticleLayout>
  );
};

export default DigitaliseringArticle;