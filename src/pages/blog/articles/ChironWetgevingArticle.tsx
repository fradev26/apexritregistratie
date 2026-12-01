import { WhatsAppLink } from "@/components/WhatsAppLink";
import { Link } from "react-router-dom";
import { Scale, FileText, AlertTriangle, Shield, CheckCircle } from "lucide-react";
import ArticleLayout from "@/components/blog/ArticleLayout";
import InfoBox from "@/components/blog/InfoBox";
import SectionHeader from "@/components/blog/SectionHeader";

const ChironWetgevingArticle = () => {
  const tocItems = [
    { id: "wat-is-chiron", titleKey: "blog.articles.chironWetgeving.toc.whatIs" },
    { id: "wettelijk-kader", titleKey: "blog.articles.chironWetgeving.toc.legalFramework" },
    { id: "verplichtingen", titleKey: "blog.articles.chironWetgeving.toc.obligations" },
    { id: "sancties", titleKey: "blog.articles.chironWetgeving.toc.sanctions" },
    { id: "oplossing", titleKey: "blog.articles.chironWetgeving.toc.solution" },
  ];

  const keyTakeaways = [
    "Chiron-registratie is wettelijk verplicht voor alle Vlaamse taxibedrijven sinds 2020",
    "Real-time registratie vereist: starttijd, locatie, eindtijd, locatie en ritprijs",
    "Het Taxidecreet vermeldt een geldboete van €26 tot €10.000 en/of gevangenisstraf",
    "Automatische registratiesoftware helpt ontbrekende registraties te beperken",
  ];

  return (
    <ArticleLayout
      slug="chiron-wetgeving-belgie-2024"
      titleKey="blog.articles.chironWetgeving.title"
      descriptionKey="blog.articles.chironWetgeving.description"
      category="Wetgeving"
      categoryColor="default"
      readingTime={8}
      publishDate="2024-01-15"
      modifiedDate="2024-12-01"
      keywords={[
        "chiron wetgeving belgie",
        "chiron ritregistratie verplicht",
        "taxi wetgeving vlaanderen",
        "chiron taxi software",
        "ibp decreet vlaanderen"
      ]}
      keyTakeaways={keyTakeaways}
      tocItems={tocItems}
    >
      <SectionHeader icon={Scale} title="Wat is Chiron en Waarom Bestaat Het?" id="wat-is-chiron" />
      
      <p>
        Chiron is het centrale digitale registratieplatform van de Vlaamse overheid voor alle vormen van 
        individueel bezoldigd personenvervoer (IBP). Het platform vervangt het oude papieren rittenboek 
        dat tot 2020 wettelijk verplicht was.
      </p>

      <InfoBox type="info" title="Doel van Chiron">
        De Vlaamse overheid wil de taxisector transparanter, veiliger en eerlijker maken. 
        Door elke rit digitaal te registreren kan zwartwerk worden bestreden en passagiersveiligheid 
        worden gewaarborgd.
      </InfoBox>
      
      <h3>Welke Gegevens Worden Geregistreerd?</h3>
      
      <p>
        Voor elke rit moeten de volgende gegevens worden doorgestuurd naar het overheidsplatform:
      </p>
      
      <ul>
        <li><strong>Starttijdstip en -locatie</strong>: exact moment en GPS-coördinaten</li>
        <li><strong>Eindtijdstip en -locatie</strong>: exact moment en GPS-coördinaten</li>
        <li><strong>Voertuigidentificatie</strong>: nummerplaat van het voertuig</li>
        <li><strong>Chauffeuridentificatie</strong>: uniek bestuurderspasnummer</li>
        <li><strong>Ritprijs</strong>: het gefactureerde bedrag</li>
      </ul>

      <SectionHeader icon={FileText} title="Het Wettelijk Kader: Decreet van 29 maart 2019" id="wettelijk-kader" />
      
      <p>
        De wettelijke basis voor Chiron is het <strong>Decreet betreffende het individueel bezoldigd 
        personenvervoer</strong>, goedgekeurd door het Vlaams Parlement op 29 maart 2019.
      </p>

      <InfoBox type="important" title="Artikel 31 §3 van het decreet">
        De vergunninghouder bezorgt de ritgegevens aan de gegevensbank bij de reservatie, bij de start en bij het einde van de rit.
      </InfoBox>

      <h3>Belangrijke Datums</h3>
      
      <ul>
        <li><strong>29 maart 2019</strong>: Decreet goedgekeurd</li>
        <li><strong>1 januari 2020</strong>: Inwerkingtreding nieuwe regelgeving</li>
        <li><strong>1 juli 2020</strong>: Volledige handhaving gestart</li>
        <li><strong>2024</strong>: Aanscherping handhavingsbeleid</li>
      </ul>

      <h3>Wie Valt Onder de Chiron-Verplichting?</h3>
      
      <p>
        De registratieplicht geldt voor <strong>alle vergunde exploitanten</strong>:
      </p>
      
      <ul>
        <li><strong>Taxidiensten</strong>: straattaxi's, standplaatstaxi's, luchthaven-taxi's</li>
        <li><strong>Openbaarvervoertaxi</strong>: vervoer in opdracht van De Lijn</li>
        <li><strong>Platformdiensten</strong>: Uber, Bolt (indien vergund)</li>
      </ul>

      <InfoBox type="warning">
        Ook als u slechts één voertuig exploiteert, bent u volledig onderworpen aan de Chiron-registratieplicht. 
        Er zijn geen uitzonderingen op basis van bedrijfsgrootte.
      </InfoBox>

      <SectionHeader icon={CheckCircle} title="Concrete Verplichtingen voor Exploitanten" id="verplichtingen" />
      
      <h3>1. Real-time Registratie Vereist</h3>
      
      <p>
        Ritten moeten <strong>op het moment van uitvoering</strong> worden geregistreerd, niet achteraf:
      </p>
      
      <ul>
        <li>Bij <strong>aanvang</strong>: starttijd en -locatie vastleggen</li>
        <li>Bij <strong>beëindiging</strong>: eindtijd, -locatie en prijs toevoegen</li>
        <li><strong>Synchronisatie</strong>: zo snel mogelijk naar Chiron versturen</li>
      </ul>

      <h3>2. Nauwkeurigheid van Gegevens</h3>
      
      <p>
        Alle geregistreerde gegevens moeten <strong>correct en verifieerbaar</strong> zijn. 
        De inspectie kan uw registraties vergelijken met andere databronnen.
      </p>

      <h3>3. Werkende API-Koppeling</h3>
      
      <p>
        Uw registratiesoftware moet correct gekoppeld zijn aan de Chiron API met geldige credentials. 
        Meer details in onze <Link to="/blog/chiron-api-integratie-gids" className="text-primary hover:underline">API integratiegids</Link>.
      </p>

      <SectionHeader icon={AlertTriangle} title="Sancties bij Niet-Naleving" id="sancties" />

      <InfoBox type="warning" title="Strafsanctie">
        Een inbreuk op het Taxidecreet of de uitvoeringsbesluiten kan door de politierechtbank worden bestraft met een geldboete van €26 tot €10.000 en/of een gevangenisstraf van 8 dagen tot 3 maanden.
      </InfoBox>
      <h3>Onmiddellijke inning en vergunningmaatregelen</h3>
      <p>Controleurs en politie kunnen, met instemming van de overtreder, ter plaatse een geldsom innen. De gemeente kan de vergunning schorsen of intrekken als de exploitatievoorwaarden niet worden nageleefd of gevraagde gegevens bij een controle niet worden voorgelegd.</p>
      <p>Inbreuken worden vastgesteld in een proces-verbaal. Een controleur kan de vergunning inhouden tot de inbreuk ophoudt.</p>
      <p>Bronnen: <a href="https://codex.vlaanderen.be/PrintDocument.ashx?id=1031682" target="_blank" rel="noreferrer">Taxidecreet</a> en <a href="https://codex.vlaanderen.be/PrintDocument.ashx?id=1038524" target="_blank" rel="noreferrer">besluit van 9 juni 2023</a>.</p>

      <SectionHeader icon={Shield} title="Praktische Oplossing: Automatische Registratie" id="oplossing" />
      
      <p>
        Automatische ritregistratiesoftware beperkt handmatige invoer en helpt ontbrekende registraties op te volgen.
      </p>

      <h3>Hoe Werkt Automatische Registratie?</h3>
      
      <ol>
        <li><strong>Chauffeur start de rit</strong>: één tik op de START-knop</li>
        <li><strong>GPS legt locatie vast</strong>: automatisch op de achtergrond</li>
        <li><strong>Gegevens synchroniseren</strong>: real-time naar Chiron API</li>
        <li><strong>Chauffeur beëindigt de rit</strong>: één tik op STOP</li>
      </ol>

      <InfoBox type="tip" title="Voordelen van automatisering">
        <ul className="list-disc pl-4 mt-2 space-y-1">
          <li>Eliminatie van menselijke fouten</li>
          <li>Real-time compliance</li>
          <li>Offline-functionaliteit met automatische sync</li>
          <li>Complete audit-trail voor controles</li>
        </ul>
      </InfoBox>

      <h3>Conclusie</h3>
      
      <p>
        De Chiron-wetgeving is een realiteit waar elk Vlaams taxibedrijf mee te maken heeft. 
        Met de juiste software is compliance eenvoudig en automatisch. Investeer in betrouwbare 
        ritregistratie en u hoeft zich nooit meer zorgen te maken over controles.
      </p>
      
      <p>
        Vragen over de wetgeving?{" "}
        <WhatsAppLink topic="question" className="text-primary hover:underline">Stuur ons een WhatsApp</WhatsAppLink>{" "}
        voor persoonlijk advies.
      </p>
    </ArticleLayout>
  );
};

export default ChironWetgevingArticle;
