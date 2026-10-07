import { Link } from "react-router-dom";
import ArticleLayout from "@/components/blog/ArticleLayout";
import ArticleCTA from "@/components/blog/ArticleCTA";
import TableOfContents from "@/components/blog/TableOfContents";

const ComplianceVlaanderenArticle = () => {
  const tocItems = [
    { id: "overzicht", titleKey: "blog.articles.complianceVlaanderen.toc.overview" },
    { id: "checklist", titleKey: "blog.articles.complianceVlaanderen.toc.checklist" },
    { id: "documenten", titleKey: "blog.articles.complianceVlaanderen.toc.documents" },
    { id: "tips", titleKey: "blog.articles.complianceVlaanderen.toc.tips" },
  ];

  return (
    <ArticleLayout
      slug="taxi-compliance-vlaanderen"
      titleKey="blog.articles.complianceVlaanderen.title"
      descriptionKey="blog.articles.complianceVlaanderen.description"
      category="Compliance"
      categoryColor="destructive"
      readingTime={7}
      publishDate="2024-02-10"
      modifiedDate="2024-11-15"
      keywords={[
        "taxi compliance vlaanderen",
        "taxibedrijf vergunning vlaanderen",
        "taxi wetgeving belgie",
        "chiron compliance checklist",
        "taxi documenten belgie"
      ]}
    >
      <TableOfContents items={tocItems} />

      <p>
        Als Vlaams taxibedrijf moet u voldoen aan een uitgebreide set wettelijke vereisten. 
        Van exploitatievergunningen tot Chiron-registratie, van chauffeurspassen tot voertuigkeuringen — 
        dit artikel biedt een praktische checklist met concrete actiepunten, kosten en contactinformatie.
      </p>

      <section id="overzicht">
        <h2>Het Vlaamse Compliance-Landschap</h2>
        
        <p>
          De Vlaamse taxisector wordt gereguleerd door het Decreet betreffende het individueel 
          bezoldigd personenvervoer (IBP) van 29 maart 2019. Dit decreet, samen met de 
          uitvoeringsbesluiten, stelt eisen op vier niveaus:
        </p>

        <h3>1. Exploitant (Bedrijfsniveau)</h3>
        
        <ul>
          <li>Exploitatievergunning van de gemeente of het Vlaamse Gewest</li>
          <li>Inschrijving in de Kruispuntbank van Ondernemingen (KBO)</li>
          <li>BTW-registratie (indien omzet boven drempel)</li>
          <li>Bewijs van financiële draagkracht</li>
          <li>Bewijs van betrouwbaarheid (geen relevant strafblad)</li>
        </ul>

        <h3>2. Chauffeurs (Personeelsniveau)</h3>
        
        <ul>
          <li>Geldige bestuurderspas (taxipas)</li>
          <li>Geldig rijbewijs categorie B</li>
          <li>Medische geschiktheidsverklaring (bepaalde categorieën)</li>
          <li>Arbeidsovereenkomst of zelfstandigenstatuut</li>
        </ul>

        <h3>3. Voertuigen (Wagenparkniveau)</h3>
        
        <ul>
          <li>Geldige technische keuring</li>
          <li>Verzekering burgerlijke aansprakelijkheid</li>
          <li>Voertuigvergunning gekoppeld aan exploitatievergunning</li>
          <li>Taxilicht en herkenningstekens (indien vereist)</li>
        </ul>

        <h3>4. Ritregistratie (Operationeel niveau)</h3>
        
        <ul>
          <li>Werkende Chiron API-koppeling</li>
          <li>Geldige API-credentials</li>
          <li>Registratiesoftware op elk voertuig</li>
          <li>Alle ritten real-time geregistreerd</li>
        </ul>
      </section>

      <ArticleCTA variant="minimal" />

      <section id="checklist">
        <h2>Complete Compliance Checklist</h2>
        
        <p>
          Gebruik deze checklist voor uw jaarlijkse compliance-audit. Vink elk item af 
          en noteer de status.
        </p>

        <h3>Exploitant Documenten</h3>
        
        <table className="w-full border-collapse my-6">
          <thead>
            <tr className="border-b">
              <th className="text-left py-2">Document</th>
              <th className="text-left py-2">Geldigheid</th>
              <th className="text-left py-2">Waar aanvragen</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="py-2">Exploitatievergunning</td>
              <td className="py-2">5-7 jaar (afhankelijk)</td>
              <td className="py-2">Gemeente of Departement MOW</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">KBO-inschrijving</td>
              <td className="py-2">Permanent</td>
              <td className="py-2">KBO Public Search</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">BTW-registratie</td>
              <td className="py-2">Permanent</td>
              <td className="py-2">FOD Financiën</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Uittreksel strafregister</td>
              <td className="py-2">Max 3 maanden oud bij aanvraag</td>
              <td className="py-2">Gemeente</td>
            </tr>
          </tbody>
        </table>

        <h3>Chauffeur Documenten (per chauffeur)</h3>
        
        <table className="w-full border-collapse my-6">
          <thead>
            <tr className="border-b">
              <th className="text-left py-2">Document</th>
              <th className="text-left py-2">Geldigheid</th>
              <th className="text-left py-2">Waar aanvragen</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="py-2">Bestuurderspas (taxipas)</td>
              <td className="py-2">5 jaar</td>
              <td className="py-2">Departement MOW</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Rijbewijs B</td>
              <td className="py-2">10 jaar (of permanent)</td>
              <td className="py-2">Gemeente</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Medische keuring</td>
              <td className="py-2">5 jaar (65+: korter)</td>
              <td className="py-2">Erkend arts</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Uittreksel strafregister</td>
              <td className="py-2">Max 3 maanden oud bij aanvraag</td>
              <td className="py-2">Gemeente</td>
            </tr>
          </tbody>
        </table>

        <h3>Voertuig Documenten (per voertuig)</h3>
        
        <table className="w-full border-collapse my-6">
          <thead>
            <tr className="border-b">
              <th className="text-left py-2">Document</th>
              <th className="text-left py-2">Geldigheid</th>
              <th className="text-left py-2">Waar aanvragen</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="py-2">Technische keuring</td>
              <td className="py-2">1 jaar</td>
              <td className="py-2">Erkend keuringsstation</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Verzekeringsbewijs</td>
              <td className="py-2">1 jaar (verlenging)</td>
              <td className="py-2">Verzekeraar</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Inschrijvingsbewijs</td>
              <td className="py-2">Permanent</td>
              <td className="py-2">DIV</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Voertuigvergunning</td>
              <td className="py-2">Gekoppeld aan exploitatievergunning</td>
              <td className="py-2">Gemeente of Departement MOW</td>
            </tr>
          </tbody>
        </table>

        <h3>Chiron Registratie</h3>
        
        <ul>
          <li>✓ API-credentials aangevraagd en ontvangen</li>
          <li>✓ API-credentials correct geconfigureerd in software</li>
          <li>✓ Testrit succesvol uitgevoerd</li>
          <li>✓ Alle voertuigen voorzien van registratiesoftware</li>
          <li>✓ Alle chauffeurs getraind op gebruik app</li>
          <li>✓ Synchronisatiestatus regelmatig gecontroleerd</li>
        </ul>
      </section>

      <section id="documenten">
        <h2>Documentbeheer: Verloopdata en Procedures</h2>

        <h3>Verloopkalender: Wat Wanneer Vernieuwen?</h3>
        
        <ul>
          <li>
            <strong>Jaarlijks</strong>: Technische keuring voertuig, verzekeringspolis
          </li>
          <li>
            <strong>5-jaarlijks</strong>: Bestuurderspas, medische keuring (tot 65 jaar)
          </li>
          <li>
            <strong>Bij wijziging</strong>: KBO-gegevens, voertuigpark, chauffeurs
          </li>
        </ul>

        <h3>Aanvraagtermijnen: Plan Vooruit</h3>
        
        <p>
          Houd rekening met doorlooptijden bij aanvragen:
        </p>
        
        <ul>
          <li>Bestuurderspas: 4-6 weken</li>
          <li>Exploitatievergunning (nieuw): 2-3 maanden</li>
          <li>Technische keuring: 1-2 weken (planning)</li>
          <li>Chiron API-credentials: 1-2 weken</li>
        </ul>
        
        <p>
          <strong>Advies:</strong> Start verlengingsprocedures minstens 2 maanden vóór 
          de vervaldatum. Zo heeft u buffer voor vertragingen.
        </p>

        <h3>Kosten Overzicht (indicatief, 2024)</h3>
        
        <table className="w-full border-collapse my-6">
          <thead>
            <tr className="border-b">
              <th className="text-left py-2">Document/Procedure</th>
              <th className="text-left py-2">Kosten</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="py-2">Bestuurderspas (aanvraag)</td>
              <td className="py-2">€50-75</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Bestuurderspas (verlenging)</td>
              <td className="py-2">€30-50</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Technische keuring taxi</td>
              <td className="py-2">€40-60</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Exploitatievergunning (gemeente)</td>
              <td className="py-2">Varieert per gemeente</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">Uittreksel strafregister</td>
              <td className="py-2">Gratis (via gemeente)</td>
            </tr>
          </tbody>
        </table>

        <h3>Digitaal Documentbeheer</h3>
        
        <p>
          Bewaar alle documenten digitaal (scan of foto) op een centrale locatie. Tips:
        </p>
        
        <ul>
          <li>Gebruik duidelijke naamgeving: "BP-12345_bestuurderspas_verloopt-2025-06-30.pdf"</li>
          <li>Organiseer per entiteit: mappen voor chauffeurs, voertuigen, bedrijf</li>
          <li>Maak backups (cloud opslag)</li>
          <li>Registreer verloopdata in een spreadsheet of software met herinneringen</li>
        </ul>
      </section>

      <ArticleCTA variant="default" />

      <section id="tips">
        <h2>Praktische Compliance Tips</h2>

        <h3>1. Maak een Compliance-Kalender</h3>
        
        <p>
          Creëer een jaarkalender met alle verloopdata en actiemomenten. Stel herinneringen 
          in op 3 maanden, 1 maand en 2 weken vóór verloop.
        </p>

        <h3>2. Wijs een Compliance-Verantwoordelijke Aan</h3>
        
        <p>
          Bij bedrijven met meerdere voertuigen: wijs één persoon aan die verantwoordelijk 
          is voor het bijhouden van alle documentatie. Dit voorkomt dat dingen tussen wal 
          en schip vallen.
        </p>

        <h3>3. Automatiseer Waar Mogelijk</h3>
        
        <p>
          De meest risicovolle compliance-taak is Chiron-registratie — dit is dagelijks werk 
          met hoge boetepotentieel. Automatische ritregistratiesoftware helpt registratiefouten en opvolgingsrisico’s te beperken.
        </p>

        <h3>4. Ken Uw Contactpersonen</h3>
        
        <p>
          Houd een lijst bij van contactgegevens voor:
        </p>
        
        <ul>
          <li>Uw gemeente (vergunningen)</li>
          <li>Departement MOW (bestuurderspassen, Chiron)</li>
          <li>Uw verzekeraar</li>
          <li>Uw keuringsstation</li>
          <li>Uw software-leverancier</li>
        </ul>

        <h3>5. Wees Proactief bij Controles</h3>
        
        <p>
          Zie controles niet als dreiging maar als kans om te bewijzen dat u uw zaken op 
          orde heeft. Een goed georganiseerd bedrijf doorstaat elke controle.
        </p>
        
        <p>
          Lees ook onze gids voor <Link to="/blog/chiron-controle-voorbereiden">voorbereiding 
          op controles</Link> en hoe u <Link to="/blog/chiron-boetes-vermijden">boetes kunt 
          vermijden</Link>.
        </p>
      </section>
    </ArticleLayout>
  );
};

export default ComplianceVlaanderenArticle;