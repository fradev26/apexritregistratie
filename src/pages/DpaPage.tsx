import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import apexLogo from "@/assets/apex-logo.png";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, WebPageSchema } from "@/components/seo/JsonLd";

const DpaPage = () => {
  return (
    <div className="min-h-screen bg-background">
      {/* SEO */}
      <PageSEO
        title="Verwerkersovereenkomst (DPA) | APEX Tracker"
        description="Data Processing Agreement conform AVG artikel 28. Verwerking van persoonsgegevens door APEX Tracker. GDPR-compliant gegevensverwerking."
        canonical="/verwerkersovereenkomst"
        type="article"
      />
      <BreadcrumbSchema
        items={[
          { name: 'Home', url: 'https://apextracker.be' },
          { name: 'Verwerkersovereenkomst', url: 'https://apextracker.be/verwerkersovereenkomst' },
        ]}
      />
      <WebPageSchema
        name="Verwerkersovereenkomst APEX Tracker"
        description="Data Processing Agreement conform AVG artikel 28"
        url="https://apextracker.be/verwerkersovereenkomst"
      />
      {/* Header */}
      <header className="border-b border-border/50 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <img src={apexLogo} alt="APEX Tracker" className="h-8 w-8" />
            <span className="text-xl font-bold text-primary">APEX Tracker</span>
          </Link>
          <Button variant="ghost" asChild>
            <Link to="/" className="gap-2">
              <ArrowLeft className="w-4 h-4" />
              Terug
            </Link>
          </Button>
        </div>
      </header>

      {/* Content */}
      <main className="px-6 py-12">
        <article className="max-w-4xl mx-auto prose prose-invert prose-headings:text-foreground prose-p:text-muted-foreground prose-li:text-muted-foreground prose-strong:text-foreground">
          <h1 className="text-3xl font-bold text-foreground mb-8">Verwerkersovereenkomst (DPA)</h1>
          
          <p className="text-sm text-muted-foreground mb-4">
            Laatst bijgewerkt: {new Date().toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' })}
          </p>

          <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 mb-8">
            <p className="text-sm text-foreground mb-0">
              <strong>Data Processing Agreement (DPA)</strong> conform artikel 28 van de Algemene Verordening 
              Gegevensbescherming (AVG/GDPR - Verordening (EU) 2016/679)
            </p>
          </div>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">1. Partijen</h2>
            <p>Deze Verwerkersovereenkomst wordt aangegaan tussen:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>De Verwerkingsverantwoordelijke ("Klant"):</strong> Het taxibedrijf dat een abonnement heeft afgesloten bij APEX Tracker</li>
              <li><strong>De Verwerker ("APEX Tracker"):</strong> APEX Tracker, aanbieder van ritregistratie- en Chiron-compliance software</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">2. Voorwerp van de Verwerking</h2>
            
            <h3 className="text-lg font-medium text-foreground mb-3">2.1 Aard en Doel</h3>
            <p>APEX Tracker verwerkt persoonsgegevens uitsluitend om de volgende diensten te leveren:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Automatische ritregistratie en GPS-tracking</li>
              <li>Synchronisatie van ritgegevens met het Chiron-platform (Vlaamse overheid)</li>
              <li>Voertuig- en personeelsbeheer</li>
              <li>Facturatie en abonnementsbeheer</li>
            </ul>

            <h3 className="text-lg font-medium text-foreground mb-3 mt-6">2.2 Categorieën Betrokkenen</h3>
            <ul className="list-disc pl-6 space-y-2">
              <li>Chauffeurs van het taxibedrijf</li>
              <li>Managers en administratieve medewerkers</li>
              <li>Contactpersonen van het bedrijf</li>
            </ul>

            <h3 className="text-lg font-medium text-foreground mb-3 mt-6">2.3 Categorieën Persoonsgegevens</h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left p-3 text-foreground">Categorie</th>
                    <th className="text-left p-3 text-foreground">Gegevens</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-border/50">
                    <td className="p-3 font-medium">Identificatiegegevens</td>
                    <td className="p-3">Naam, e-mailadres, telefoonnummer</td>
                  </tr>
                  <tr className="border-b border-border/50">
                    <td className="p-3 font-medium">Professionele gegevens</td>
                    <td className="p-3">Bestuurderspasnummer, geboortedatum</td>
                  </tr>
                  <tr className="border-b border-border/50">
                    <td className="p-3 font-medium">Locatiegegevens</td>
                    <td className="p-3">GPS-coördinaten (start/einde rit)</td>
                  </tr>
                  <tr className="border-b border-border/50">
                    <td className="p-3 font-medium">Voertuiggegevens</td>
                    <td className="p-3">Nummerplaat, merk, model</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-medium">Ritgegevens</td>
                    <td className="p-3">Starttijd, eindtijd, afstand, kostprijs</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">3. Verplichtingen van de Verwerker</h2>
            <p>APEX Tracker verbindt zich ertoe:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Persoonsgegevens <strong>uitsluitend te verwerken op basis van gedocumenteerde instructies</strong> van de Verwerkingsverantwoordelijke</li>
              <li>Passende <strong>technische en organisatorische maatregelen</strong> te nemen om een beveiligingsniveau te waarborgen dat past bij het risico</li>
              <li>Te waarborgen dat <strong>medewerkers die toegang hebben</strong> tot persoonsgegevens gebonden zijn aan vertrouwelijkheidsverplichtingen</li>
              <li>Geen beroep te doen op <strong>subverwerkers</strong> zonder voorafgaande schriftelijke toestemming van de Verwerkingsverantwoordelijke</li>
              <li>De Verwerkingsverantwoordelijke <strong>bij te staan</strong> bij het nakomen van diens verplichtingen inzake verzoeken van betrokkenen</li>
              <li>De Verwerkingsverantwoordelijke bij te staan bij <strong>gegevensbeschermingseffectbeoordelingen</strong> indien noodzakelijk</li>
              <li>Na afloop van de verwerkingsdiensten alle persoonsgegevens te <strong>wissen of terug te bezorgen</strong>, naar keuze van de Verwerkingsverantwoordelijke</li>
              <li>De Verwerkingsverantwoordelijke alle informatie ter beschikking te stellen die nodig is om <strong>naleving aan te tonen</strong></li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">4. Subverwerkers</h2>
            <p>APEX Tracker maakt gebruik van de volgende subverwerkers:</p>
            
            <div className="overflow-x-auto mt-4">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left p-3 text-foreground">Subverwerker</th>
                    <th className="text-left p-3 text-foreground">Dienst</th>
                    <th className="text-left p-3 text-foreground">Locatie</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-border/50">
                    <td className="p-3">Supabase Inc.</td>
                    <td className="p-3">Database & Authentication hosting</td>
                    <td className="p-3">EU (Frankfurt)</td>
                  </tr>
                  <tr className="border-b border-border/50">
                    <td className="p-3">Stripe Payments Europe</td>
                    <td className="p-3">Betalingsverwerking</td>
                    <td className="p-3">Ierland (EU)</td>
                  </tr>
                  <tr className="border-b border-border/50">
                    <td className="p-3">Resend</td>
                    <td className="p-3">Transactionele e-mails</td>
                    <td className="p-3">EU</td>
                  </tr>
                  <tr>
                    <td className="p-3">Chiron (Vlaamse Overheid)</td>
                    <td className="p-3">Ritregistratie-API</td>
                    <td className="p-3">België</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="mt-4">
              Wijzigingen in de lijst van subverwerkers worden minimaal 30 dagen vooraf aangekondigd. 
              De Verwerkingsverantwoordelijke kan bezwaar maken tegen nieuwe subverwerkers.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">5. Beveiligingsmaatregelen</h2>
            <p>APEX Tracker implementeert de volgende beveiligingsmaatregelen:</p>
            
            <h3 className="text-lg font-medium text-foreground mb-3 mt-4">Technische Maatregelen</h3>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Encryptie in transit:</strong> TLS 1.3 voor alle communicatie</li>
              <li><strong>Encryptie at rest:</strong> AES-256 voor opgeslagen gegevens</li>
              <li><strong>Toegangscontrole:</strong> Role-Based Access Control (RBAC)</li>
              <li><strong>Authenticatie:</strong> Secure password hashing, sessie-timeout</li>
              <li><strong>Monitoring:</strong> Real-time logging en anomaliedetectie</li>
              <li><strong>Back-ups:</strong> Dagelijkse versleutelde back-ups (30 dagen retentie)</li>
            </ul>

            <h3 className="text-lg font-medium text-foreground mb-3 mt-6">Organisatorische Maatregelen</h3>
            <ul className="list-disc pl-6 space-y-2">
              <li>Geheimhoudingsverklaringen voor alle medewerkers</li>
              <li>Regelmatige security awareness trainingen</li>
              <li>Beperkte toegang op need-to-know basis</li>
              <li>Incident response procedures</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">6. Datalekken</h2>
            <p>
              In geval van een inbreuk op de beveiliging van persoonsgegevens (datalek) zal APEX Tracker:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>De Verwerkingsverantwoordelijke <strong>binnen 24 uur</strong> na ontdekking informeren</li>
              <li>Alle relevante informatie verstrekken voor de melding aan de toezichthouder en betrokkenen</li>
              <li>Maatregelen nemen om de gevolgen van het datalek te beperken</li>
              <li>Volledige medewerking verlenen aan eventueel onderzoek</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">7. Rechten van Betrokkenen</h2>
            <p>
              APEX Tracker assisteert de Verwerkingsverantwoordelijke bij het afhandelen van verzoeken van betrokkenen, 
              waaronder:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Recht van inzage</strong> (artikel 15 AVG)</li>
              <li><strong>Recht op rectificatie</strong> (artikel 16 AVG)</li>
              <li><strong>Recht op gegevenswissing</strong> (artikel 17 AVG)</li>
              <li><strong>Recht op beperking</strong> (artikel 18 AVG)</li>
              <li><strong>Recht op overdraagbaarheid</strong> (artikel 20 AVG)</li>
              <li><strong>Recht van bezwaar</strong> (artikel 21 AVG)</li>
            </ul>
            <p className="mt-4">
              Verzoeken worden binnen 5 werkdagen doorgestuurd naar de Verwerkingsverantwoordelijke of, 
              in overleg, rechtstreeks afgehandeld.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">8. Internationale Doorgifte</h2>
            <p>
              Persoonsgegevens worden <strong>niet doorgegeven buiten de Europese Economische Ruimte (EER)</strong>. 
              Alle subverwerkers zijn gevestigd in de EU of werken met EU-gehoste infrastructuur.
            </p>
            <p className="mt-4">
              Mocht doorgifte buiten de EER in de toekomst noodzakelijk zijn, dan worden passende waarborgen 
              getroffen conform hoofdstuk V van de AVG (bijvoorbeeld Standaard Contractbepalingen).
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">9. Bewaartermijnen</h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left p-3 text-foreground">Gegevenstype</th>
                    <th className="text-left p-3 text-foreground">Bewaartermijn</th>
                    <th className="text-left p-3 text-foreground">Grondslag</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-border/50">
                    <td className="p-3">Ritgegevens</td>
                    <td className="p-3">5 jaar</td>
                    <td className="p-3">Wettelijke verplichting (fiscaal)</td>
                  </tr>
                  <tr className="border-b border-border/50">
                    <td className="p-3">Accountgegevens</td>
                    <td className="p-3">Duur abonnement + 2 jaar</td>
                    <td className="p-3">Uitvoering overeenkomst</td>
                  </tr>
                  <tr className="border-b border-border/50">
                    <td className="p-3">Facturatiegegevens</td>
                    <td className="p-3">7 jaar</td>
                    <td className="p-3">Belgische boekhoudwetgeving</td>
                  </tr>
                  <tr>
                    <td className="p-3">Logs en audittrails</td>
                    <td className="p-3">1 jaar</td>
                    <td className="p-3">Beveiliging en compliance</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">10. Audits</h2>
            <p>
              De Verwerkingsverantwoordelijke heeft het recht om, maximaal eenmaal per jaar en met 30 dagen 
              vooraankondiging, een audit uit te voeren of te laten uitvoeren om de naleving van deze 
              Verwerkersovereenkomst te controleren.
            </p>
            <p className="mt-4">
              APEX Tracker stelt op verzoek certificeringen, auditrapporten en andere relevante documentatie 
              ter beschikking.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">11. Beëindiging</h2>
            <p>
              Bij beëindiging van het abonnement zal APEX Tracker, naar keuze van de Verwerkingsverantwoordelijke:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Alle persoonsgegevens <strong>wissen</strong> binnen 30 dagen, of</li>
              <li>Alle persoonsgegevens <strong>exporteren</strong> in een gangbaar, machineleesbaar formaat (CSV/JSON)</li>
            </ul>
            <p className="mt-4">
              Na export of wissing wordt schriftelijke bevestiging verstrekt.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">12. Aansprakelijkheid</h2>
            <p>
              Elke partij is aansprakelijk voor schade veroorzaakt door het niet naleven van de verplichtingen 
              onder deze Verwerkersovereenkomst of de AVG. De aansprakelijkheid is beperkt conform de 
              Algemene Voorwaarden van APEX Tracker.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">13. Toepasselijk Recht</h2>
            <p>
              Op deze Verwerkersovereenkomst is <strong>Belgisch recht</strong> van toepassing. 
              Geschillen worden voorgelegd aan de bevoegde rechtbanken van Brussel.
            </p>
          </section>

          <section className="mt-12 p-6 bg-primary/10 rounded-lg border border-primary/20">
            <h2 className="text-lg font-semibold text-foreground mb-2">📋 Download DPA</h2>
            <p className="text-muted-foreground mb-4">
              Heeft u een ondertekende versie van deze Verwerkersovereenkomst nodig? 
              Neem contact met ons op voor een PDF-versie.
            </p>
            <Button asChild>
              <Link to="/contact">Contact opnemen</Link>
            </Button>
          </section>

          <section className="mt-8 p-6 bg-muted/30 rounded-lg">
            <h2 className="text-lg font-semibold text-foreground mb-2">Vragen over gegevensverwerking?</h2>
            <p className="text-muted-foreground">
              Voor vragen over deze Verwerkersovereenkomst of de verwerking van persoonsgegevens 
              kunt u contact opnemen via{" "}
              <Link to="/contact" className="text-primary hover:underline">het contactformulier</Link>{" "}
              of per e-mail: privacy@apextracker.be.
            </p>
          </section>
        </article>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/50 px-6 py-8">
        <div className="max-w-4xl mx-auto text-center text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} APEX Tracker. Alle rechten voorbehouden.</p>
          <div className="flex justify-center gap-4 mt-4">
            <Link to="/algemene-voorwaarden" className="hover:text-primary transition-colors">
              Algemene Voorwaarden
            </Link>
            <Link to="/privacybeleid" className="hover:text-primary transition-colors">
              Privacybeleid
            </Link>
            <Link to="/verwerkersovereenkomst" className="hover:text-primary transition-colors font-medium text-primary">
              Verwerkersovereenkomst
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default DpaPage;
