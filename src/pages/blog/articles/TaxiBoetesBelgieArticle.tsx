import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle, Eye, FileCheck, Scale, Shield } from "lucide-react";
import ArticleLayout from "@/components/blog/ArticleLayout";
import InfoBox from "@/components/blog/InfoBox";
import SectionHeader from "@/components/blog/SectionHeader";

const TAX_DECREE_URL = "https://codex.vlaanderen.be/PrintDocument.ashx?id=1031682";
const EXECUTIVE_DECREE_URL = "https://codex.vlaanderen.be/PrintDocument.ashx?id=1038524";

const TaxiBoetesBelgieArticle = () => {
  const tocItems = [
    { id: "soorten-boetes", titleKey: "Wettelijke basis" },
    { id: "veelvoorkomende-redenen", titleKey: "Registratieplicht" },
    { id: "bedragen", titleKey: "Sancties" },
    { id: "controles", titleKey: "Proces-verbaal" },
    { id: "preventie", titleKey: "Preventie" },
    { id: "wat-als-boete", titleKey: "Na een vaststelling" },
  ];
  const keyTakeaways = [
    "Ritgegevens moeten bij reservatie, start en einde worden bezorgd",
    "De politierechtbank is bevoegd voor de strafsanctie",
    "Een onmiddellijke inning is mogelijk met instemming van de overtreder",
    "De gemeente kan een vergunning schorsen of intrekken",
  ];

  return (
    <ArticleLayout slug="taxi-boetes-belgie" titleKey="Taxi-sancties in België: wat zegt de officiële regelgeving?" descriptionKey="Feitelijk overzicht van de Vlaamse registratieplicht, strafsancties, onmiddellijke inning en mogelijke vergunningmaatregelen voor taxiexploitanten." category="Wetgeving" categoryColor="destructive" readingTime={6} publishDate="2025-01-30" modifiedDate="2026-10-07" keywords={["taxi boetes belgie", "taxi sancties vlaanderen", "chiron registratieplicht"]} keyTakeaways={keyTakeaways} tocItems={tocItems}>
      <p>De regels voor individueel bezoldigd personenvervoer staan in het Taxidecreet en de uitvoeringsbesluiten. Dit artikel beperkt zich tot de sancties en maatregelen die die officiële bronnen vermelden.</p>

      <SectionHeader icon={Scale} title="Wettelijke basis" id="soorten-boetes" />
      <p>De vergunninghouder bezorgt de ritgegevens aan de gegevensbank bij de reservatie, bij de start en bij het einde van de rit.</p>
      <p>Bronnen: <a href={TAX_DECREE_URL} target="_blank" rel="noreferrer">Taxidecreet</a> en <a href={EXECUTIVE_DECREE_URL} target="_blank" rel="noreferrer">besluit van 9 juni 2023</a>.</p>

      <SectionHeader icon={AlertTriangle} title="Wat moet worden geregistreerd?" id="veelvoorkomende-redenen" />
      <p>De registratieplicht omvat de wettelijk bepaalde ritgegevens op de drie momenten: reservatie, start en einde. De officiële <Link to="/chiron-ritregistratie">Chiron-uitleg</Link> beschrijft hoe die gegevens worden uitgewisseld.</p>

      <SectionHeader icon={FileCheck} title="Mogelijke sancties" id="bedragen" />
      <InfoBox type="warning" title="Politierechtbank">
        Een inbreuk op het Taxidecreet of de uitvoeringsbesluiten kan worden bestraft met een geldboete van €26 tot €10.000 en/of een gevangenisstraf van 8 dagen tot 3 maanden.
      </InfoBox>
      <p>Controleurs en politie kunnen, met instemming van de overtreder, ter plaatse een geldsom innen. De gemeente kan de vergunning schorsen of intrekken als de exploitatievoorwaarden niet worden nageleefd of gevraagde gegevens bij een controle niet worden voorgelegd.</p>

      <SectionHeader icon={Eye} title="Vaststelling in een proces-verbaal" id="controles" />
      <p>Inbreuken worden vastgesteld in een proces-verbaal. Een controleur kan de vergunning inhouden tot de inbreuk ophoudt.</p>

      <SectionHeader icon={Shield} title="Registratieproblemen beperken" id="preventie" />
      <ul><li>Controleer reservatie-, vertrek- en aankomstmeldingen</li><li>Volg afgewezen berichten op</li><li>Houd chauffeur-, voertuig- en vergunninggegevens actueel</li><li>Bewaar bevestigingen en auditgegevens</li></ul>

      <SectionHeader icon={CheckCircle} title="Na een vaststelling" id="wat-als-boete" />
      <p>Lees het proces-verbaal en de ontvangen kennisgeving zorgvuldig. Volg de daarin vermelde procedure en termijn en vraag juridisch advies wanneer dat nodig is.</p>
    </ArticleLayout>
  );
};
export default TaxiBoetesBelgieArticle;
