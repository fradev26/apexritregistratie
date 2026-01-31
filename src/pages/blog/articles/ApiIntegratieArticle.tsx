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
        willen integreren in hun taxisoftware. We behandelen de architectuur, authenticatie, 
        dataformaten, foutafhandeling en best practices voor een productie-waardige implementatie.
      </p>

      <section id="wat-is-api">
        <h2>Wat is de Chiron API?</h2>
        
        <p>
          De Chiron API is de technische interface waarmee externe software communiceert met het 
          Chiron-registratiesysteem van de Vlaamse overheid. Via deze API versturen taxibedrijven 
          (of hun software) ritgegevens en ontvangen ze bevestigingen.
        </p>

        <h3>Technische Specificaties</h3>
        
        <ul>
          <li><strong>Protocol</strong>: REST over HTTPS (TLS 1.2+)</li>
          <li><strong>Authenticatie</strong>: OAuth 2.0 Client Credentials Flow</li>
          <li><strong>Data formaat</strong>: JSON (UTF-8)</li>
          <li><strong>Omgevingen</strong>: Acceptatie (test) en Productie</li>
          <li><strong>Rate limiting</strong>: Ja, specifieke limieten per exploitant</li>
          <li><strong>Timeout</strong>: 30 seconden aanbevolen</li>
        </ul>

        <h3>Authenticatie: OAuth 2.0 Client Credentials</h3>
        
        <p>
          De API gebruikt OAuth 2.0 met de Client Credentials grant type. U ontvangt van de 
          Vlaamse overheid een <code>client_id</code> en <code>client_secret</code>, waarmee u 
          access tokens aanvraagt.
        </p>
        
        <pre><code>{`POST /oauth/token
Host: auth.chiron.vlaanderen.be
Content-Type: application/x-www-form-urlencoded

grant_type=client_credentials
&client_id=uw_client_id
&client_secret=uw_client_secret
&scope=ritten.write`}</code></pre>

        <p>
          <strong>Response:</strong>
        </p>
        
        <pre><code>{`{
  "access_token": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "Bearer",
  "expires_in": 3600,
  "scope": "ritten.write"
}`}</code></pre>

        <h3>Token Management</h3>
        
        <p>
          <strong>Belangrijke richtlijnen:</strong>
        </p>
        
        <ul>
          <li>Cache het access token — vraag niet bij elke request een nieuw token aan</li>
          <li>Refresh het token 5 minuten vóór expiratie</li>
          <li>Implementeer retry-logica voor token-fouten (401)</li>
          <li>Bewaar credentials versleuteld (nooit in plaintext of in code)</li>
        </ul>
      </section>

      <ArticleCTA variant="minimal" />

      <section id="chiron-api">
        <h2>Ritregistratie Endpoint</h2>

        <h3>Verplichte en Optionele Velden</h3>
        
        <p>Een ritregistratie bevat de volgende velden:</p>
        
        <table className="w-full border-collapse my-6">
          <thead>
            <tr className="border-b">
              <th className="text-left py-2">Veld</th>
              <th className="text-left py-2">Type</th>
              <th className="text-left py-2">Verplicht</th>
              <th className="text-left py-2">Beschrijving</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="py-2"><code>ritnummer</code></td>
              <td className="py-2">string</td>
              <td className="py-2">Ja</td>
              <td className="py-2">Unieke identifier (uw systeem)</td>
            </tr>
            <tr className="border-b">
              <td className="py-2"><code>startTijd</code></td>
              <td className="py-2">ISO 8601</td>
              <td className="py-2">Ja</td>
              <td className="py-2">Starttijdstip met timezone</td>
            </tr>
            <tr className="border-b">
              <td className="py-2"><code>eindTijd</code></td>
              <td className="py-2">ISO 8601</td>
              <td className="py-2">Ja</td>
              <td className="py-2">Eindtijdstip met timezone</td>
            </tr>
            <tr className="border-b">
              <td className="py-2"><code>startLocatie</code></td>
              <td className="py-2">object</td>
              <td className="py-2">Ja</td>
              <td className="py-2">lat/lng coördinaten</td>
            </tr>
            <tr className="border-b">
              <td className="py-2"><code>eindLocatie</code></td>
              <td className="py-2">object</td>
              <td className="py-2">Ja</td>
              <td className="py-2">lat/lng coördinaten</td>
            </tr>
            <tr className="border-b">
              <td className="py-2"><code>voertuig</code></td>
              <td className="py-2">string</td>
              <td className="py-2">Ja</td>
              <td className="py-2">Nummerplaat (formaat: X-XXX-XXX)</td>
            </tr>
            <tr className="border-b">
              <td className="py-2"><code>chauffeur</code></td>
              <td className="py-2">string</td>
              <td className="py-2">Ja</td>
              <td className="py-2">Bestuurderspasnummer</td>
            </tr>
            <tr className="border-b">
              <td className="py-2"><code>prijs</code></td>
              <td className="py-2">number</td>
              <td className="py-2">Afhankelijk</td>
              <td className="py-2">Ritbedrag in EUR (2 decimalen)</td>
            </tr>
          </tbody>
        </table>

        <h3>Voorbeeld Request</h3>
        
        <pre><code>{`POST /api/v1/ritten
Host: api.chiron.vlaanderen.be
Authorization: Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json

{
  "ritnummer": "APEX-2024-0012345",
  "startTijd": "2024-01-15T08:30:00+01:00",
  "eindTijd": "2024-01-15T08:47:23+01:00",
  "startLocatie": {
    "latitude": 51.054342,
    "longitude": 3.717424
  },
  "eindLocatie": {
    "latitude": 51.036512,
    "longitude": 3.710487
  },
  "voertuig": "1-ABC-123",
  "chauffeur": "BP-12345678",
  "prijs": 27.50
}`}</code></pre>

        <h3>Success Response (200 OK)</h3>
        
        <pre><code>{`{
  "status": "accepted",
  "correlationId": "chiron-uuid-1234-5678-90ab",
  "timestamp": "2024-01-15T08:47:25+01:00",
  "ritnummer": "APEX-2024-0012345"
}`}</code></pre>
      </section>

      <section id="implementatie">
        <h2>Implementatie Stappen</h2>

        <h3>Stap 1: API Credentials Aanvragen</h3>
        
        <p>
          Vraag uw API credentials aan via het Chiron-portaal van de Vlaamse overheid. 
          U ontvangt aparte credentials voor de test- en productieomgeving.
        </p>
        
        <ul>
          <li><strong>Testomgeving</strong>: voor ontwikkeling en integratie-tests</li>
          <li><strong>Productieomgeving</strong>: voor echte ritregistraties</li>
        </ul>

        <h3>Stap 2: Testomgeving Implementeren</h3>
        
        <p>
          Begin altijd met de testomgeving. Hier kunt u:
        </p>
        
        <ul>
          <li>Authenticatie-flow testen</li>
          <li>Requests versturen zonder officiële registratie</li>
          <li>Edge cases en foutscenario's verifiëren</li>
          <li>Prestaties en timeouts evalueren</li>
        </ul>

        <h3>Stap 3: Robuuste Token Management</h3>
        
        <pre><code>{`class ChironTokenManager {
  private token: string | null = null;
  private expiresAt: Date | null = null;

  async getToken(): Promise<string> {
    // Refresh 5 minuten voor expiratie
    if (this.token && this.expiresAt && 
        this.expiresAt > new Date(Date.now() + 5 * 60 * 1000)) {
      return this.token;
    }
    
    const response = await fetch('/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: process.env.CHIRON_CLIENT_ID,
        client_secret: process.env.CHIRON_CLIENT_SECRET,
      }),
    });
    
    const data = await response.json();
    this.token = data.access_token;
    this.expiresAt = new Date(Date.now() + data.expires_in * 1000);
    
    return this.token;
  }
}`}</code></pre>

        <h3>Stap 4: Validatie Vóór Verzending</h3>
        
        <p>
          Valideer alle gegevens lokaal voordat u ze naar de API stuurt. Dit voorkomt 
          onnodige 400-fouten en vermindert latency.
        </p>
        
        <ul>
          <li>Ritnummer: uniek, max 50 karakters</li>
          <li>Tijdstippen: valid ISO 8601, startTijd &lt; eindTijd</li>
          <li>Coördinaten: geldig bereik (-90 tot 90, -180 tot 180)</li>
          <li>Nummerplaat: Belgisch formaat valideren</li>
          <li>Bestuurderspas: geldig formaat, actieve pas</li>
        </ul>

        <h3>Stap 5: Productie Migratie</h3>
        
        <p>
          Na succesvolle tests in de acceptatieomgeving:
        </p>
        
        <ol>
          <li>Configureer productie-endpoints en -credentials</li>
          <li>Voer een beperkte pilottest uit (enkele ritten)</li>
          <li>Monitor de eerste dagen intensief op fouten</li>
          <li>Rol geleidelijk uit naar alle voertuigen</li>
        </ol>
      </section>

      <section id="foutafhandeling">
        <h2>Foutafhandeling en Retry-Logica</h2>
        
        <p>
          Robuuste foutafhandeling is cruciaal voor productie-systemen.
        </p>

        <h3>HTTP Statuscodes</h3>
        
        <table className="w-full border-collapse my-6">
          <thead>
            <tr className="border-b">
              <th className="text-left py-2">Code</th>
              <th className="text-left py-2">Betekenis</th>
              <th className="text-left py-2">Actie</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="py-2">200</td>
              <td className="py-2">Succes</td>
              <td className="py-2">Rit geregistreerd, correlationId opslaan</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">400</td>
              <td className="py-2">Ongeldige data</td>
              <td className="py-2">Validatie-error, corrigeer en retry</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">401</td>
              <td className="py-2">Unauthorized</td>
              <td className="py-2">Token verlopen, refresh en retry</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">403</td>
              <td className="py-2">Forbidden</td>
              <td className="py-2">Geen rechten, controleer credentials</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">429</td>
              <td className="py-2">Rate limit</td>
              <td className="py-2">Te veel requests, wacht en retry</td>
            </tr>
            <tr className="border-b">
              <td className="py-2">500-503</td>
              <td className="py-2">Server error</td>
              <td className="py-2">Tijdelijk probleem, exponential backoff</td>
            </tr>
          </tbody>
        </table>

        <h3>Exponential Backoff Implementatie</h3>
        
        <pre><code>{`async function sendWithRetry(
  request: RitRequest, 
  maxRetries = 5
): Promise<RitResponse> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await sendToChiron(request);
      return response;
    } catch (error) {
      if (error.status >= 400 && error.status < 500 
          && error.status !== 429) {
        // Client errors (behalve rate limit): niet retryable
        throw error;
      }
      
      // Exponential backoff: 1s, 2s, 4s, 8s, 16s
      const delay = Math.pow(2, attempt) * 1000;
      await sleep(delay);
    }
  }
  throw new Error('Max retries exceeded');
}`}</code></pre>

        <h3>Offline Queue</h3>
        
        <p>
          Voor situaties zonder internetverbinding of bij API-storingen:
        </p>
        
        <ul>
          <li>Sla ritten op in een lokale queue (database of file)</li>
          <li>Markeer ze als "pending sync"</li>
          <li>Een achtergrondproces verwerkt de queue periodiek</li>
          <li>Na succesvolle sync: markeer als "synced"</li>
          <li>Bewaar ritten minimaal 72 uur in de queue</li>
        </ul>
      </section>

      <ArticleCTA variant="default" />

      <section id="best-practices">
        <h2>Best Practices en Troubleshooting</h2>

        <h3>Logging en Monitoring</h3>
        
        <ul>
          <li>Log alle API-requests en -responses (sanitized, zonder credentials)</li>
          <li>Bewaar logs minimaal 30 dagen voor debugging</li>
          <li>Stel alerts in voor: hoge error rates, lange response times, sync-achterstanden</li>
          <li>Monitor queue-grootte: groeiende queue = probleem</li>
        </ul>

        <h3>Security Best Practices</h3>
        
        <ul>
          <li>Bewaar credentials in environment variables of een secrets manager</li>
          <li>Nooit credentials in code of version control</li>
          <li>Roteer credentials periodiek</li>
          <li>Gebruik alleen HTTPS, verifieer SSL-certificaten</li>
          <li>Implementeer rate limiting aan uw kant om overschrijding te voorkomen</li>
        </ul>

        <h3>Veelvoorkomende Problemen en Oplossingen</h3>
        
        <ul>
          <li>
            <strong>"401 Unauthorized" na korte tijd</strong>: Token niet gecached, 
            refresh-logica defect
          </li>
          <li>
            <strong>Ritten niet vindbaar in Chiron</strong>: Controleer of productie-credentials 
            worden gebruikt (niet test)
          </li>
          <li>
            <strong>Hoge latency</strong>: Netwerkconfiguratie, DNS-resolutie, 
            overbelaste server
          </li>
          <li>
            <strong>Dubbele registraties</strong>: Ritnummer niet uniek, retry-logica 
            niet idempotent
          </li>
        </ul>

        <h3>Testing Strategie</h3>
        
        <ul>
          <li>
            <strong>Unit tests</strong>: Validatie-logica, token management
          </li>
          <li>
            <strong>Integration tests</strong>: Tegen testomgeving, volledige flow
          </li>
          <li>
            <strong>Chaos testing</strong>: Simuleer netwerk-fouten, timeouts, 
            offline-scenario's
          </li>
          <li>
            <strong>Load testing</strong>: Verifieer gedrag bij piekbelasting
          </li>
        </ul>
        
        <p>
          Voor meer informatie over de Chiron-wetgeving, zie ons artikel 
          <Link to="/blog/chiron-wetgeving-belgie-2024">Chiron Wetgeving België</Link>.
        </p>
      </section>
    </ArticleLayout>
  );
};

export default ApiIntegratieArticle;