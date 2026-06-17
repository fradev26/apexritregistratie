import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import apexLogo from "@/assets/apex-logo.png";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, WebPageSchema } from "@/components/seo/JsonLd";

const TermsPage = () => {
  return (
    <div className="min-h-screen bg-background">
      {/* SEO */}
      <PageSEO
        title="Algemene Voorwaarden | APEX Tracker"
        description="Lees de algemene voorwaarden van APEX Tracker. Abonnementen, betalingen, verantwoordelijkheden en intellectueel eigendom."
        canonical="/algemene-voorwaarden"
        type="article"
      />
      <BreadcrumbSchema
        items={[
          { name: 'Home', url: 'https://apextracker.be' },
          { name: 'Algemene Voorwaarden', url: 'https://apextracker.be/algemene-voorwaarden' },
        ]}
      />
      <WebPageSchema
        name="Algemene Voorwaarden APEX Tracker"
        description="Algemene voorwaarden voor het gebruik van APEX Tracker diensten"
        url="https://apextracker.be/algemene-voorwaarden"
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
          <h1 className="text-3xl font-bold text-foreground mb-8">Algemene Voorwaarden</h1>
          
          <p className="text-sm text-muted-foreground mb-8">
            Laatst bijgewerkt: {new Date().toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' })}
          </p>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">1. Definities</h2>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>"APEX Tracker"</strong>: De SaaS-dienst voor automatische ritregistratie en Chiron-compliance, aangeboden door APEX Tracker.</li>
              <li><strong>"Klant"</strong>: De rechtspersoon of onderneming die een abonnement afsluit op de diensten van APEX Tracker.</li>
              <li><strong>"Gebruiker"</strong>: Elke persoon die toegang heeft tot het platform via een account.</li>
              <li><strong>"Diensten"</strong>: Alle functionaliteiten en services die via het APEX Tracker platform worden aangeboden.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">2. Toepassingsgebied</h2>
            <p>
              Deze Algemene Voorwaarden zijn van toepassing op alle overeenkomsten tussen APEX Tracker en de Klant 
              met betrekking tot het gebruik van de Diensten. Door registratie of gebruik van de Diensten aanvaardt 
              de Klant deze voorwaarden.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">3. Dienstverlening</h2>
            <p>APEX Tracker biedt de volgende diensten aan:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Automatische ritregistratie via GPS-tracking</li>
              <li>Realtime synchronisatie met het Chiron-platform</li>
              <li>Voertuig- en personeelsbeheer</li>
              <li>Compliance-rapportage en documentbeheer</li>
              <li>Manager- en chauffeur-dashboards</li>
            </ul>
            <p className="mt-4">
              APEX Tracker spant zich in om de Diensten 24/7 beschikbaar te stellen, maar garandeert geen 
              ononderbroken beschikbaarheid. Gepland onderhoud wordt vooraf aangekondigd.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">4. Gratis onboarding, Abonnementen en Betalingen</h2>
            <p className="mb-3">
              <strong>Gratis onboardingfase.</strong> Na registratie krijgt de Klant onbeperkte toegang tot het platform tijdens een gratis onboardingfase
              zonder vaste tijdslimiet. Tijdens deze fase worden geen betaalgegevens gevraagd en wordt geen factuur opgemaakt.
              De Klant kan op elk moment beslissen om de onboarding niet af te ronden, zonder enige financiële verplichting.
            </p>
            <p className="mb-3">
              <strong>Automatische activatie van het abonnement.</strong> Het abonnement wordt automatisch geactiveerd en factureerbaar
              vanaf het ogenblik dat de Chiron API-koppeling van de Klant succesvol in productie wordt opgeslagen.
              Vanaf dat moment wordt onmiddellijk een eerste factuur aangemaakt op basis van het gekozen plan,
              het aantal geregistreerde voertuigen en de gekozen facturatiecyclus (maandelijks of jaarlijks).
              De Klant erkent en aanvaardt dat deze activatie een bewuste handeling is.
            </p>
            <p>
              <strong>Facturatie.</strong> Na activatie betaalt de Klant een abonnementsbedrag op basis van het aantal geregistreerde voertuigen.
              Facturatie vindt plaats volgens de gekozen cyclus. Bij niet-tijdige betaling kan de toegang tot de Diensten worden
              opgeschort na een herinnering.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">5. Verantwoordelijkheden van de Klant</h2>
            <ul className="list-disc pl-6 space-y-2">
              <li>Het verstrekken van correcte bedrijfs- en contactgegevens</li>
              <li>Het zorgen voor geldige Chiron API-credentials</li>
              <li>Het up-to-date houden van voertuig- en chauffeurgegevens</li>
              <li>Het naleven van alle toepasselijke wet- en regelgeving</li>
              <li>Het beveiligen van gebruikersaccounts en wachtwoorden</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">6. Intellectueel Eigendom</h2>
            <p>
              Alle intellectuele eigendomsrechten met betrekking tot de Diensten, inclusief software, ontwerp en 
              documentatie, blijven eigendom van APEX Tracker. De Klant verkrijgt uitsluitend een beperkt, 
              niet-exclusief gebruiksrecht voor de duur van het abonnement.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">7. Aansprakelijkheid</h2>
            <p>
              APEX Tracker is niet aansprakelijk voor indirecte schade, gevolgschade, gederfde winst of gemiste 
              besparingen. De totale aansprakelijkheid is beperkt tot het bedrag dat de Klant in de voorafgaande 
              12 maanden aan abonnementsgelden heeft betaald.
            </p>
            <p className="mt-4">
              APEX Tracker is niet aansprakelijk voor problemen veroorzaakt door storingen bij derden, waaronder 
              het Chiron-platform of internetproviders.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">8. Privacy en Gegevensbescherming</h2>
            <p>
              De verwerking van persoonsgegevens geschiedt conform de Algemene Verordening Gegevensbescherming (AVG/GDPR) 
              en ons Privacybeleid. APEX Tracker treedt op als verwerker van persoonsgegevens in opdracht van de Klant.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">9. Pauzeren, Opzegging en Terugbetalingen</h2>
            <p className="mb-3">
              <strong>Pauzeren:</strong> de Klant kan zijn abonnement op elk moment zelf pauzeren voor 1, 2 of 3 maanden vanuit het dashboard. 
              Tijdens een pauze worden geen kosten aangerekend en kunnen er geen nieuwe ritten geregistreerd worden. 
              Bestaande gegevens en instellingen blijven volledig bewaard. Het abonnement hervat automatisch op de gekozen einddatum, 
              tenzij de Klant het vroeger handmatig hervat.
            </p>
            <p className="mb-3">
              <strong>Opzegging:</strong> de Klant kan zijn abonnement op elk moment opzeggen vanuit het dashboard. 
              De opzegging gaat in op het einde van de lopende facturatieperiode (maand of jaar) — er is geen bijkomende opzegtermijn. 
              De Klant behoudt volledige toegang tot het einde van die periode en de ritgegevens blijven 12 maanden bewaard voor compliance-doeleinden.
            </p>
            <p className="mb-3">
              <strong>Openstaande facturen:</strong> opzegging is niet mogelijk zolang er een openstaande of mislukte factuur is. 
              De Klant moet eerst de openstaande factuur betalen voor hij kan opzeggen of pauzeren.
            </p>
            <p className="mb-3">
              <strong>Terugbetalingen:</strong> reeds gefactureerde periodes worden niet terugbetaald, ook niet bij vroegtijdige opzegging. 
              Bij een jaarabonnement vindt geen pro rata terugbetaling plaats van het resterende deel. 
              Uitzonderingen zijn mogelijk in geval van een aantoonbaar technisch onvermogen langs onze kant om de dienst te leveren — 
              in dat geval wordt het ongebruikte deel pro rata terugbetaald binnen 14 werkdagen.
            </p>
            <p>
              <strong>Beëindiging door APEX Tracker:</strong> bij ernstige schending van deze voorwaarden, herhaalde betalingsachterstand 
              of misbruik van de Chiron-integratie kan APEX Tracker de overeenkomst met onmiddellijke ingang beëindigen zonder recht op terugbetaling.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">10. Toepasselijk Recht en Geschillen</h2>
            <p>
              Op deze overeenkomst is Belgisch recht van toepassing. Geschillen worden voorgelegd aan de 
              bevoegde rechtbanken van Brussel.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">11. Wijzigingen</h2>
            <p>
              APEX Tracker behoudt zich het recht voor deze Algemene Voorwaarden te wijzigen. Wijzigingen worden 
              minimaal 30 dagen vooraf aangekondigd via e-mail of het platform.
            </p>
          </section>

          <section className="mt-12 p-6 bg-muted/30 rounded-lg">
            <h2 className="text-lg font-semibold text-foreground mb-2">Vragen?</h2>
            <p className="text-muted-foreground">
              Heeft u vragen over deze Algemene Voorwaarden? Neem contact met ons op via het contactformulier 
              op onze website of stuur een e-mail naar support@apextracker.be.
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
          </div>
        </div>
      </footer>
    </div>
  );
};

export default TermsPage;
