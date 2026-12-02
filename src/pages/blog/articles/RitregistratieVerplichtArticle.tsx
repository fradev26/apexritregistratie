import { REGISTRATION_PATH } from '@/config/signupLinks';
import { Link } from "react-router-dom";
import { Scale, FileCheck, AlertTriangle, Shield, CheckCircle, ClipboardList } from "lucide-react";
import ArticleLayout from "@/components/blog/ArticleLayout";
import InfoBox from "@/components/blog/InfoBox";
import SectionHeader from "@/components/blog/SectionHeader";

const RitregistratieVerplichtArticle = () => {
  const tocItems = [
    { id: "wettelijk-kader", titleKey: "Wettelijk Kader" },
    { id: "wie-moet-registreren", titleKey: "Wie Moet Registreren?" },
    { id: "wat-registreren", titleKey: "Wat Moet u Registreren?" },
    { id: "hoe-chiron", titleKey: "Hoe Werkt Chiron?" },
    { id: "gevolgen-niet-registreren", titleKey: "Gevolgen van Niet-Registreren" },
    { id: "oplossing", titleKey: "De Oplossing" },
  ];

  const keyTakeaways = [
    "Ritregistratie is wettelijk verplicht voor alle taxibedrijven in Vlaanderen sinds het Taxidecreet",
    "Ritgegevens moeten bij reservatie, start en einde aan de gegevensbank worden bezorgd",
    "Een inbreuk kan leiden tot de strafsancties uit het Taxidecreet",
    "Automatische software zoals APEX Tracker helpt vergeten registraties te beperken",
  ];

  return (
    <ArticleLayout
      slug="ritregistratie-verplicht-belgie"
      titleKey="Ritregistratie Verplicht in België: Alles Wat U Moet Weten"
      descriptionKey="Ontdek waarom ritregistratie verplicht is voor taxibedrijven in België, wat het Chiron-systeem inhoudt en hoe u compliant blijft zonder extra administratie."
      category="Wetgeving"
      categoryColor="default"
      readingTime={8}
      publishDate="2024-03-10"
      modifiedDate="2026-03-24"
      keywords={[
        "ritregistratie verplicht belgie",
        "taxi ritregistratie wet",
        "chiron verplicht",
        "taxidecreet vlaanderen",
        "ritregistratie plicht taxi"
      ]}
      keyTakeaways={keyTakeaways}
      tocItems={tocItems}
    >
      <p>
        Als taxibedrijf in Vlaanderen bent u wettelijk verplicht om elke rit te registreren en te melden 
        aan de overheid via het <strong>Chiron-platform</strong>. Maar wat houdt die verplichting precies in? 
        Wie moet registreren? En hoe zorgt u ervoor dat u altijd compliant bent? In dit artikel leggen we alles uit.
      </p>

      <SectionHeader icon={Scale} title="Het Wettelijk Kader" id="wettelijk-kader" />

      <p>
        Het <strong>Taxidecreet</strong> van de Vlaamse overheid vormt de juridische basis voor ritregistratie. 
        Dit decreet stelt dat elke exploitant van een taxidienst verplicht is om ritgegevens digitaal te 
        registreren en door te sturen naar het centraal platform van de Vlaamse overheid.
      </p>

      <InfoBox type="info" title="Het Chiron-Systeem">
        <p className="mt-2">
          Chiron is het digitale platform van de Vlaamse overheid dat alle taxiritten in Vlaanderen centraliseert. 
          Het systeem ontvangt ritgegevens via een API en stelt de overheid in staat om te controleren of 
          taxibedrijven aan hun verplichtingen voldoen.
        </p>
      </InfoBox>

      <p>
        De verplichting geldt voor <strong>alle soorten taxidiensten</strong> — zowel straattaxi's als 
        ceremonieeel vervoer en vergund vervoer. Het maakt niet uit of u één voertuig heeft of honderd.
      </p>

      <SectionHeader icon={ClipboardList} title="Wie Moet Registreren?" id="wie-moet-registreren" />

      <p>
        De registratieplicht geldt voor:
      </p>

      <ul className="list-disc pl-6 space-y-2">
        <li><strong>Alle vergunde taxibedrijven</strong> in het Vlaamse Gewest</li>
        <li><strong>Elke exploitant</strong> met een exploitatievergunning</li>
        <li>Bedrijven met <strong>1 of meer voertuigen</strong> — er is geen minimum</li>
        <li>Zowel <strong>zelfstandige chauffeurs</strong> als bedrijven met personeel</li>
      </ul>

      <InfoBox type="warning" title="Geen Uitzondering">
        <p className="mt-2">
          Er bestaat geen uitzondering voor kleine bedrijven of zelfstandigen. Elke vergunde exploitant 
          moet zijn ritten registreren, ongeacht het aantal voertuigen of ritten per dag.
        </p>
      </InfoBox>

      <SectionHeader icon={FileCheck} title="Wat Moet u Registreren?" id="wat-registreren" />

      <p>
        Voor elke rit moeten de volgende gegevens worden geregistreerd en doorgestuurd:
      </p>

      <ul className="list-disc pl-6 space-y-2">
        <li><strong>Ritnummer</strong> — een uniek nummer per rit</li>
        <li><strong>Starttijd en -locatie</strong> — wanneer en waar de rit begon (GPS-coördinaten)</li>
        <li><strong>Eindtijd en -locatie</strong> — wanneer en waar de rit eindigde</li>
        <li><strong>Voertuigidentificatie</strong> — het nummerplaat van het gebruikte voertuig</li>
        <li><strong>Chauffeuridentificatie</strong> — bestuurderspasnummer</li>
        <li><strong>Type rit</strong> — straattaxi, ceremonieel, etc.</li>
      </ul>

      <p>
        Al deze gegevens moeten via de <Link to="/chiron-koppeling" className="text-primary hover:underline">Chiron API</Link> worden 
        doorgestuurd. Handmatige registratie via formulieren is niet (meer) toegestaan.
      </p>

      <SectionHeader icon={Shield} title="Hoe Werkt Chiron?" id="hoe-chiron" />

      <p>
        Chiron werkt als volgt:
      </p>

      <ol className="list-decimal pl-6 space-y-2">
        <li>Uw software stuurt ritgegevens naar de Chiron API</li>
        <li>Chiron valideert de gegevens (zijn alle verplichte velden ingevuld?)</li>
        <li>Bij goedkeuring ontvangt u een bevestiging met een correlatie-ID</li>
        <li>Bij fouten krijgt u een foutmelding met uitleg over wat er ontbreekt</li>
      </ol>

      <p>
        Het is dus cruciaal dat uw software correct is geconfigureerd. Een verkeerd ingestelde 
        <Link to="/api-integratie" className="text-primary hover:underline mx-1">API-integratie</Link> 
        kan leiden tot afgewezen meldingen en dus non-compliance.
      </p>

      <SectionHeader icon={AlertTriangle} title="Gevolgen van Niet-Registreren" id="gevolgen-niet-registreren" />

      <InfoBox type="warning" title="Sancties volgens het Taxidecreet">
        <p>Een inbreuk op het Taxidecreet of de uitvoeringsbesluiten kan door de politierechtbank worden bestraft met een geldboete van €26 tot €10.000 en/of een gevangenisstraf van 8 dagen tot 3 maanden.</p>
      </InfoBox>
      <p>Controleurs en politie kunnen, met instemming van de overtreder, ter plaatse een geldsom innen. De gemeente kan een vergunning schorsen of intrekken als de exploitatievoorwaarden niet worden nageleefd.</p>
      <p>Bronnen: <a href="https://codex.vlaanderen.be/PrintDocument.ashx?id=1031682" target="_blank" rel="noreferrer">Taxidecreet</a> en <a href="https://codex.vlaanderen.be/PrintDocument.ashx?id=1038524" target="_blank" rel="noreferrer">besluit van 9 juni 2023</a>.</p>

      <SectionHeader icon={CheckCircle} title="De Oplossing: Automatiseer Uw Ritregistratie" id="oplossing" />

      <p>
        Automatische ritregistratie helpt handmatige invoer en ontbrekende meldingen te beperken.
        Met <Link to="/taxi-software" className="text-primary hover:underline">APEX Tracker</Link> volgt u de verzendstatus per rit op:
      </p>

      <ul className="list-disc pl-6 space-y-2">
        <li>Chauffeurs drukken op <strong>Start Rit</strong> en <strong>Stop Rit</strong> in de app</li>
        <li><Link to="/gps-tracking" className="text-primary hover:underline">GPS-coördinaten</Link> worden automatisch vastgelegd</li>
        <li>Alle gegevens worden <strong>real-time naar Chiron gestuurd</strong></li>
        <li>Bij fouten wordt automatisch opnieuw verzonden</li>
        <li>U ziet in het <Link to="/dashboard" className="text-primary hover:underline">dashboard</Link> direct de status van elke melding</li>
      </ul>

      <InfoBox type="tip" title="Start Vandaag">
        <p className="mt-2">
          Wacht niet tot de volgende controle. 
          <Link to={REGISTRATION_PATH} className="text-primary hover:underline ml-1">Registreer u voor APEX Tracker</Link> en 
          zorg dat elke rit automatisch en correct wordt gemeld. Geen administratie, geen risico.
        </p>
      </InfoBox>
    </ArticleLayout>
  );
};

export default RitregistratieVerplichtArticle;
