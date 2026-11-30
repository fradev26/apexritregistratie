import { useSearchParams, useLocation } from 'react-router-dom';
import { readSignupPlan, type SignupPlan } from '@/lib/signupPlan';
import { PRICING_TIERS, type TierKey } from '@/config/pricing';
import { useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import Navbar from "@/components/onboarding/Navbar";
import HeroSection from "@/components/onboarding/HeroSection";

import TargetAudienceBadge from "@/components/onboarding/TargetAudienceBadge";
import InspectionTimeline from "@/components/onboarding/InspectionTimeline";
import ProblemSection from "@/components/onboarding/ProblemSection";
import SolutionSection from "@/components/onboarding/SolutionSection";
import ChironExplainerSection from "@/components/onboarding/ChironExplainerSection";
import WhatHappensWhenSection from "@/components/onboarding/WhatHappensWhenSection";
import ResponsibilitySection from "@/components/onboarding/ResponsibilitySection";
import ManagerWorkflowSection from "@/components/onboarding/ManagerWorkflowSection";
import DriverAppSection from "@/components/onboarding/DriverAppSection";
import DispatchSection from "@/components/onboarding/DispatchSection";
import BillingPeppolSection from "@/components/onboarding/BillingPeppolSection";
import AuditLogSection from "@/components/onboarding/AuditLogSection";
import StepsSection from "@/components/onboarding/StepsSection";
import WhyApexSection from "@/components/onboarding/WhyApexSection";
import FAQSection from "@/components/onboarding/FAQSection";
import PricingSection from "@/components/onboarding/PricingSection";
import RegistrationForm from "@/components/onboarding/RegistrationForm";
import Footer from "@/components/onboarding/Footer";
import WhatsAppButton from "@/components/WhatsAppButton";

import { useScrollHighlight } from "@/hooks/useScrollHighlight";
import { Badge } from "@/components/ui/badge";
import { Gift } from "lucide-react";

// SEO Components
import { PageSEO } from "@/components/seo/PageSEO";
import { 
  OrganizationSchema, 
  SoftwareApplicationSchema, 
  FAQPageSchema,
  
} from "@/components/seo/JsonLd";

const OnboardingPage = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const selection = readSignupPlan(searchParams);
  const formRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const { observe } = useScrollHighlight();

  const scrollToForm = (plan?: TierKey, billing: SignupPlan['billing'] = 'monthly') => {
    const validPlan: TierKey | undefined =
      typeof plan === 'string' && Object.prototype.hasOwnProperty.call(PRICING_TIERS, plan) ? plan : undefined;
    const validBilling: SignupPlan['billing'] = billing === 'yearly' ? 'yearly' : 'monthly';
    const next = new URLSearchParams(searchParams);
    if (validPlan) { next.set('plan', validPlan); next.set('billing', validBilling); }
    else { next.delete('plan'); next.delete('billing'); }
    setSearchParams(next, { replace: true, state: validPlan ? { plan: validPlan, billing: validBilling } : null });
    formRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  useEffect(() => {
    observe(pageRef.current);
  }, [observe]);

  useEffect(() => {
    if (location.hash === '#pricing') document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
    else if (searchParams.has('plan')) formRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [location.hash, searchParams]);

  // Get FAQs for schema
  const faqs = t('faq.items', { returnObjects: true }) as Array<{ question: string; answer: string }>;

  return (
    <div ref={pageRef} className="min-h-screen bg-background">
      {/* SEO Meta Tags - Optimized for "chiron taxi software" */}
      <PageSEO
        title="Chiron-ready taxiplatform met dispatch en Peppol-facturatie | APEX Tracker"
        description="APEX Tracker — het complete Chiron-platform voor Belgische taxibedrijven: real-time ritregistratie, dispatch, Peppol-facturatie via Stripe en een offline chauffeur-app. Audit-proof. Start met een 7-daagse gratis proefperiode; de eerste afschrijving gebeurt pas op dag 8."
        canonical="/"
        type="website"
      />

      {/* Organization Schema */}
      <OrganizationSchema
        name="APEX Tracker"
        url="https://apextracker.be"
        logo="https://apextracker.be/apex-logo.png"
        address={{
          streetAddress: "België",
          addressLocality: "Brussel",
          postalCode: "1000",
          addressCountry: "BE",
        }}
        contactPoint={{
          telephone: "+32 (0)2 123 45 67",
          email: "support@apextracker.be",
          contactType: "customer service",
        }}
      />

      {/* Software Application Schema */}
      <SoftwareApplicationSchema
        name="APEX Tracker"
        description="Automatische ritregistratie en Chiron-compliance software voor Vlaamse taxibedrijven"
        applicationCategory="BusinessApplication"
        operatingSystem="Web, iOS, Android"
        offers={{
          price: "14.99",
          priceCurrency: "EUR",
        }}
      />

      {/* FAQ Schema */}
      {faqs && faqs.length > 0 && <FAQPageSchema faqs={faqs} />}

      {/* Fixed Navigation */}
      <Navbar onScrollToSection={scrollToSection} />
      
      {/* Content wrapper with max-width for desktop readability */}
      <div className="max-w-[1400px] mx-auto">
        {/* 1. Hero - Beslisser-gericht, risicobesef */}
        <HeroSection onScrollToForm={scrollToForm} />
        
        {/* 3. Target Audience - Expliciete doelgroep */}
        <TargetAudienceBadge />
        
        {/* 4. Inspection Timeline - Risico visualisatie */}
        <InspectionTimeline />
        
        {/* 5. Problem Section - Pijnpunten */}
        <ProblemSection />
        
        {/* 6. Solution Section - APEX als oplossing */}
        <SolutionSection />
        
        {/* 7. Manager Workflow - "Hoe U Controle Krijgt" */}
        <ManagerWorkflowSection />
        
        {/* 8. Driver App - Verkleind, geruststellend */}
        <DriverAppSection />
        
        {/* 9. Technical Transparency - Chiron explainer */}
        <ChironExplainerSection />

        {/* 9b. Dispatch & operations */}
        <DispatchSection />

        {/* 9c. Billing & Peppol */}
        <BillingPeppolSection />

        {/* 9d. Audit log */}
        <AuditLogSection />

        {/* 10. What happens when... scenarios */}
        <WhatHappensWhenSection />
        
        {/* 11. Responsibility boundaries */}
        <ResponsibilitySection />
        
        {/* 12. How It Works - Process steps */}
        <StepsSection />
        
        {/* 15. Why APEX - Vergelijkingstabel */}
        <WhyApexSection />
        
        {/* 16. Pricing - Met differentiatie */}
        <PricingSection onScrollToForm={scrollToForm} initialBilling={selection.billing} />
        
        {/* 17. FAQ - Uitgebreid met compliance */}
        <section id="faq">
          <FAQSection />
        </section>
        
        {/* 18. Registration Form — 7-day Stripe trial */}
        <section ref={formRef} className="px-4 sm:px-6 py-16 md:py-24">
          <div className="max-w-xl mx-auto">
            <div className="text-center mb-8">
              <Badge variant="outline" className="gap-2 px-4 py-2 text-base border-primary/30 bg-primary/5">
                <Gift className="w-4 h-4 text-primary" />
                {t('freeTrial.badge', '7 dagen gratis proberen via Stripe')}
              </Badge>
              <h2 className="text-2xl md:text-3xl font-bold text-foreground mt-4 mb-2">
                {t('freeTrial.title', 'Start gratis met APEX Tracker')}
              </h2>
              <p className="text-muted-foreground">
                {t('freeTrial.subtitle', 'Start met een 7-daagse gratis proefperiode. U registreert uw betaalmethode bij aanvang; de eerste afschrijving gebeurt pas op dag 8. Opzegbaar op elk moment.')}
              </p>
            </div>
            
            <RegistrationForm formRef={formRef} selection={selection} hasChosenPlan={searchParams.has('plan')} onSelectionChange={(value) => scrollToForm(value.plan, value.billing)} />
          </div>
        </section>
      </div>
      
      {/* 19. Footer - Company credentials, legal links */}
      <Footer onScrollToForm={scrollToForm} />
      
      
      <WhatsAppButton />
    </div>
  );
};

export default OnboardingPage;
