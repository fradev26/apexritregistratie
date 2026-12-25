import { CookieSettingsButton } from '@/components/CookieSettingsButton';
import { useSearchParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import apexLogo from "@/assets/apex-logo.png";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, ContactPageSchema } from "@/components/seo/JsonLd";
import { WhatsAppLink, type WhatsAppTopic } from "@/components/WhatsAppLink";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { COMPANY } from "@/config/company";

/** WhatsApp is the only customer contact channel; legacy ?onderwerp= links prefill the matching message. */
const topicFromQuery = (value: string | null): WhatsAppTopic => (value === 'opstartbegeleiding' ? 'startup' : 'question');

const ContactPage = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const topic = topicFromQuery(searchParams.get('onderwerp'));

  return (
    <div className="min-h-screen bg-background">
      {/* SEO */}
      <PageSEO
        title="Contact | APEX Tracker - Neem Contact Op"
        description="Vragen over APEX Tracker, Chiron-compliance of prijzen? Stuur ons een WhatsApp op 0495 81 60 07 — de snelste manier om antwoord te krijgen."
        canonical="/contact"
        type="website"
      />
      <BreadcrumbSchema
        items={[
          { name: 'Home', url: 'https://apextracker.be' },
          { name: 'Contact', url: 'https://apextracker.be/contact' },
        ]}
      />
      <ContactPageSchema
        url="https://apextracker.be/contact"
        email="info@apextracker.be"
        address={{
          streetAddress: COMPANY.streetAddress,
          addressLocality: COMPANY.addressLocality,
          postalCode: COMPANY.postalCode,
          addressCountry: "BE",
        }}
      />

      {/* Header */}
      <header className="border-b border-border/50 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <img src={apexLogo} alt="APEX Tracker" className="h-8 w-8" />
            <span className="text-xl font-bold text-primary">APEX Tracker</span>
          </Link>
          <Button variant="ghost" asChild>
            <Link to="/" className="gap-2">
              <ArrowLeft className="w-4 h-4" />
              {t('common.back')}
            </Link>
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-6 py-12">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-10">
            <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              {t('contact.title')}
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              {t('contact.whatsappSubtitle')}
            </p>
          </div>

          <Card className="border-[#25D366]/40">
            <CardContent className="p-8 flex flex-col items-center text-center gap-4">
              <div className="w-16 h-16 rounded-full bg-[#25D366] text-white flex items-center justify-center">
                <WhatsAppIcon className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-semibold text-foreground">{t('contact.whatsapp.title')}</h2>
              <p className="text-muted-foreground max-w-lg">{t('contact.whatsapp.description')}</p>
              <Button size="lg" className="gap-2 bg-[#25D366] hover:bg-[#20BD5A] text-white" asChild>
                <WhatsAppLink topic={topic} data-testid="contact-whatsapp">
                  <WhatsAppIcon className="w-5 h-5" />
                  {t('contact.whatsapp.button')}
                </WhatsAppLink>
              </Button>
              <p className="text-sm text-muted-foreground">{t('contact.whatsapp.number')}</p>
            </CardContent>
          </Card>

          {/* Legally required company details (incl. e-mail address); not a contact channel. */}
          <Card className="mt-6">
            <CardContent className="p-6 flex items-start gap-4">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Building2 className="w-5 h-5 text-primary" />
              </div>
              <div className="text-sm text-muted-foreground space-y-1">
                <h3 className="font-semibold text-foreground mb-1">{t('contact.companyDetails')}</h3>
                <p>{t('companyInfo.name')} · {t('companyInfo.address')}</p>
                <p>KBO {COMPANY.kbo} · BTW {COMPANY.vatId}</p>
                <p>{COMPANY.email}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/50 px-6 py-8 mt-12">
        <div className="max-w-6xl mx-auto text-center text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} APEX Tracker. {t('footer.copyright')}</p>
          <div className="flex justify-center gap-4 mt-4">
            <Link to="/algemene-voorwaarden" className="hover:text-primary transition-colors">
              {t('footer.terms')}
            </Link>
            <Link to="/privacybeleid" className="hover:text-primary transition-colors">
              {t('footer.privacy')}
            </Link>
            <Link to="/cookiebeleid" className="hover:text-primary transition-colors">
              {t('footer.cookies')}
            </Link>
          </div>
        </div>
        <div className="flex justify-center mt-4"><CookieSettingsButton /></div>
      </footer>
    </div>
  );
};

export default ContactPage;
