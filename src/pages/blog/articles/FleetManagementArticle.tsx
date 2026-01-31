import { Link } from "react-router-dom";
import ArticleLayout from "@/components/blog/ArticleLayout";
import ArticleCTA from "@/components/blog/ArticleCTA";
import TableOfContents from "@/components/blog/TableOfContents";

const FleetManagementArticle = () => {
  const tocItems = [
    { id: "uitdagingen", titleKey: "blog.articles.fleetManagement.toc.challenges" },
    { id: "tip-1", titleKey: "blog.articles.fleetManagement.toc.tip1" },
    { id: "tip-2", titleKey: "blog.articles.fleetManagement.toc.tip2" },
    { id: "tip-3", titleKey: "blog.articles.fleetManagement.toc.tip3" },
    { id: "conclusie", titleKey: "blog.articles.fleetManagement.toc.conclusion" },
  ];

  return (
    <ArticleLayout
      slug="fleet-management-tips"
      titleKey="blog.articles.fleetManagement.title"
      descriptionKey="blog.articles.fleetManagement.description"
      category="Management"
      categoryColor="secondary"
      readingTime={5}
      publishDate="2024-02-01"
      modifiedDate="2024-11-01"
      keywords={[
        "fleet management taxi",
        "vlootbeheer taxibedrijf",
        "taxi management tips",
        "fleet manager belgie",
        "taxibedrijf beheren"
      ]}
    >
      <TableOfContents items={tocItems} />

      <p>
        Een taxivloot beheren is jongleren met tientallen ballen tegelijk: chauffeurs, voertuigen, 
        documenten, ritten, compliance, kosten, klanten. In dit artikel delen we praktische 
        strategieën die we hebben geleerd van succesvolle Belgische fleet managers.
      </p>

      <section id="uitdagingen">
        <h2>De Uitdagingen van Vlootbeheer in België</h2>
        
        <p>
          Belgische taxibedrijven opereren in een complex speelveld met unieke uitdagingen:
        </p>

        <h3>Regelgevingsdruk</h3>
        
        <ul>
          <li>
            <strong>Chiron-registratieplicht</strong>: elke rit moet real-time worden geregistreerd
          </li>
          <li>
            <strong>Documentverplichtingen</strong>: bestuurderspassen, keuringen, verzekeringen — 
            alles moet up-to-date zijn
          </li>
          <li>
            <strong>Vergunningsvoorwaarden</strong>: verschillende eisen per type vervoer
          </li>
          <li>
            <strong>Regelmatige controles</strong>: de taxi-inspectie is actief in heel Vlaanderen
          </li>
        </ul>

        <h3>Operationele Complexiteit</h3>
        
        <ul>
          <li>
            <strong>Wisselende bezetting</strong>: chauffeurs die wisselen van voertuig, 
            deeltijdwerkers, invallers
          </li>
          <li>
            <strong>Onderhoudsbeheer</strong>: planning van keuringen, reparaties, vervanging
          </li>
          <li>
            <strong>Piekmomenten</strong>: luchthaven, stations, evenementen — snel opschalen
          </li>
          <li>
            <strong>Kostenbeheersing</strong>: brandstof, verzekering, afschrijving, personeel
          </li>
        </ul>

        <h3>Menselijke Factor</h3>
        
        <ul>
          <li>
            <strong>Chauffeurstekort</strong>: goed personeel vinden en behouden is een uitdaging
          </li>
          <li>
            <strong>Training</strong>: nieuwe chauffeurs moeten systemen en procedures leren
          </li>
          <li>
            <strong>Communicatie</strong>: informatie delen met een team dat verspreid werkt
          </li>
          <li>
            <strong>Discipline</strong>: zorgen dat procedures worden gevolgd
          </li>
        </ul>
      </section>

      <ArticleCTA variant="minimal" />

      <section id="tip-1">
        <h2>Tip 1: Centraliseer Alles in Eén Dashboard</h2>
        
        <p>
          Het grootste probleem dat we zien bij taxibedrijven: informatie verspreid over 
          meerdere systemen, documenten, Excel-sheets en e-mails. Dit leidt tot:
        </p>
        
        <ul>
          <li>Verloren tijd met zoeken naar informatie</li>
          <li>Vergeten verloopdata van documenten</li>
          <li>Geen totaaloverzicht over de vloot</li>
          <li>Moeilijke overdracht bij personeelswissels</li>
        </ul>

        <h3>De Oplossing: Single Source of Truth</h3>
        
        <p>
          Investeer in een systeem dat alle vlootinformatie centraliseert:
        </p>
        
        <ul>
          <li>
            <strong>Chauffeurs</strong>: contactgegevens, bestuurderspas, verloopdata, 
            toewijzingen, prestaties
          </li>
          <li>
            <strong>Voertuigen</strong>: nummerplaat, keuringsdata, verzekeringsinfo, 
            onderhoudshistorie
          </li>
          <li>
            <strong>Ritten</strong>: real-time overzicht, historie, statistieken per 
            chauffeur/voertuig
          </li>
          <li>
            <strong>Documenten</strong>: uploads met automatische verloopwaarschuwingen
          </li>
          <li>
            <strong>Compliance</strong>: Chiron-status, synchronisatiefouten, openstaande issues
          </li>
        </ul>

        <h3>Praktisch Voorbeeld</h3>
        
        <p>
          Een manager opent het dashboard en ziet direct:
        </p>
        
        <ul>
          <li>2 chauffeurs zijn vandaag actief</li>
          <li>15 ritten afgerond, 1 nog lopend</li>
          <li>1 bestuurderspas verloopt over 2 weken (actie nodig)</li>
          <li>Alle ritten succesvol gesynchroniseerd met Chiron</li>
        </ul>
        
        <p>
          In 30 seconden heeft de manager een volledig beeld — zonder te hoeven zoeken 
          in verschillende systemen.
        </p>
      </section>

      <section id="tip-2">
        <h2>Tip 2: Meet Wat Belangrijk Is (KPI's voor Fleet Managers)</h2>
        
        <p>
          "Wat je niet meet, kun je niet verbeteren." Dit geldt zeker voor vlootbeheer. 
          Maar meten om te meten is zinloos — focus op de metrics die er toe doen.
        </p>

        <h3>Essentiële KPI's voor Taxibedrijven</h3>
        
        <table className="w-full border-collapse my-6">
          <thead>
            <tr className="border-b">
              <th className="text-left py-2">KPI</th>
              <th className="text-left py-2">Wat het meet</th>
              <th className="text-left py-2">Streefwaarde</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="py-2">Ritten per voertuig per dag</td>
              <td className="py-2">Productiviteit</td>
              <td className="py-2">10-20 (afhankelijk van type)</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Gemiddelde ritduur</td>
              <td className="py-2">Efficiëntie</td>
              <td className="py-2">15-30 minuten</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Chiron sync-percentage</td>
              <td className="py-2">Compliance</td>
              <td className="py-2">100%</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Documenten up-to-date</td>
              <td className="py-2">Compliance</td>
              <td className="py-2">100%</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Omzet per voertuig per week</td>
              <td className="py-2">Financieel</td>
              <td className="py-2">Vergelijk met eigen historie</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Openstaande ritten</td>
              <td className="py-2">Operationeel</td>
              <td className="py-2">0 aan einde van de dag</td>
            </tr>
          </tbody>
        </table>

        <h3>Wekelijkse Review</h3>
        
        <p>
          Plan elke week 15 minuten voor een KPI-review:
        </p>
        
        <ol>
          <li>Zijn er afwijkingen van de normaalwaarden?</li>
          <li>Welke chauffeur/voertuig presteert onder de maat?</li>
          <li>Zijn er compliance-issues die aandacht vereisen?</li>
          <li>Welke trends zie ik over de afgelopen weken?</li>
        </ol>
      </section>

      <section id="tip-3">
        <h2>Tip 3: Automatiseer de Saaie Taken</h2>
        
        <p>
          Fleet managers besteden te veel tijd aan repetitief werk dat prima geautomatiseerd 
          kan worden. Focus uw energie op taken die menselijke aandacht vereisen.
        </p>

        <h3>Wat U Kunt Automatiseren</h3>
        
        <ul>
          <li>
            <strong>Ritregistratie</strong>: volledig automatisch via chauffeur-app + API
          </li>
          <li>
            <strong>Documentherinneringen</strong>: automatische e-mails 30/14/7 dagen voor verloop
          </li>
          <li>
            <strong>Rapportages</strong>: dagelijkse/wekelijkse samenvattingen automatisch 
            in uw inbox
          </li>
          <li>
            <strong>Synchronisatie-alerts</strong>: direct melding bij problemen
          </li>
          <li>
            <strong>Chauffeur-onboarding</strong>: gestandaardiseerd proces met checklists
          </li>
        </ul>

        <h3>Wat Menselijke Aandacht Vereist</h3>
        
        <ul>
          <li>
            <strong>Personeelsbeslissingen</strong>: aannemen, trainen, feedback geven
          </li>
          <li>
            <strong>Strategische keuzes</strong>: uitbreiden, specialiseren, investeren
          </li>
          <li>
            <strong>Klantrelaties</strong>: grote accounts, klachtenafhandeling
          </li>
          <li>
            <strong>Probleemoplossing</strong>: complexe issues die context vereisen
          </li>
        </ul>

        <h3>Tijdswinst Berekenen</h3>
        
        <p>
          Stel dat automatisering u 10 uur per week bespaart. Bij een fleet manager-uurloon 
          van €25 is dat €250/week = €1.000/maand aan besparing. Meer dan genoeg om goede 
          software te financieren.
        </p>
      </section>

      <ArticleCTA variant="default" />

      <section id="conclusie">
        <h2>Meer Tips: Documentbeheer en Personeelsbeheer</h2>
        
        <h3>Tip 4: Proactief Documentbeheer</h3>
        
        <ul>
          <li>
            Digitaliseer alle documenten (scan/foto) en bewaar ze centraal
          </li>
          <li>
            Registreer verloopdata en stel automatische herinneringen in
          </li>
          <li>
            Plan verlengingen 2 maanden vooruit (buffer voor vertragingen)
          </li>
          <li>
            Ken de procedure voor elk document: waar aanvragen, kosten, doorlooptijd
          </li>
        </ul>

        <h3>Tip 5: Investeer in Uw Team</h3>
        
        <ul>
          <li>
            <strong>Eenvoudige tools</strong>: chauffeurs moeten systemen kunnen gebruiken 
            zonder IT-opleiding
          </li>
          <li>
            <strong>Snelle onboarding</strong>: nieuwe chauffeur operationeel in &lt;1 uur
          </li>
          <li>
            <strong>Duidelijke communicatie</strong>: één kanaal voor belangrijke updates
          </li>
          <li>
            <strong>Feedback loop</strong>: luister naar chauffeurs, zij zien wat werkt 
            en niet werkt
          </li>
        </ul>

        <h3>Conclusie</h3>
        
        <p>
          Succesvol vlootbeheer draait om drie pijlers: centralisatie (één bron van waarheid), 
          automatisering (focus op waar u waarde toevoegt), en mensen (uw team is uw bedrijf).
        </p>
        
        <p>
          De beste fleet managers die we kennen, besteden geen uren aan administratie. 
          Ze hebben systemen die dat voor hen doen, zodat zij kunnen focussen op groei, 
          kwaliteit en hun team.
        </p>
        
        <p>
          Lees meer over <Link to="/blog/automatische-ritregistratie-voordelen">automatische 
          ritregistratie</Link> of hoe u <Link to="/blog/chiron-boetes-vermijden">boetes 
          kunt vermijden</Link>.
        </p>
      </section>
    </ArticleLayout>
  );
};

export default FleetManagementArticle;