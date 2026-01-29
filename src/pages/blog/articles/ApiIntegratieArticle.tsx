import { Link } from "react-router-dom";
import ArticleLayout from "@/components/blog/ArticleLayout";
import ArticleCTA from "@/components/blog/ArticleCTA";
import TableOfContents from "@/components/blog/TableOfContents";

const ApiIntegratieArticle = () => {
  const tocItems = [
    { id: "wat-is-api", titleKey: "blog.articles.apiIntegratie.toc.whatIsApi" },
    { id: "chiron-api", titleKey: "blog.articles.apiIntegratie.toc.chironApi" },
    { id: "implementatie", titleKey: "blog.articles.apiIntegratie.toc.implementation" },
    { id: "foutafhandeling", titleKey: "blog.articles.apiIntegratie.toc.errorHandling" },
    { id: "best-practices", titleKey: "blog.articles.apiIntegratie.toc.bestPractices" },
  ];

  return (
    <ArticleLayout
      slug="chiron-api-integratie-gids"
      titleKey="blog.articles.apiIntegratie.title"
      descriptionKey="blog.articles.apiIntegratie.description"
      category="Technisch"
      categoryColor="outline"
      readingTime={10}
      publishDate="2024-02-05"
      modifiedDate="2024-12-01"
      keywords={[
        "chiron api integratie",
        "chiron api koppeling",
        "chiron api documentatie",
        "taxi api belgie",
        "chiron developer guide"
      ]}
    >
      <TableOfContents items={tocItems} />

      <p>
        Deze technische gids is bedoeld voor developers en IT-professionals die de Chiron API 
        willen integreren in hun taxisoftware. We behandelen de basisconcepten, implementatiedetails 
        en best practices voor een succesvolle koppeling.
      </p>

      <section id="wat-is-api">
        <h2>Wat is de Chiron API?</h2>
        
        <p>
          De Chiron API is de technische interface waarmee software kan communiceren met het 
          Chiron-registratiesysteem van de Vlaamse overheid. Via deze API worden ritgegevens 
          verstuurd en bevestigingen ontvangen.
        </p>
        
        <h3>API Specificaties</h3>
        
        <ul>
          <li><strong>Protocol</strong>: REST over HTTPS</li>
          <li><strong>Authenticatie</strong>: OAuth 2.0 (Client Credentials)</li>
          <li><strong>Data formaat</strong>: JSON</li>
          <li><strong>Endpoints</strong>: Productie en Testomgeving beschikbaar</li>
        </ul>
        
        <h3>Authenticatie Flow</h3>
        
        <p>
          De API gebruikt OAuth 2.0 met client credentials. U ontvangt een <code>client_id</code> en 
          <code>client_secret</code> van de Vlaamse overheid, waarmee u een access token kunt aanvragen.
        </p>
        
        <pre><code>{`POST /oauth/token
Content-Type: application/x-www-form-urlencoded

grant_type=client_credentials
&client_id=uw_client_id
&client_secret=uw_client_secret`}</code></pre>
      </section>

      <ArticleCTA variant="minimal" />

      <section id="chiron-api">
        <h2>De Chiron Rit Registratie</h2>
        
        <h3>Verplichte Velden</h3>
        
        <p>Een ritregistratie moet de volgende gegevens bevatten:</p>
        
        <ul>
          <li><strong>ritnummer</strong>: uniek ID van de rit</li>
          <li><strong>startTijd</strong>: ISO 8601 timestamp</li>
          <li><strong>eindTijd</strong>: ISO 8601 timestamp</li>
          <li><strong>startLocatie</strong>: GPS-coördinaten (lat/lng)</li>
          <li><strong>eindLocatie</strong>: GPS-coördinaten (lat/lng)</li>
          <li><strong>voertuig</strong>: nummerplaat</li>
          <li><strong>chauffeur</strong>: bestuurderspasnummer</li>
          <li><strong>prijs</strong>: ritbedrag (optioneel bij sommige vervoertypen)</li>
        </ul>
        
        <h3>Voorbeeld Request</h3>
        
        <pre><code>{`POST /api/v1/ritten
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "ritnummer": "RIT-2024-001234",
  "startTijd": "2024-01-15T08:30:00+01:00",
  "eindTijd": "2024-01-15T08:45:00+01:00",
  "startLocatie": {
    "latitude": 51.0543,
    "longitude": 3.7174
  },
  "eindLocatie": {
    "latitude": 51.0365,
    "longitude": 3.7104
  },
  "voertuig": "1-ABC-123",
  "chauffeur": "BP-12345678",
  "prijs": 25.50
}`}</code></pre>
      </section>

      <section id="implementatie">
        <h2>Implementatie Stappen</h2>
        
        <h3>Stap 1: Credentials Aanvragen</h3>
        <p>
          Vraag uw API credentials aan via het Chiron-portaal van de Vlaamse overheid. 
          U ontvangt zowel test- als productiecredentials.
        </p>
        
        <h3>Stap 2: Test Omgeving</h3>
        <p>
          Begin altijd met de testomgeving. Hier kunt u ritten versturen zonder dat ze 
          in het officiële systeem terechtkomen.
        </p>
        
        <h3>Stap 3: Token Management</h3>
        <p>
          Implementeer correcte token caching. Access tokens hebben een beperkte levensduur; 
          vraag niet bij elke request een nieuw token aan.
        </p>
        
        <h3>Stap 4: Validatie</h3>
        <p>
          Valideer alle gegevens vóór verzending. De API wijst ongeldige data af, 
          wat tot synchronisatieproblemen kan leiden.
        </p>
        
        <h3>Stap 5: Productie Migratie</h3>
        <p>
          Na succesvolle tests schakelt u over naar de productie-endpoint met uw 
          productiecredentials.
        </p>
      </section>

      <section id="foutafhandeling">
        <h2>Foutafhandeling</h2>
        
        <p>Robuuste foutafhandeling is cruciaal voor betrouwbare integratie:</p>
        
        <h3>HTTP Statuscodes</h3>
        
        <ul>
          <li><strong>200 OK</strong>: Rit succesvol geregistreerd</li>
          <li><strong>400 Bad Request</strong>: Ongeldige data (controleer velden)</li>
          <li><strong>401 Unauthorized</strong>: Token verlopen of ongeldig</li>
          <li><strong>429 Too Many Requests</strong>: Rate limit bereikt</li>
          <li><strong>500 Server Error</strong>: Chiron-systeem tijdelijk onbeschikbaar</li>
        </ul>
        
        <h3>Retry Logica</h3>
        
        <p>
          Implementeer exponential backoff voor tijdelijke fouten (5xx). 
          Wacht 1s, 2s, 4s, 8s, etc. tussen pogingen.
        </p>
        
        <h3>Offline Queue</h3>
        
        <p>
          Sla ritten lokaal op wanneer de API niet bereikbaar is. 
          Synchroniseer automatisch zodra de verbinding hersteld is.
        </p>
      </section>

      <ArticleCTA variant="default" />

      <section id="best-practices">
        <h2>Best Practices</h2>
        
        <ul>
          <li><strong>Logging</strong>: Log alle API-interacties voor debugging</li>
          <li><strong>Monitoring</strong>: Alert bij herhaalde fouten of timeouts</li>
          <li><strong>Idempotentie</strong>: Gebruik unieke ritnummers om duplicaten te voorkomen</li>
          <li><strong>Beveiliging</strong>: Sla credentials versleuteld op</li>
          <li><strong>Testing</strong>: Test regelmatig de volledige flow</li>
        </ul>
        
        <h3>Waarom APEX Tracker Gebruiken?</h3>
        
        <p>
          Het zelf implementeren van een Chiron-integratie is complex en tijdrovend. 
          APEX Tracker biedt een kant-en-klare oplossing met:
        </p>
        
        <ul>
          <li>Volledige Chiron API-integratie</li>
          <li>Automatische retry en queue-mechanismen</li>
          <li>Offline-ondersteuning</li>
          <li>Monitoring en alerting</li>
          <li>Regelmatige updates bij API-wijzigingen</li>
        </ul>
        
        <p>
          Lees meer op onze <Link to="/chiron-koppeling">Chiron Koppeling pagina</Link> of 
          bekijk de technische details op <Link to="/chiron-api-uitleg">Chiron API Uitleg</Link>.
        </p>
      </section>
    </ArticleLayout>
  );
};

export default ApiIntegratieArticle;
