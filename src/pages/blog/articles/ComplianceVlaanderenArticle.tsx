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
        Compliant zijn als Vlaams taxibedrijf betekent voldoen aan een reeks wettelijke vereisten. 
        Van exploitatievergunningen tot ritregistratie, van chauffeurspassen tot voertuigkeuringen – 
        deze gids helpt u alles op orde te houden.
      </p>

      <section id="overzicht">
        <h2>Compliance Overzicht voor Vlaamse Taxibedrijven</h2>
        
        <p>
          De Vlaamse taxisector wordt gereguleerd door het Decreet betreffende het individueel bezoldigd 
          personenvervoer (IBP). Dit decreet stelt eisen aan:
        </p>
        
        <ul>
          <li><strong>Exploitant</strong>: vergunningen en betrouwbaarheid</li>
          <li><strong>Chauffeurs</strong>: bestuurderspas en opleiding</li>
          <li><strong>Voertuigen</strong>: keuring en documenten</li>
          <li><strong>Ritregistratie</strong>: Chiron-koppeling</li>
        </ul>
        
        <p>
          Niet-naleving van deze vereisten kan leiden tot boetes, schorsingen of intrekking van vergunningen.
        </p>
      </section>

      <ArticleCTA variant="minimal" />

      <section id="checklist">
        <h2>Complete Compliance Checklist</h2>
        
        <h3>Exploitant (Bedrijf)</h3>
        <ul>
          <li>✓ Geldige exploitatievergunning</li>
          <li>✓ Inschrijving in KBO</li>
          <li>✓ BTW-registratie (indien vereist)</li>
          <li>✓ Bewijs van financiële draagkracht</li>
          <li>✓ Uittreksel strafregister zaakvoerder</li>
        </ul>
        
        <h3>Chauffeurs</h3>
        <ul>
          <li>✓ Geldige bestuurderspas (vernieuwen elke 5 jaar)</li>
          <li>✓ Geldig rijbewijs categorie B</li>
          <li>✓ Medische keuring (indien van toepassing)</li>
          <li>✓ Arbeidscontract of zelfstandigenstatuut</li>
        </ul>
        
        <h3>Voertuigen</h3>
        <ul>
          <li>✓ Geldige technische keuring (jaarlijks)</li>
          <li>✓ Verzekering burgerlijke aansprakelijkheid</li>
          <li>✓ Inschrijvingsbewijs op naam bedrijf</li>
          <li>✓ Voertuigvergunning (taxilicht, stickers indien vereist)</li>
        </ul>
        
        <h3>Ritregistratie</h3>
        <ul>
          <li>✓ Chiron API-koppeling actief</li>
          <li>✓ Geldige API-credentials</li>
          <li>✓ Software voor ritregistratie geïnstalleerd</li>
          <li>✓ Alle ritten worden geregistreerd</li>
        </ul>
      </section>

      <section id="documenten">
        <h2>Documenten en Verloopdata</h2>
        
        <p>
          Het bijhouden van documentverloopdata is essentieel. Hier een overzicht:
        </p>
        
        <h3>Jaarlijks te Vernieuwen</h3>
        <ul>
          <li><strong>Technische keuring voertuig</strong>: elk jaar</li>
          <li><strong>Verzekeringspolis</strong>: jaarlijkse verlenging</li>
        </ul>
        
        <h3>5-jaarlijks te Vernieuwen</h3>
        <ul>
          <li><strong>Bestuurderspas</strong>: elke 5 jaar</li>
          <li><strong>Exploitatievergunning</strong>: afhankelijk van type</li>
        </ul>
        
        <h3>Automatische Herinneringen</h3>
        <p>
          APEX Tracker biedt automatische documentherinneringen. U ontvangt een melding 
          wanneer documenten bijna verlopen, zodat u nooit verrast wordt.
        </p>
      </section>

      <ArticleCTA variant="default" />

      <section id="tips">
        <h2>Praktische Compliance Tips</h2>
        
        <h3>1. Digitaliseer Uw Administratie</h3>
        <p>
          Bewaar alle documenten digitaal met duidelijke naamgeving en verloopdata. 
          Dit maakt controles eenvoudiger en voorkomt verloren papieren.
        </p>
        
        <h3>2. Plan Vooruit</h3>
        <p>
          Wacht niet tot documenten verlopen. Plan verlengingen minstens 2 maanden vooraf 
          om administratieve vertragingen op te vangen.
        </p>
        
        <h3>3. Investeer in Betrouwbare Software</h3>
        <p>
          Automatische ritregistratie elimineert het risico op vergeten of foutieve registraties. 
          Dit is de belangrijkste investering die u kunt doen voor compliance.
        </p>
        
        <h3>4. Train Uw Team</h3>
        <p>
          Zorg dat alle chauffeurs weten wat de regels zijn en hoe ze het registratiesysteem 
          correct gebruiken.
        </p>
        
        <p>
          Meer compliance tips vindt u op onze <Link to="/chiron-ready-taxi">Chiron Ready Checklist pagina</Link> of 
          lees over de <Link to="/chiron-wetgeving">Chiron Wetgeving</Link>.
        </p>
      </section>
    </ArticleLayout>
  );
};

export default ComplianceVlaanderenArticle;
