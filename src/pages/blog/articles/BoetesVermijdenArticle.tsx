import { Link } from "react-router-dom";
import { AlertTriangle, Shield, ClipboardCheck, Scale, CheckCircle } from "lucide-react";
import ArticleLayout from "@/components/blog/ArticleLayout";
import InfoBox from "@/components/blog/InfoBox";
import SectionHeader from "@/components/blog/SectionHeader";

const BoetesVermijdenArticle = () => {
  const tocItems = [
    { id: "overzicht-boetes", titleKey: "blog.articles.boetesVermijden.toc.overview" },
    { id: "veelvoorkomende-overtredingen", titleKey: "blog.articles.boetesVermijden.toc.commonViolations" },
    { id: "preventie", titleKey: "blog.articles.boetesVermijden.toc.prevention" },
    { id: "wat-bij-controle", titleKey: "blog.articles.boetesVermijden.toc.inspection" },
    { id: "oplossing", titleKey: "blog.articles.boetesVermijden.toc.solution" },
  ];

  const keyTakeaways = [
    "Boetes van €250-€500 per niet-geregistreerde rit, cumulatief per overtreding",
    "40% van alle boetes komt door vergeten ritten, 25% door foutieve tijdstippen",
    "Dagelijkse, wekelijkse en maandelijkse controles voorkomen problemen",
    "Betrouwbare software elimineert de meest voorkomende oorzaken van boetes",
  ];

  return (
    <ArticleLayout
      slug="chiron-boetes-vermijden"
      titleKey="blog.articles.boetesVermijden.title"
      descriptionKey="blog.articles.boetesVermijden.description"
      category="Compliance"
      categoryColor="destructive"
      readingTime={7}
      publishDate="2024-01-25"
      modifiedDate="2024-12-01"
      keywords={[
        "chiron boetes vermijden",
        "taxi boetes belgie",
        "chiron sancties taxi",
        "ritregistratie boetes",
        "taxi compliance boetes"
      ]}
      keyTakeaways={keyTakeaways}
      tocItems={tocItems}
    >
      <p>
        Chiron-boetes zijn geen theoretisch risico — ze worden actief uitgeschreven. De Vlaamse 
        taxi-inspectie voert regelmatig controles uit. In dit artikel bespreken we de concrete 
        boetebedragen, de meest voorkomende overtredingen, en hoe u ze kunt voorkomen.
      </p>

      <SectionHeader icon={Scale} title="Overzicht van Chiron Boetes en Sancties" id="overzicht-boetes" />

      <InfoBox type="warning" title="Administratieve Geldboetes">
        <div className="space-y-2 mt-2">
          <p><strong>Per niet-geregistreerde rit:</strong></p>
          <ul className="list-disc pl-4 space-y-1">
            <li>Eerste overtreding: €250 - €500</li>
            <li>Herhaalde overtreding: €500 - €1.000</li>
          </ul>
          <p className="mt-2"><strong>Per onvolledige registratie:</strong></p>
          <ul className="list-disc pl-4 space-y-1">
            <li>Ontbrekende eindtijd of -locatie: €100 - €250</li>
            <li>Onjuiste tijdstippen (&gt;15 min afwijking): €100 - €250</li>
          </ul>
        </div>
      </InfoBox>

      <h3>Rekenvoorbeeld: Wat Kost Eén Slechte Maand?</h3>
      
      <p>
        Stel: u exploiteert 3 voertuigen. Bij een controle blijkt:
      </p>
      
      <ul>
        <li>8 ritten volledig ontbreken (€300 gemiddeld = €2.400)</li>
        <li>12 ritten onvolledig geregistreerd (€150 gemiddeld = €1.800)</li>
      </ul>

      <InfoBox type="important">
        <strong>Totale boete: €4.200</strong> — voor één maand van gebrekkige administratie. 
        Een jaarabonnement op goede software kost doorgaans minder dan de helft.
      </InfoBox>

      <h3>Niet-Financiële Sancties</h3>
      
      <ul>
        <li><strong>Tijdelijke schorsing</strong>: u mag tijdelijk geen ritten uitvoeren</li>
        <li><strong>Intrekking vergunning</strong>: bij ernstige of herhaalde overtredingen</li>
        <li><strong>Verhoogd toezicht</strong>: meer frequente controles na eerste overtreding</li>
      </ul>

      <SectionHeader icon={AlertTriangle} title="De 7 Meest Voorkomende Overtredingen" id="veelvoorkomende-overtredingen" />
      
      <p>
        Op basis van gesprekken met tientallen Belgische taxibedrijven hebben we de meest 
        voorkomende redenen voor boetes in kaart gebracht.
      </p>

      <h3>1. Vergeten Ritten (40% van alle boetes)</h3>
      <p>
        Drukke dienst, korte ritten tussendoor, aan het einde van de dag vergeten om alles in te voeren. 
        Elke vergeten rit is een aparte overtreding met boete van €250-€500.
      </p>

      <h3>2. Foutieve Tijdstippen (25% van alle boetes)</h3>
      <p>
        Achteraf invoeren met geschatte tijden. Bij controle (bijv. camerawaarneming) klopt de tijd niet.
      </p>

      <h3>3. Verkeerde Locatiegegevens (15%)</h3>
      <p>
        Handmatig ingetypte adressen met spelfouten of niet-bestaande huisnummers.
      </p>

      <h3>4. API-Verbinding Niet Werkend (10%)</h3>
      <p>
        API-credentials verlopen of verkeerd geconfigureerd. Ritten worden lokaal opgeslagen 
        maar nooit naar Chiron verstuurd.
      </p>

      <InfoBox type="tip" title="Minder voorkomende oorzaken">
        <ul className="list-disc pl-4 mt-2 space-y-1">
          <li>Onjuiste chauffeur-/voertuigkoppeling (5%)</li>
          <li>Ritten niet beëindigd (3%)</li>
          <li>Geen offline-backup (2%)</li>
        </ul>
      </InfoBox>

      <SectionHeader icon={ClipboardCheck} title="Preventiestrategie: Dagelijks, Wekelijks, Maandelijks" id="preventie" />

      <h3>Dagelijkse Controles (door chauffeur)</h3>
      
      <ul>
        <li>✓ App gestart en ingelogd vóór eerste rit</li>
        <li>✓ GPS geactiveerd op het toestel</li>
        <li>✓ Elke rit gestart vóór vertrek en beëindigd na aankomst</li>
        <li>✓ Controleer aan einde dienst: geen openstaande ritten</li>
      </ul>

      <h3>Wekelijkse Controles (door manager)</h3>
      
      <ul>
        <li>✓ Bekijk dashboard: zijn er synchronisatiefouten?</li>
        <li>✓ Vergelijk aantal ritten met planning/verwachting</li>
        <li>✓ Controleer of alle chauffeurs actief hebben geregistreerd</li>
      </ul>

      <h3>Maandelijkse Controles (door manager/zaakvoerder)</h3>
      
      <ul>
        <li>✓ Voer een test-rit uit om API-koppeling te verifiëren</li>
        <li>✓ Controleer of alle chauffeurs- en voertuiggegevens actueel zijn</li>
        <li>✓ Controleer verloopdata van bestuurderspassen en keuringen</li>
      </ul>

      <SectionHeader icon={Shield} title="Wat Te Doen Bij een Controle?" id="wat-bij-controle" />

      <h3>Voorbereiding (Altijd)</h3>
      
      <ul>
        <li>Zorg dat uw systeem up-to-date is</li>
        <li>Heb exportmogelijkheden klaar (PDF/Excel van rittenlijst)</li>
        <li>Informeer chauffeurs over de procedure bij controle</li>
      </ul>

      <h3>Tijdens de Controle</h3>
      
      <ul>
        <li>Werk volledig mee — verzet u niet tegen een legitieme controle</li>
        <li>Toon uw registratiesysteem en dashboard indien gevraagd</li>
        <li>Vraag om identificatie van de inspecteur</li>
      </ul>

      <InfoBox type="info" title="Na de controle">
        Vraag om een schriftelijk verslag. Als u het niet eens bent: bezwaar is mogelijk 
        binnen de gestelde termijn (doorgaans 30 dagen).
      </InfoBox>

      <p>
        Meer details in ons artikel{" "}
        <Link to="/blog/chiron-controle-voorbereiden" className="text-primary hover:underline">
          Chiron controle voorbereiden
        </Link>.
      </p>

      <SectionHeader icon={CheckCircle} title="Structurele Oplossing: Betrouwbare Software" id="oplossing" />
      
      <p>
        Alle hierboven genoemde overtredingen hebben één gemeenschappelijke oorzaak: 
        handmatige processen of onbetrouwbare software.
      </p>

      <h3>Wat Goede Registratiesoftware Biedt</h3>
      
      <ul>
        <li><strong>Automatische registratie</strong>: GPS-tracking en timestamping bij elke actie</li>
        <li><strong>Validatie vóór verzending</strong>: waarschuwing als gegevens ontbreken</li>
        <li><strong>Offline-modus</strong>: ritten worden later automatisch gesynchroniseerd</li>
        <li><strong>Manager dashboard</strong>: real-time zicht op synchronisatiestatus</li>
        <li><strong>Alerting</strong>: waarschuwingen bij openstaande ritten</li>
      </ul>

      <InfoBox type="tip" title="ROI van Goede Software">
        <ul className="list-disc pl-4 mt-2 space-y-1">
          <li><strong>Kosten</strong>: €50-100 per voertuig per maand</li>
          <li><strong>Besparing op boetes</strong>: €4.000+ per vermeden incident</li>
          <li><strong>Besparing op administratie</strong>: 15+ uur per week</li>
        </ul>
      </InfoBox>
      
      <p>
        Ontdek hoe u uw registratie kunt automatiseren in ons artikel{" "}
        <Link to="/blog/automatische-ritregistratie-voordelen" className="text-primary hover:underline">
          Automatische ritregistratie
        </Link>, of lees meer over de{" "}
        <Link to="/blog/chiron-wetgeving-belgie-2024" className="text-primary hover:underline">
          Chiron wetgeving
        </Link>.
      </p>
    </ArticleLayout>
  );
};

export default BoetesVermijdenArticle;
