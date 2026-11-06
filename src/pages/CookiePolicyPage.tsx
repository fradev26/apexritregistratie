import { CookieSettingsButton } from '@/components/CookieSettingsButton';
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import apexLogo from "@/assets/apex-logo.png";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, WebPageSchema } from "@/components/seo/JsonLd";

const CookiePolicyPage = () => {
  return (
    <div className="min-h-screen bg-background">
      {/* SEO */}
      <PageSEO
        title="Cookiebeleid | APEX Tracker"
        description="Informatie over cookies op APEX Tracker. Welke cookies gebruiken wij en hoe kunt u deze beheren. Transparant en GDPR-compliant."
        canonical="/cookiebeleid"
        type="article"
      />
      <BreadcrumbSchema
        items={[
          { name: 'Home', url: 'https://apextracker.be' },
          { name: 'Cookiebeleid', url: 'https://apextracker.be/cookiebeleid' },
        ]}
      />
      <WebPageSchema
        name="Cookiebeleid APEX Tracker"
        description="Informatie over cookies op APEX Tracker"
        url="https://apextracker.be/cookiebeleid"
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
          <h1 className="text-3xl font-bold text-foreground mb-8">Cookiebeleid</h1>
          
          <p className="text-sm text-muted-foreground mb-8">
            Laatst bijgewerkt: 27 oktober 2026
          </p>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">1. Wat zijn cookies?</h2>
            <p>
              Cookies zijn kleine tekstbestanden die door websites op uw computer, tablet of mobiele telefoon 
              worden geplaatst wanneer u deze bezoekt. Ze worden veel gebruikt om websites efficiënter te 
              laten werken en om informatie te verstrekken aan de eigenaren van de website.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">2. Welke cookies gebruiken wij?</h2>
            
            <h3 className="text-lg font-medium text-foreground mt-6 mb-3">2.1 Strikt noodzakelijke cookies</h3>
            <p>
              Deze cookies zijn essentieel voor het functioneren van onze website en kunnen niet worden 
              uitgeschakeld in onze systemen. Ze worden meestal alleen ingesteld als reactie op acties 
              die u uitvoert, zoals het instellen van uw privacyvoorkeuren, inloggen of het invullen 
              van formulieren.
            </p>
            <div className="overflow-x-auto mt-4">
              <table className="min-w-full border border-border/50">
                <thead>
                  <tr className="bg-muted/30">
                    <th className="px-4 py-2 text-left text-foreground border-b border-border/50">Cookie</th>
                    <th className="px-4 py-2 text-left text-foreground border-b border-border/50">Doel</th>
                    <th className="px-4 py-2 text-left text-foreground border-b border-border/50">Bewaartijd</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-4 py-2 border-b border-border/50">apex_cookie_consent (localStorage)</td>
                    <td className="px-4 py-2 border-b border-border/50">Onthoudt uw cookievoorkeuren</td>
                    <td className="px-4 py-2 border-b border-border/50">6 maanden</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2 border-b border-border/50">apex_cookie_consent_history (localStorage)</td>
                    <td className="px-4 py-2 border-b border-border/50">Bewijs van uw toestemmingskeuzes; alleen de laatste 20 keuzes</td>
                    <td className="px-4 py-2 border-b border-border/50">Zolang u de site gebruikt of tot u de browsergegevens wist</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2 border-b border-border/50">sb-*-auth-token</td>
                    <td className="px-4 py-2 border-b border-border/50">Authenticatie en sessie</td>
                    <td className="px-4 py-2 border-b border-border/50">Sessie</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h3 className="text-lg font-medium text-foreground mt-6 mb-3">2.2 Functionele cookies</h3>
            <p>
              Deze cookies stellen de website in staat om verbeterde functionaliteit en personalisatie 
              te bieden. Ze kunnen door ons of door externe providers worden ingesteld wiens diensten 
              wij aan onze pagina's hebben toegevoegd.
            </p>
            <div className="overflow-x-auto mt-4">
              <table className="min-w-full border border-border/50">
                <thead>
                  <tr className="bg-muted/30">
                    <th className="px-4 py-2 text-left text-foreground border-b border-border/50">Cookie</th>
                    <th className="px-4 py-2 text-left text-foreground border-b border-border/50">Doel</th>
                    <th className="px-4 py-2 text-left text-foreground border-b border-border/50">Bewaartijd</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-4 py-2 border-b border-border/50">theme</td>
                    <td className="px-4 py-2 border-b border-border/50">Onthoudt uw themavoorkeur (licht/donker)</td>
                    <td className="px-4 py-2 border-b border-border/50">1 jaar</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">Marketing- en advertentiecookies (alleen met uw toestemming)</h2>
            <p>Google Ads-conversiemeting door Google Ireland Limited meet of een bezoek via een Google-advertentie leidt tot een registratie, een gestarte proefperiode of een verstuurd contactformulier. Wij gebruiken via deze site geen remarketing of gepersonaliseerde advertenties. De Google Ads-tag laadt altijd (Google Consent Mode v2). Zonder uw toestemming plaatst die geen advertentiecookies en ontvangt Google alleen cookieloze signalen (o.a. tijdstempel, user agent, toestemmingsstatus en het conversie-event), die Google gebruikt voor geaggregeerde en gemodelleerde conversiemeting. Volledige meting met de cookies hieronder gebeurt pas na uw marketingtoestemming.</p>
            <div className="overflow-x-auto"><table className="min-w-full border border-border/50"><thead><tr><th>Cookie / opslag</th><th>Type en doel</th><th>Bewaartijd</th></tr></thead><tbody>
              <tr><td>_gcl_au</td><td>First-party; conversiekoppeling</td><td>90 dagen</td></tr>
              <tr><td>_gcl_aw</td><td>First-party; bewaart advertentieklik-ID (gclid)</td><td>90 dagen</td></tr>
              <tr><td>IDE en test_cookie (google.com / doubleclick.net)</td><td>Derde partij; Google-cookies</td><td>Door Google bepaald, tot 13 maanden</td></tr>
              <tr><td>apex_attribution (localStorage)</td><td>Herkomst: gclid en utm-campagnegegevens</td><td>90 dagen</td></tr>
              <tr><td>apex_conv_* (localStorage)</td><td>Voorkomt dat dezelfde conversie twee keer gemeld wordt; alleen bij marketing-toestemming</td><td>Tot u de browsergegevens wist</td></tr>
            </tbody></table></div>
            <p>Met marketingtoestemming worden herkomstgegevens bij registratie bij uw account opgeslagen, bedoeld om betalingen later als conversie aan Google Ads te kunnen melden. Deze installatie verstuurt geen latere betalingen vanuit uw account, geen e-mailadres en geen telefoonnummer naar Google. Account-herkomstvelden worden bewaard zolang de klantrelatie loopt, of tot intrekking van de toestemming. Voor het verwijderen van al bij een account opgeslagen herkomstgegevens kunt u contact opnemen met privacy@apextracker.be.</p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">3. Cookies van derden</h2>
            <p>
              Onze website maakt gebruik van diensten van derden die hun eigen cookies kunnen plaatsen:
            </p>
            <ul className="list-disc pl-6 space-y-2 mt-4">
              <li>
                <strong>Stripe:</strong> Voor veilige betalingsverwerking. Stripe plaatst cookies om 
                frauduleuze transacties te voorkomen en de betaalervaring te verbeteren.
              </li>
            </ul>
            <p className="mt-4">
              Wij hebben geen controle over de cookies die door deze derden worden geplaatst. Raadpleeg 
              het privacybeleid van deze partijen voor meer informatie over hun cookies.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">4. Uw cookievoorkeuren beheren</h2>
            <p>U kunt uw keuze op elk moment wijzigen of intrekken via “Cookie-instellingen” onderaan elke pagina. Deze knop opent uw huidige voorkeuren. Bij intrekking worden de first-party Google-cookies op ons domein en de opgeslagen herkomstgegevens verwijderd. Google ontvangt daarna alleen nog cookieloze signalen. Toestemming verloopt na 6 maanden; oudere keuzes van vóór versie 2 zijn niet geldig voor advertenties.</p>
            <p>Wij bewaren uw keuze, het tijdstip, de taal en de versie van de getoonde kennisgeving lokaal als bewijs van toestemming; eerdere toestemming blijft als bewijs bewaard wanneer u die intrekt. Zonder marketingtoestemming ontvangt Google Ads alleen cookieloze signalen. Statistiek is een aparte keuze; wij installeren geen Google Analytics.</p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">5. Cookies beheren in uw browser</h2>
            <p>
              De meeste webbrowsers staan het gebruik van cookies standaard toe, maar u kunt uw 
              browserinstellingen wijzigen om cookies te weigeren. Hieronder vindt u links naar 
              instructies voor populaire browsers:
            </p>
            <ul className="list-disc pl-6 space-y-2 mt-4">
              <li>
                <a href="https://support.google.com/chrome/answer/95647" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  Google Chrome
                </a>
              </li>
              <li>
                <a href="https://support.mozilla.org/nl/kb/cookies-verwijderen-gegevens-wissen-websites-opgeslagen" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  Mozilla Firefox
                </a>
              </li>
              <li>
                <a href="https://support.apple.com/nl-be/guide/safari/sfri11471/mac" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  Safari
                </a>
              </li>
              <li>
                <a href="https://support.microsoft.com/nl-nl/microsoft-edge/cookies-verwijderen-in-microsoft-edge-63947406-40ac-c3b8-57b9-2a946a29ae09" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  Microsoft Edge
                </a>
              </li>
            </ul>
            <p className="mt-4 text-amber-400">
              Let op: Het uitschakelen van cookies kan de functionaliteit van onze website beïnvloeden. 
              Bepaalde functies werken mogelijk niet correct zonder cookies.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">6. Wijzigingen in dit cookiebeleid</h2>
            <p>
              Wij kunnen dit Cookiebeleid van tijd tot tijd bijwerken om wijzigingen in onze praktijken 
              of om andere operationele, juridische of regelgevende redenen weer te geven. Materiële 
              wijzigingen worden aangekondigd via onze website.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="text-xl font-semibold text-foreground mb-4">7. Contact</h2>
            <p>
              Heeft u vragen over ons gebruik van cookies? Neem contact met ons op via:
            </p>
            <ul className="list-none pl-0 mt-4 space-y-1">
              <li><strong>E-mail:</strong> privacy@apextracker.be</li>
              <li><strong>Website:</strong> www.apextracker.be</li>
            </ul>
          </section>

          <section className="mt-12 p-6 bg-muted/30 rounded-lg">
            <h2 className="text-lg font-semibold text-foreground mb-2">Meer informatie over privacy?</h2>
            <p className="text-muted-foreground">
              Lees ook ons{" "}
              <Link to="/privacybeleid" className="text-primary hover:underline">Privacybeleid</Link>
              {" "}voor uitgebreide informatie over hoe wij omgaan met uw persoonsgegevens.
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
            <Link to="/cookiebeleid" className="hover:text-primary transition-colors">
              Cookiebeleid
            </Link>
          </div>
        </div>
        <div className="flex justify-center mt-4"><CookieSettingsButton /></div>
      </footer>
    </div>
  );
};

export default CookiePolicyPage;
