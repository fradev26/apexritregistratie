import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight } from "lucide-react";
import { WhatsAppLink } from "@/components/WhatsAppLink";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { Button } from "@/components/ui/button";
import { showCookieConsentBanner } from "@/components/CookieConsentBanner";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { COMPANY } from "@/config/company";
import apexLogo from "@/assets/apex-logo.png";
import fradesLogo from "@/assets/frades-digital-logo.png";

interface FooterProps {
  onRegister?: () => void;
}

const linkClass = "text-sm text-muted-foreground transition-colors hover:text-foreground";

const Column = ({ title, children }: { title: string; children: ReactNode }) => (
  <div>
    <h3 className="text-sm font-semibold">{title}</h3>
    <ul className="mt-4 space-y-2.5">{children}</ul>
  </div>
);

const FooterLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <li><Link to={to} className={linkClass}>{children}</Link></li>
);

const Footer = ({ onRegister }: FooterProps) => {
  const { t } = useTranslation();

  return (
    <footer className="dark bg-background px-5 pb-28 pt-16 text-foreground sm:px-8 md:pb-12">
      <div className="mx-auto max-w-7xl">
        {onRegister && (
          <div className="mb-14 flex flex-col gap-6 border-b border-border pb-14 md:flex-row md:items-center md:justify-between">
            <h2 className="text-balance text-3xl font-bold tracking-tight">{t('footer.ctaTitle')}</h2>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button size="xl" onClick={() => onRegister()}>
                {t('footer.registerNow')}
                <ArrowRight aria-hidden />
              </Button>
              <Button variant="outline" size="xl" className="bg-transparent" asChild>
                <WhatsAppLink topic="question">
                  <WhatsAppIcon className="h-5 w-5" />
                  {t('footer.whatsappUs')}
                </WhatsAppLink>
              </Button>
            </div>
          </div>
        )}

        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-3">
              <img src={apexLogo} alt="" className="h-10 w-10" />
              <span className="whitespace-nowrap text-xl font-bold">APEX Tracker</span>
            </div>
            <address className="mt-5 text-sm not-italic leading-relaxed text-muted-foreground">
              {COMPANY.legalName}
              <br />
              {COMPANY.streetAddress}, {COMPANY.postalCode} {COMPANY.addressLocality}
              <br />
              KBO {COMPANY.kbo}, BTW {COMPANY.vatId}
              <br />
              <a href={`mailto:${COMPANY.email}`} className="transition-colors hover:text-foreground">{COMPANY.email}</a>
            </address>
            <p className="mt-6 text-sm font-semibold">{t('footer.family')}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t('footer.familyText')}</p>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              <li><a href="https://apexdetailing.be" target="_blank" rel="noopener" className={`${linkClass} underline underline-offset-4`}>APEX Detailing</a></li>
              <li><a href="https://apexcollectioncare.be" target="_blank" rel="noopener" className={`${linkClass} underline underline-offset-4`}>APEX Collection Care</a></li>
            </ul>
          </div>

          <Column title={t('footer.solutions')}>
            <FooterLink to="/taxi-software">Taxi Software</FooterLink>
            <FooterLink to="/rittenregistratie">Rittenregistratie</FooterLink>
            <FooterLink to="/fleet-management">Fleet Management</FooterLink>
            <FooterLink to="/voertuigbeheer">Voertuigbeheer</FooterLink>
            <FooterLink to="/dashboard">Dashboard</FooterLink>
            <FooterLink to="/gps-tracking">GPS Tracking</FooterLink>
            <FooterLink to="/api-integratie">API Integratie</FooterLink>
            <FooterLink to="/taxibedrijven">Voor Taxibedrijven</FooterLink>
          </Column>

          <Column title={t('footer.sources')}>
            <FooterLink to="/taxibedrijf-starten">Taxibedrijf starten</FooterLink>
            <FooterLink to="/blog/chiron-wetgeving-belgie-2024">{t('footer.blogLinks.legislation', 'Chiron Wetgeving')}</FooterLink>
            <FooterLink to="/blog/automatische-ritregistratie-voordelen">{t('footer.blogLinks.automation', 'Automatische Registratie')}</FooterLink>
            <FooterLink to="/blog/chiron-boetes-vermijden">{t('footer.blogLinks.fines', 'Boetes Vermijden')}</FooterLink>
            <FooterLink to="/blog/taxi-compliance-vlaanderen">{t('footer.blogLinks.compliance', 'Compliance Vlaanderen')}</FooterLink>
            <FooterLink to="/blog/ritregistratie-verplicht-belgie">Ritregistratie Verplicht</FooterLink>
            <FooterLink to="/blog/exploitatievergunning-uitleg">Exploitatievergunning</FooterLink>
            <FooterLink to="/blog/taxi-boetes-belgie">Taxi Boetes België</FooterLink>
            <FooterLink to="/blog">{t('footer.blogLinks.viewAll', 'Alle artikelen')}</FooterLink>
          </Column>

          <Column title={t('footer.company')}>
            <FooterLink to="/contact">{t('footer.contact')}</FooterLink>
            <FooterLink to="/manager">{t('navbar.managerLogin')}</FooterLink>
            <FooterLink to="/driver">{t('navbar.driverLogin')}</FooterLink>
            <FooterLink to="/status">{t('footer.status')}</FooterLink>
            <FooterLink to="/algemene-voorwaarden">{t('footer.terms')}</FooterLink>
            <FooterLink to="/privacybeleid">{t('footer.privacy')}</FooterLink>
            <FooterLink to="/cookiebeleid">{t('footer.cookies')}</FooterLink>
            <FooterLink to="/sla">{t('footer.sla')}</FooterLink>
            <FooterLink to="/verwerkersovereenkomst">{t('footer.dpa')}</FooterLink>
            <li>
              <button type="button" onClick={showCookieConsentBanner} className={linkClass}>{t('footer.cookiePrefs')}</button>
            </li>
          </Column>
        </div>

        <div className="mt-14 flex flex-col gap-5 border-t border-border pt-8 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} APEX Tracker. {t('footer.copyright')}</p>
          <div className="flex flex-wrap items-center gap-5 md:pr-20">
            <LanguageSwitcher variant="ghost" showLabel />
            <a href="https://digital.frades.be" target="_blank" rel="noopener noreferrer" aria-label="Frades BV">
              <img src={fradesLogo} alt="Frades BV" className="h-4 brightness-0 invert" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
