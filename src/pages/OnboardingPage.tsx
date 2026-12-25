import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { REGISTRATION_PATH } from '@/config/signupLinks';
import type { SignupPlan } from '@/lib/signupPlan';
import type { TierKey } from '@/config/pricing';
import { useTranslation } from "react-i18next";
import Navbar from "@/components/onboarding/Navbar";
import HeroSection from "@/components/onboarding/HeroSection";

import FactsSection from "@/components/onboarding/FactsSection";
import ManagerWorkflowSection from "@/components/onboarding/ManagerWorkflowSection";
import DriverAppSection from "@/components/onboarding/DriverAppSection";
import InspectionSection from "@/components/onboarding/InspectionSection";
import StepsSection from "@/components/onboarding/StepsSection";
import FAQSection from "@/components/onboarding/FAQSection";
import PricingSection from "@/components/onboarding/PricingSection";
import Footer from "@/components/onboarding/Footer";


// SEO Components
import { PageSEO } from "@/components/seo/PageSEO";
import { COMPANY } from "@/config/company";
import { 
  OrganizationSchema, 
  SoftwareApplicationSchema, 
  FAQPageSchema,
  
} from "@/components/seo/JsonLd";

const OnboardingPage = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();


  /** Naar de registratiepagina; gclid en utm-parameters gaan mee. */
  const goToRegistration = (plan?: TierKey, billing: SignupPlan['billing'] = 'monthly') => {
    const next = new URLSearchParams(searchParams);
    if (plan) { next.set('plan', plan); next.set('billing', billing); }
    navigate({ pathname: REGISTRATION_PATH, search: next.toString() });
  };

  // Get FAQs for schema
  const faqs = t('faq.items', { returnObjects: true }) as Array<{ question: string; answer: string }>;

  // Oude links (/#registration, /?plan=team) komen meteen op de registratiepagina uit.
  if (location.hash === '#registration' || searchParams.has('plan')) {
    return <Navigate replace to={{ pathname: REGISTRATION_PATH, search: location.search }} />;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* SEO Meta Tags - Optimized for "chiron taxi software" */}
      <PageSEO
        title="Chiron-ready taxiplatform met dispatch en Peppol-facturatie | APEX Tracker"
        description="APEX Tracker — het complete Chiron-platform voor Belgische taxibedrijven: real-time ritregistratie, dispatch, Peppol-facturatie via Stripe en een offline chauffeur-app. Audit-proof. Opzegbaar op elk moment."
        canonical="/"
        type="website"
      />

      {/* Organization Schema */}
      <OrganizationSchema
        name={COMPANY.brand}
        legalName={COMPANY.legalName}
        vatID={COMPANY.vatId}
        url={COMPANY.url}
        logo={COMPANY.logo}
        address={{
          streetAddress: COMPANY.streetAddress,
          postalCode: COMPANY.postalCode,
          addressLocality: COMPANY.addressLocality,
          addressCountry: COMPANY.addressCountry,
        }}
        contactPoint={{
          telephone: COMPANY.telephone,
          email: COMPANY.email,
          contactType: "customer service",
        }}
      />

      {/* Software Application Schema */}
      <SoftwareApplicationSchema
        name="APEX Tracker"
        description="Automatische ritregistratie en Chiron-compliance software voor Vlaamse taxibedrijven"
        applicationCategory="BusinessApplication"
        operatingSystem="Web, iOS, Android"
      />

      {/* FAQ Schema */}
      {faqs && faqs.length > 0 && <FAQPageSchema faqs={faqs} />}

      {/* Fixed Navigation */}
      <Navbar />
      
      <main>
        <HeroSection onRegister={() => goToRegistration()} />
        <FactsSection />
        <StepsSection />
        <ManagerWorkflowSection />
        <DriverAppSection />
        <InspectionSection />
        <PricingSection onSelectPlan={goToRegistration} />

        <section id="faq" className="scroll-mt-16">
          <FAQSection />
        </section>
      </main>

      <Footer onRegister={() => goToRegistration()} />
    </div>
  );
};

export default OnboardingPage;
