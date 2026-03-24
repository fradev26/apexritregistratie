import { Link } from "react-router-dom";
import { AlertTriangle, Shield, Scale, CheckCircle, FileCheck, Eye } from "lucide-react";
import ArticleLayout from "@/components/blog/ArticleLayout";
import InfoBox from "@/components/blog/InfoBox";
import SectionHeader from "@/components/blog/SectionHeader";

const TaxiBoetesBelgieArticle = () => {
  const tocItems = [
    { id: "soorten-boetes", titleKey: "Soorten Boetes" },
    { id: "veelvoorkomende-redenen", titleKey: "Veelvoorkomende Redenen" },
    { id: "bedragen", titleKey: "Boetebedragen" },
    { id: "controles", titleKey: "Hoe Verlopen Controles?" },
    { id: "preventie", titleKey: "Boetes Voorkomen" },
    { id: "wat-als-boete", titleKey: "Wat Als u een Boete Krijgt?" },
  ];

  const keyTakeaways = [
    "Taxiboetes in België variëren van €100 tot €1.000+ per overtreding",
    "De meeste boetes zijn vermijdbaar met correcte administratie en software",
    "Controles worden zowel aangekondigd als onaangekondigd uitgevoerd",
    "Automatische ritregistratie is de beste bescherming tegen compliance-boetes",
  ];

  return (
    <ArticleLayout
      slug="taxi-boetes-belgie"
      titleKey="Taxi Boetes in België: Compleet Overzicht & Preventie"
      descriptionKey="Alle taxiboetes in België op een rij. Van ritregistratie tot documentatie — ontdek welke boetes er bestaan, hoe hoog ze zijn en hoe u ze voorkomt."
      category="Compliance"
      categoryColor="destructive"
      readingTime={9}
      publishDate="2024-03-20"
      modifiedDate="2026-03-24"
      keywords={[
        "taxi boetes belgie",
        "boetes taxibedrijf",
        "taxi sancties vlaanderen",
        "taxi controle boete",
        "taxi compliance boetes belgie"
      ]}
      keyTakeaways={keyTakeaways}
      tocItems={tocItems}
    >
      <p>
        Als taxibedrijf in België kunt u op verschillende manieren beboet worden. Van ontbrekende 
        ritregistraties tot verlopen documenten — de overheid controleert actief en de boetes zijn niet mals. 
        In dit uitgebreide overzicht bespreken we alle soorten taxiboetes, de bedragen en — het belangrijkste — 
        hoe u ze kunt voorkomen.
      </p>

      <SectionHeader icon={Scale} title="Soorten Boetes voor Taxibedrijven" id="soorten-boetes" />

      <p>
        Taxiboetes in België vallen in verschillende categorieën:
      </p>

      <InfoBox type="info" title="Categorieën Taxiboetes">
        <div className="space-y-3 mt-2">
          <div>
            <p className="font-semibold">1. Ritregistratie-boetes</p>
            <p className="text-sm">Boetes voor niet, onvolledig of te laat registreren van ritten via Chiron.</p>
          </div>
          <div>
            <p className="font-semibold">2. Documentatie-boetes</p>
            <p className="text-sm">Boetes voor verlopen of ontbrekende documenten (bestuurderspas, keuring, etc.).</p>
          </div>
          <div>
            <p className="font-semibold">3. Exploitatie-boetes</p>
            <p className="text-sm">Boetes voor rijden zonder geldige exploitatievergunning of met niet-vergunde voertuigen.</p>
          </div>
          <div>
            <p className="font-semibold">4. Veiligheidsboetes</p>
            <p className="text-sm">Boetes voor technische gebreken, ontbrekende veiligheidsuitrusting of keuringsoverschrijding.</p>
          </div>
        </div>
      </InfoBox>

      <SectionHeader icon={AlertTriangle} title="Veelvoorkomende Redenen voor Boetes" id="veelvoorkomende-redenen" />

      <p>
        Op basis van inspectiegegevens zijn dit de meest voorkomende redenen waarom taxibedrijven beboet worden:
      </p>

      <ul className="list-disc pl-6 space-y-2">
        <li><strong>Vergeten ritregistraties</strong> — ritten die niet naar Chiron zijn gestuurd (40% van alle boetes)</li>
        <li><strong>Onvolledige registraties</strong> — ontbrekende eindtijd, GPS-data of chauffeurgegevens (25%)</li>
        <li><strong>Verlopen bestuurderspas</strong> — chauffeur rijdt met een verlopen of ontbrekende pas (15%)</li>
        <li><strong>Verlopen keuring</strong> — voertuig rijdt met een verlopen technische keuring (10%)</li>
        <li><strong>Geen exploitatievergunning</strong> — rijden zonder of met verlopen vergunning (5%)</li>
        <li><strong>Overige</strong> — ontbrekende taxilichtbak, geen tarievenbord, etc. (5%)</li>
      </ul>

      <p>
        Opvallend: <strong>65% van alle boetes is gerelateerd aan ritregistratie</strong>. Dit is precies het 
        probleem dat <Link to="/rittenregistratie" className="text-primary hover:underline">automatische ritregistratie</Link> oplost.
      </p>

      <SectionHeader icon={FileCheck} title="Boetebedragen per Type" id="bedragen" />

      <InfoBox type="warning" title="Overzicht Boetebedragen">
        <div className="space-y-3 mt-2">
          <div>
            <p className="font-semibold">Ritregistratie</p>
            <ul className="list-disc pl-4 space-y-1 text-sm">
              <li>Niet-geregistreerde rit (eerste): <strong>€250 - €500</strong></li>
              <li>Niet-geregistreerde rit (herhaling): <strong>€500 - €1.000</strong></li>
              <li>Onvolledige registratie: <strong>€100 - €250</strong></li>
              <li>Te late registratie: <strong>€100 - €250</strong></li>
            </ul>
          </div>
          <div>
            <p className="font-semibold">Documentatie</p>
            <ul className="list-disc pl-4 space-y-1 text-sm">
              <li>Verlopen bestuurderspas: <strong>€250 - €500</strong></li>
              <li>Verlopen keuring: <strong>€250 - €500</strong></li>
              <li>Ontbrekende verzekering: <strong>€500 - €1.000</strong></li>
            </ul>
          </div>
          <div>
            <p className="font-semibold">Exploitatie</p>
            <ul className="list-disc pl-4 space-y-1 text-sm">
              <li>Zonder vergunning: <strong>€1.000 - €5.000</strong></li>
              <li>Niet-vergund voertuig: <strong>€500 - €1.000</strong></li>
            </ul>
          </div>
        </div>
      </InfoBox>

      <p>
        <strong>Let op:</strong> boetes zijn cumulatief. Als u 10 ritten niet heeft geregistreerd en 2 chauffeurs 
        met een verlopen pas rijden, loopt de rekening snel op tot duizenden euro's.
      </p>

      <SectionHeader icon={Eye} title="Hoe Verlopen Controles?" id="controles" />

      <p>
        De Vlaamse taxi-inspectie voert regelmatig controles uit. Dit kan op verschillende manieren:
      </p>

      <ul className="list-disc pl-6 space-y-2">
        <li><strong>Wegcontroles</strong> — inspecteurs houden taxi's aan de kant om documenten te controleren</li>
        <li><strong>Administratieve controles</strong> — de overheid vergelijkt Chiron-data met uw registraties</li>
        <li><strong>Bedrijfsbezoeken</strong> — inspecteurs bezoeken uw bedrijf voor een uitgebreide audit</li>
        <li><strong>Data-analyse</strong> — ongebruikelijke patronen in Chiron worden automatisch gedetecteerd</li>
      </ul>

      <p>
        Lees meer over hoe u zich voorbereidt in ons artikel over 
        <Link to="/blog/chiron-controle-voorbereiden" className="text-primary hover:underline mx-1">controles voorbereiden</Link>.
      </p>

      <SectionHeader icon={Shield} title="Hoe Voorkomt u Boetes?" id="preventie" />

      <p>
        De beste strategie is preventie. Dit zijn de belangrijkste maatregelen:
      </p>

      <ol className="list-decimal pl-6 space-y-3">
        <li>
          <strong>Automatische ritregistratie</strong> — gebruik software die elke rit automatisch naar Chiron stuurt. 
          <Link to="/taxi-software" className="text-primary hover:underline ml-1">APEX Tracker</Link> doet dit 
          zonder handmatige tussenkomst.
        </li>
        <li>
          <strong>Documentbeheer</strong> — houd alle documenten centraal bij en stel herinneringen in voor 
          verloopdatums. <Link to="/voertuigbeheer" className="text-primary hover:underline">Voertuigbeheer</Link> in 
          APEX Tracker helpt hierbij.
        </li>
        <li>
          <strong>Dagelijkse monitoring</strong> — controleer dagelijks uw 
          <Link to="/dashboard" className="text-primary hover:underline mx-1">dashboard</Link> op ontbrekende 
          registraties of Chiron-fouten.
        </li>
        <li>
          <strong>Chauffeurstraining</strong> — zorg dat elke chauffeur weet hoe de app werkt. Bij APEX Tracker 
          is dat eenvoudig: twee knoppen.
        </li>
        <li>
          <strong>Regelmatige audit</strong> — voer maandelijks een interne controle uit op uw compliance-status.
        </li>
      </ol>

      <SectionHeader icon={CheckCircle} title="Wat Als u een Boete Krijgt?" id="wat-als-boete" />

      <p>
        Heeft u toch een boete ontvangen? Dit kunt u doen:
      </p>

      <ul className="list-disc pl-6 space-y-2">
        <li><strong>Bezwaar indienen</strong> — als u bewijzen heeft dat de registratie wel is gedaan (bijvoorbeeld Chiron-bevestigingen)</li>
        <li><strong>Corrigeren</strong> — als het gaat om onvolledige registraties, zorg dat ze alsnog worden aangevuld</li>
        <li><strong>Preventieve maatregelen</strong> — toon aan dat u stappen onderneemt om herhaling te voorkomen</li>
        <li><strong>Automatiseren</strong> — schakel over op automatische software om toekomstige boetes te voorkomen</li>
      </ul>

      <InfoBox type="tip" title="Voorkom is Beter dan Genezen">
        <p className="mt-2">
          De kosten van boetes zijn vele malen hoger dan de kosten van goede software. 
          <Link to="/" className="text-primary hover:underline ml-1">APEX Tracker</Link> kost vanaf €14,99/voertuig/maand — 
          minder dan één enkele boete voor een vergeten rit.
        </p>
      </InfoBox>
    </ArticleLayout>
  );
};

export default TaxiBoetesBelgieArticle;
