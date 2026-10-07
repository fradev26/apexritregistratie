import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle, ClipboardCheck, Scale, Shield } from "lucide-react";
import ArticleLayout from "@/components/blog/ArticleLayout";
import InfoBox from "@/components/blog/InfoBox";
import SectionHeader from "@/components/blog/SectionHeader";

const TAX_DECREE_URL = "https://codex.vlaanderen.be/PrintDocument.ashx?id=1031682";
const EXECUTIVE_DECREE_URL = "https://codex.vlaanderen.be/PrintDocument.ashx?id=1038524";

const BoetesVermijdenArticle = () => {
  const tocItems = [
    { id: "overzicht-boetes", titleKey: "blog.articles.boetesVermijden.toc.overview" },
    { id: "veelvoorkomende-overtredingen", titleKey: "blog.articles.boetesVermijden.toc.commonViolations" },
    { id: "preventie", titleKey: "blog.articles.boetesVermijden.toc.prevention" },
    { id: "wat-bij-controle", titleKey: "blog.articles.boetesVermijden.toc.inspection" },
    { id: "oplossing", titleKey: "blog.articles.boetesVermijden.toc.solution" },
  ];
  const keyTakeaways = [
    "Ritgegevens moeten bij reservatie, start en einde aan de gegevensbank worden bezorgd",
    "Een inbreuk kan via de politierechtbank tot een strafsanctie leiden",
    "Een onmiddellijke inning is mogelijk met instemming van de overtreder",
    "Goede opvolging helpt ontbrekende of foutieve registraties beperken",
  ];

  return (
    <ArticleLayout slug="chiron-boetes-vermijden" titleKey="blog.articles.boetesVermijden.title" descriptionKey="blog.articles.boetesVermijden.description" category="Compliance" categoryColor="destructive" readingTime={7} publishDate="2024-01-25" modifiedDate="2026-10-07" keywords={["chiron boetes vermijden", "taxi boetes belgie", "chiron sancties taxi", "ritregistratie boetes"]} keyTakeaways={keyTakeaways} tocItems={tocItems}>
      <p>Wie ritgegevens correct en tijdig registreert, verkleint de kans op ontbrekende gegevens bij een controle. Hieronder staat wat de officiële Vlaamse regelgeving vermeldt en hoe u uw registratieproces kunt opvolgen.</p>

      <SectionHeader icon={Scale} title="Sancties volgens het Taxidecreet" id="overzicht-boetes" />
      <InfoBox type="warning" title="Strafsanctie">
        Een inbreuk op het Taxidecreet of de uitvoeringsbesluiten kan door de politierechtbank worden bestraft met een geldboete van €26 tot €10.000 en/of een gevangenisstraf van 8 dagen tot 3 maanden.
      </InfoBox>
      <h3>Onmiddellijke inning</h3>
      <p>Controleurs en politie kunnen, met instemming van de overtreder, ter plaatse een geldsom innen. Het toepasselijke bedrag volgt uit de officiële regeling.</p>
      <h3>Vergunningmaatregelen</h3>
      <p>De gemeente kan de vergunning voor een bepaalde tijd schorsen of intrekken als de exploitatievoorwaarden niet worden nageleefd of gevraagde gegevens bij een controle niet worden voorgelegd. Een controleur kan de vergunning inhouden tot de inbreuk ophoudt.</p>
      <p>Bronnen: <a href={TAX_DECREE_URL} target="_blank" rel="noreferrer">Taxidecreet</a> en <a href={EXECUTIVE_DECREE_URL} target="_blank" rel="noreferrer">besluit van 9 juni 2023</a>.</p>

      <SectionHeader icon={AlertTriangle} title="Registratiefouten om op te volgen" id="veelvoorkomende-overtredingen" />
      <ul>
        <li>Een reservatie, vertrek of aankomst die niet aan de gegevensbank is bezorgd</li>
        <li>Ontbrekende of onjuiste ritgegevens</li>
        <li>Een foutieve koppeling tussen rit, chauffeur en voertuig</li>
        <li>Afgewezen berichten die niet tijdig worden opgevolgd</li>
      </ul>

      <SectionHeader icon={ClipboardCheck} title="Preventiestrategie" id="preventie" />
      <h3>Dagelijks</h3>
      <ul><li>Controleer of elke rit gestart en beëindigd is</li><li>Volg afgewezen of wachtende berichten op</li><li>Controleer of chauffeur en voertuig correct gekoppeld zijn</li></ul>
      <h3>Periodiek</h3>
      <ul><li>Controleer documenten en toegangsgegevens</li><li>Bekijk openstaande registratieproblemen</li><li>Test de werkwijze met chauffeurs</li></ul>

      <SectionHeader icon={Shield} title="Wat te doen bij een controle?" id="wat-bij-controle" />
      <p>Inbreuken worden vastgesteld in een proces-verbaal. Bewaar uw registraties en bevestigingen en volg voor verdere stappen de procedure en termijn in de ontvangen kennisgeving.</p>
      <p>Lees ook onze <Link to="/blog/chiron-controle-voorbereiden">gids voor controles</Link>.</p>

      <SectionHeader icon={CheckCircle} title="Registratie beter opvolgen" id="oplossing" />
      <p>Automatische registratie, invoervalidatie, offline opslag en een duidelijke verzendstatus helpen ontbrekende registraties en invoerfouten te beperken. Ze nemen de wettelijke verantwoordelijkheid van de vergunninghouder niet weg.</p>
    </ArticleLayout>
  );
};
export default BoetesVermijdenArticle;
