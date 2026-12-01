import { WhatsAppLink } from "@/components/WhatsAppLink";
import { CookieSettingsButton } from '@/components/CookieSettingsButton';
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import apexLogo from "@/assets/apex-logo.png";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, WebPageSchema } from "@/components/seo/JsonLd";

const SlaPage = () => {
  return (
    <div className="min-h-screen bg-background">
      {/* SEO */}
      <PageSEO
        title="Service Level Agreement | APEX Tracker - 99.5% Uptime"
        description="De SLA van APEX Tracker. 99.5% uptime garantie, responstijden support en compensatieregeling. Betrouwbare dienstverlening gegarandeerd."
        canonical="/sla"
        type="article"
      />
      <BreadcrumbSchema
        items={[
          { name: 'Home', url: 'https://apextracker.be' },
          { name: 'SLA', url: 'https://apextracker.be/sla' },
        ]}
      />
      <WebPageSchema
        name="Service Level Agreement APEX Tracker"
        description="SLA met 99.5% uptime garantie, responstijden en compensatieregeling"
        url="https://apextracker.be/sla"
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
          <h1 className="text-3xl font-bold text-foreground mb-8">Service Level Agreement (SLA)</h1>
          
          <p className="text-sm text-muted-foreground mb-8">
            Laatst bijgewerkt: {new Date().toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' })}
          </p>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">1. Inleiding</h2>
            <p>
              Deze Service Level Agreement (SLA) beschrijft de serviceniveaus die APEX Tracker garandeert aan haar klanten 
              met een actief abonnement. Deze SLA maakt integraal deel uit van de Algemene Voorwaarden.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">2. Beschikbaarheid</h2>
            
            <h3 className="text-lg font-medium text-foreground mb-3">2.1 Uptime Garantie</h3>
            <p>APEX Tracker garandeert een maandelijkse beschikbaarheid van minimaal <strong>99,5%</strong> voor de kernfunctionaliteiten:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Manager Dashboard (manager.apextracker.be)</li>
              <li>Driver App (driver.apextracker.be)</li>
              <li>Chiron API-synchronisatie</li>
            </ul>

            <h3 className="text-lg font-medium text-foreground mb-3 mt-6">2.2 Berekening Beschikbaarheid</h3>
            <p>
              De beschikbaarheid wordt berekend als het percentage van de tijd dat de dienst beschikbaar is, 
              exclusief gepland onderhoud en overmacht.
            </p>
            <div className="bg-muted/30 p-4 rounded-lg mt-4">
              <p className="font-mono text-sm">
                Beschikbaarheid = ((Totale minuten - Downtime minuten) / Totale minuten) × 100%
              </p>
            </div>

            <h3 className="text-lg font-medium text-foreground mb-3 mt-6">2.3 Uitgesloten van Uptime Berekening</h3>
            <ul className="list-disc pl-6 space-y-2">
              <li>Gepland onderhoud (minimaal 48 uur vooraf aangekondigd)</li>
              <li>Storingen bij het Chiron-platform (Vlaamse overheid)</li>
              <li>Storingen bij externe dienstverleners (Stripe, e-mailproviders)</li>
              <li>Overmacht (natuurrampen, oorlog, pandemie)</li>
              <li>Problemen veroorzaakt door de klant of diens apparatuur</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">3. Responstijden Support</h2>
            
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left p-3 text-foreground">Prioriteit</th>
                    <th className="text-left p-3 text-foreground">Beschrijving</th>
                    <th className="text-left p-3 text-foreground">Eerste respons</th>
                    <th className="text-left p-3 text-foreground">Oplostijd (doel)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-border/50">
                    <td className="p-3"><span className="bg-destructive/20 text-destructive px-2 py-1 rounded text-sm font-medium">Kritiek</span></td>
                    <td className="p-3">Platform volledig onbereikbaar, data verlies</td>
                    <td className="p-3"><strong>1 uur</strong></td>
                    <td className="p-3">4 uur</td>
                  </tr>
                  <tr className="border-b border-border/50">
                    <td className="p-3"><span className="bg-orange-500/20 text-orange-400 px-2 py-1 rounded text-sm font-medium">Hoog</span></td>
                    <td className="p-3">Chiron-sync faalt, ritten niet geregistreerd</td>
                    <td className="p-3"><strong>4 uur</strong></td>
                    <td className="p-3">8 uur</td>
                  </tr>
                  <tr className="border-b border-border/50">
                    <td className="p-3"><span className="bg-yellow-500/20 text-yellow-400 px-2 py-1 rounded text-sm font-medium">Normaal</span></td>
                    <td className="p-3">Functionaliteit beperkt, workaround beschikbaar</td>
                    <td className="p-3"><strong>8 uur</strong></td>
                    <td className="p-3">24 uur</td>
                  </tr>
                  <tr>
                    <td className="p-3"><span className="bg-muted text-muted-foreground px-2 py-1 rounded text-sm font-medium">Laag</span></td>
                    <td className="p-3">Vragen, suggesties, kleine verbeteringen</td>
                    <td className="p-3"><strong>24 uur</strong></td>
                    <td className="p-3">5 werkdagen</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="mt-4 text-sm">
              <strong>Let op:</strong> Responstijden gelden tijdens kantooruren (ma-vr 9:00-17:00 CET), 
              tenzij anders overeengekomen in het abonnement.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">4. Onderhoud</h2>
            
            <h3 className="text-lg font-medium text-foreground mb-3">4.1 Gepland Onderhoud</h3>
            <ul className="list-disc pl-6 space-y-2">
              <li>Minimaal <strong>48 uur</strong> vooraf aangekondigd via e-mail en/of dashboard-notificatie</li>
              <li>Bij voorkeur uitgevoerd buiten kantooruren (weekenden, avonden)</li>
              <li>Maximaal <strong>4 uur</strong> per onderhoudsvenster</li>
              <li>Maximaal <strong>8 uur</strong> gepland onderhoud per maand</li>
            </ul>

            <h3 className="text-lg font-medium text-foreground mb-3 mt-6">4.2 Noodonderhoud</h3>
            <p>
              In uitzonderlijke gevallen kan noodonderhoud noodzakelijk zijn voor kritieke beveiligingsupdates. 
              Klanten worden zo snel mogelijk geïnformeerd.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">5. Databeveiliging</h2>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Encryptie:</strong> Alle data wordt versleuteld in transit (TLS 1.3) en at rest (AES-256)</li>
              <li><strong>Backups:</strong> Dagelijkse automatische back-ups met 30 dagen retentie</li>
              <li><strong>Datacenters:</strong> Gehost in EU-datacenters (GDPR-compliant)</li>
              <li><strong>Toegangscontrole:</strong> Role-based access control (RBAC) voor alle gebruikers</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">6. Compensatie bij SLA-schending</h2>
            <p>
              Bij niet-naleving van de uptime garantie (minder dan 99,5% per maand) heeft de klant recht op 
              service credits volgens onderstaande tabel:
            </p>
            
            <div className="overflow-x-auto mt-4">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left p-3 text-foreground">Maandelijkse beschikbaarheid</th>
                    <th className="text-left p-3 text-foreground">Service Credit</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-border/50">
                    <td className="p-3">99,0% - 99,4%</td>
                    <td className="p-3">10% van maandelijks abonnement</td>
                  </tr>
                  <tr className="border-b border-border/50">
                    <td className="p-3">95,0% - 98,9%</td>
                    <td className="p-3">25% van maandelijks abonnement</td>
                  </tr>
                  <tr>
                    <td className="p-3">&lt; 95,0%</td>
                    <td className="p-3">50% van maandelijks abonnement</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="mt-4 text-sm">
              Service credits worden verrekend met de volgende factuur en moeten binnen 30 dagen 
              na de betreffende maand worden aangevraagd.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">7. Supportkanalen</h2>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>WhatsApp (snelste kanaal):</strong> 0495 81 60 07, ook via de WhatsApp-knop op de website (kantooruren)</li>
              <li><strong>E-mail:</strong> support@apextracker.be</li>
              <li><strong>Dashboard:</strong> Meldingen en statusupdates via het Manager Dashboard</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">8. Escalatieprocedure</h2>
            <p>Indien een probleem niet tijdig wordt opgelost, kan de klant escaleren:</p>
            <ol className="list-decimal pl-6 space-y-2">
              <li><strong>Niveau 1:</strong> Support Team (standaard)</li>
              <li><strong>Niveau 2:</strong> Technical Lead (na 24 uur zonder oplossing)</li>
              <li><strong>Niveau 3:</strong> Management (na 48 uur zonder oplossing)</li>
            </ol>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">9. Wijzigingen</h2>
            <p>
              APEX Tracker behoudt zich het recht voor deze SLA te wijzigen. Substantiële wijzigingen 
              worden minimaal 30 dagen vooraf aangekondigd. Bij verslechtering van de voorwaarden 
              heeft de klant het recht het abonnement kosteloos te beëindigen.
            </p>
          </section>

          <section className="mt-12 p-6 bg-primary/10 rounded-lg border border-primary/20">
            <h2 className="text-lg font-semibold text-foreground mb-2">📊 Huidige Status</h2>
            <p className="text-muted-foreground mb-4">
              Bekijk de actuele systeemstatus en geplande onderhoudswerkzaamheden.
            </p>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-green-400 font-medium">Alle systemen operationeel</span>
            </div>
          </section>

          <section className="mt-8 p-6 bg-muted/30 rounded-lg">
            <h2 className="text-lg font-semibold text-foreground mb-2">Vragen?</h2>
            <p className="text-muted-foreground">
              Heeft u vragen over deze Service Level Agreement? Stuur ons een bericht via{" "}
              <WhatsAppLink topic="question" className="text-primary hover:underline">WhatsApp (0495 81 60 07)</WhatsAppLink>{" "}
              of een e-mail naar support@apextracker.be.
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
            <Link to="/sla" className="hover:text-primary transition-colors font-medium text-primary">
              SLA
            </Link>
          </div>
        </div>
        <div className="flex justify-center mt-4"><CookieSettingsButton /></div>
      </footer>
    </div>
  );
};

export default SlaPage;
