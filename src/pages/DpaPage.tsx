import { CookieSettingsButton } from '@/components/CookieSettingsButton';
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import apexLogo from "@/assets/apex-logo.png";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, WebPageSchema } from "@/components/seo/JsonLd";
import { LegalBody } from "@/components/legal/LegalBody";
import { dpaDoc } from "@/lib/legalContent";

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
        <LegalBody doc={dpaDoc} />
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
        <div className="flex justify-center mt-4"><CookieSettingsButton /></div>
      </footer>
    </div>
  );
};

export default DpaPage;
