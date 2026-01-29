import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import apexLogo from "@/assets/apex-logo.png";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, WebPageSchema } from "@/components/seo/JsonLd";

const PrivacyPage = () => {
  return (
    <div className="min-h-screen bg-background">
      {/* SEO */}
      <PageSEO
        title="Privacybeleid | APEX Tracker - GDPR Compliant"
        description="Hoe APEX Tracker omgaat met persoonsgegevens. AVG/GDPR-compliant verwerking van ritgegevens en chauffeurdata. Uw privacy is onze prioriteit."
        canonical="/privacybeleid"
        type="article"
      />
      <BreadcrumbSchema
        items={[
          { name: 'Home', url: 'https://apextracker.be' },
          { name: 'Privacybeleid', url: 'https://apextracker.be/privacybeleid' },
        ]}
      />
      <WebPageSchema
        name="Privacybeleid APEX Tracker"
        description="Hoe APEX Tracker omgaat met persoonsgegevens conform AVG/GDPR"
        url="https://apextracker.be/privacybeleid"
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
          <h1 className="text-3xl font-bold text-foreground mb-8">Privacybeleid</h1>
          
          <p className="text-sm text-muted-foreground mb-8">
            Laatst bijgewerkt: {new Date().toLocaleDateString('nl-BE', { day: 'numeric', month: 'long', year: 'numeric' })}
          </p>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">1. Inleiding</h2>
            <p>
              APEX Tracker hecht groot belang aan de bescherming van uw persoonsgegevens. Dit Privacybeleid 
              beschrijft welke gegevens wij verzamelen, hoe wij deze gebruiken en welke rechten u heeft.
            </p>
            <p className="mt-4">
              Dit beleid is van toepassing op alle diensten van APEX Tracker en is opgesteld in 
              overeenstemming met de Algemene Verordening Gegevensbescherming (AVG/GDPR).
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">2. Verwerkingsverantwoordelijke</h2>
            <p>
              APEX Tracker treedt op als verwerkingsverantwoordelijke voor de gegevens die worden verzameld 
              tijdens de registratie en het gebruik van onze diensten. Voor gegevens van chauffeurs en ritten 
              treedt APEX Tracker op als verwerker in opdracht van de Klant (het taxibedrijf).
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">3. Welke Gegevens Verzamelen Wij?</h2>
            
            <h3 className="text-lg font-medium text-foreground mt-6 mb-3">3.1 Bedrijfsgegevens</h3>
            <ul className="list-disc pl-6 space-y-2">
              <li>Bedrijfsnaam en rechtsvorm</li>
              <li>KBO- en BTW-nummer</li>
              <li>Contactgegevens (e-mail, telefoon)</li>
              <li>Naam van contactpersonen</li>
            </ul>

            <h3 className="text-lg font-medium text-foreground mt-6 mb-3">3.2 Chauffeurgegevens</h3>
            <ul className="list-disc pl-6 space-y-2">
              <li>Naam en contactgegevens</li>
              <li>Bestuurderspasnummer</li>
              <li>Geboortedatum</li>
              <li>Kopieën van rijbewijs, identiteitsbewijs en bestuurderspas</li>
            </ul>

            <h3 className="text-lg font-medium text-foreground mt-6 mb-3">3.3 Voertuiggegevens</h3>
            <ul className="list-disc pl-6 space-y-2">
              <li>Kenteken (nummerplaat)</li>
              <li>Merk en model</li>
              <li>Voertuigdocumenten (keuringsbewijs, exploitatievergunning)</li>
            </ul>

            <h3 className="text-lg font-medium text-foreground mt-6 mb-3">3.4 Ritgegevens</h3>
            <ul className="list-disc pl-6 space-y-2">
              <li>GPS-locatiegegevens (start- en eindlocatie)</li>
              <li>Tijdstip van ritten</li>
              <li>Afgelegde afstand en ritkosten</li>
              <li>Ritnummer</li>
            </ul>

            <h3 className="text-lg font-medium text-foreground mt-6 mb-3">3.5 Technische Gegevens</h3>
            <ul className="list-disc pl-6 space-y-2">
              <li>IP-adressen en browser-informatie</li>
              <li>Inloggegevens en sessie-informatie</li>
              <li>Apparaatinformatie</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">4. Doeleinden van de Verwerking</h2>
            <p>Wij verwerken uw gegevens voor de volgende doeleinden:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Dienstverlening:</strong> Het aanbieden van de APEX Tracker diensten</li>
              <li><strong>Compliance:</strong> Het voldoen aan de wettelijke ritregistratieplicht en Chiron-vereisten</li>
              <li><strong>Facturatie:</strong> Het verwerken van betalingen en het versturen van facturen</li>
              <li><strong>Communicatie:</strong> Het informeren over updates, wijzigingen en ondersteuning</li>
              <li><strong>Beveiliging:</strong> Het beschermen van onze systemen en uw gegevens</li>
              <li><strong>Verbetering:</strong> Het analyseren van gebruik om onze diensten te verbeteren</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">5. Rechtsgronden</h2>
            <p>Wij verwerken uw gegevens op basis van:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Uitvoering van de overeenkomst:</strong> Voor het leveren van onze diensten</li>
              <li><strong>Wettelijke verplichting:</strong> Voor het voldoen aan fiscale en vervoerswetgeving</li>
              <li><strong>Gerechtvaardigd belang:</strong> Voor beveiliging en verbetering van de diensten</li>
              <li><strong>Toestemming:</strong> Waar vereist, bijvoorbeeld voor marketingcommunicatie</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">6. Delen van Gegevens</h2>
            <p>Wij delen uw gegevens met:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Chiron-platform:</strong> Voor de wettelijk verplichte ritregistratie</li>
              <li><strong>Betalingsdiensten:</strong> Voor het verwerken van betalingen (Stripe)</li>
              <li><strong>Hostingpartners:</strong> Voor het opslaan en beveiligen van gegevens</li>
              <li><strong>Overheidsinstanties:</strong> Indien wettelijk verplicht</li>
            </ul>
            <p className="mt-4">
              Wij verkopen uw gegevens niet aan derden en gebruiken deze niet voor ongewenste marketing.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">7. Bewaartermijnen</h2>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Ritgegevens:</strong> Minimaal 5 jaar (wettelijke verplichting)</li>
              <li><strong>Facturatiegegevens:</strong> 7 jaar (fiscale bewaarplicht)</li>
              <li><strong>Accountgegevens:</strong> Tot 2 jaar na beëindiging van het abonnement</li>
              <li><strong>Logbestanden:</strong> Maximaal 12 maanden</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">8. Beveiliging</h2>
            <p>
              Wij nemen passende technische en organisatorische maatregelen om uw gegevens te beschermen, waaronder:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Versleuteling van gegevens in transit en in rust</li>
              <li>Toegangscontrole en authenticatie</li>
              <li>Regelmatige beveiligingsaudits</li>
              <li>Automatische sessie-time-outs</li>
              <li>Monitoring en logging van toegang</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">9. Uw Rechten</h2>
            <p>U heeft de volgende rechten met betrekking tot uw persoonsgegevens:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Inzage:</strong> Het recht om te weten welke gegevens wij over u verwerken</li>
              <li><strong>Rectificatie:</strong> Het recht om onjuiste gegevens te laten corrigeren</li>
              <li><strong>Verwijdering:</strong> Het recht om verwijdering van uw gegevens te verzoeken</li>
              <li><strong>Beperking:</strong> Het recht om de verwerking te beperken</li>
              <li><strong>Overdraagbaarheid:</strong> Het recht om uw gegevens in een gangbaar formaat te ontvangen</li>
              <li><strong>Bezwaar:</strong> Het recht om bezwaar te maken tegen bepaalde verwerkingen</li>
            </ul>
            <p className="mt-4">
              Om uw rechten uit te oefenen, kunt u contact met ons opnemen via privacy@apextracker.be.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">10. Cookies</h2>
            <p>
              Wij gebruiken functionele cookies die noodzakelijk zijn voor het functioneren van de website 
              en applicatie. Deze cookies worden niet gebruikt voor tracking of marketing. Voor meer 
              informatie, zie ons Cookiebeleid.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">11. Wijzigingen</h2>
            <p>
              Wij kunnen dit Privacybeleid van tijd tot tijd wijzigen. Materiële wijzigingen worden 
              minimaal 30 dagen vooraf aangekondigd via e-mail of het platform.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">12. Contact en Klachten</h2>
            <p>
              Voor vragen over dit Privacybeleid of de verwerking van uw gegevens kunt u contact opnemen via:
            </p>
            <ul className="list-none pl-0 mt-4 space-y-1">
              <li><strong>E-mail:</strong> privacy@apextracker.be</li>
              <li><strong>Website:</strong> www.apextracker.be</li>
            </ul>
            <p className="mt-4">
              U heeft ook het recht om een klacht in te dienen bij de Gegevensbeschermingsautoriteit 
              (GBA) via www.gegevensbeschermingsautoriteit.be.
            </p>
          </section>

          <section className="mt-12 p-6 bg-muted/30 rounded-lg">
            <h2 className="text-lg font-semibold text-foreground mb-2">Vragen over Privacy?</h2>
            <p className="text-muted-foreground">
              Heeft u vragen over hoe wij omgaan met uw persoonsgegevens? Neem gerust contact op met 
              onze privacy-verantwoordelijke via privacy@apextracker.be.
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

export default PrivacyPage;
