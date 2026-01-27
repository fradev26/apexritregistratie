import { useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import Navbar from "@/components/onboarding/Navbar";
import HeroSection from "@/components/onboarding/HeroSection";
import TrustBar from "@/components/onboarding/TrustBar";
import TargetAudienceBadge from "@/components/onboarding/TargetAudienceBadge";
import InspectionTimeline from "@/components/onboarding/InspectionTimeline";
import ProblemSection from "@/components/onboarding/ProblemSection";
import SolutionSection from "@/components/onboarding/SolutionSection";
import ChironExplainerSection from "@/components/onboarding/ChironExplainerSection";
import WhatHappensWhenSection from "@/components/onboarding/WhatHappensWhenSection";
import ResponsibilitySection from "@/components/onboarding/ResponsibilitySection";
import ManagerWorkflowSection from "@/components/onboarding/ManagerWorkflowSection";
import DriverAppSection from "@/components/onboarding/DriverAppSection";
import StepsSection from "@/components/onboarding/StepsSection";
import TestimonialsSection from "@/components/onboarding/TestimonialsSection";
import CaseStudySection from "@/components/onboarding/CaseStudySection";
import WhyApexSection from "@/components/onboarding/WhyApexSection";
import FAQSection from "@/components/onboarding/FAQSection";
import PricingSection from "@/components/onboarding/PricingSection";
import RegistrationForm from "@/components/onboarding/RegistrationForm";
import Footer from "@/components/onboarding/Footer";
import WhatsAppButton from "@/components/WhatsAppButton";
import MobileStickyCTA from "@/components/onboarding/MobileStickyCTA";
import { useScrollHighlight } from "@/hooks/useScrollHighlight";
import { Badge } from "@/components/ui/badge";
import { Gift } from "lucide-react";

const OnboardingPage = () => {
  const { t } = useTranslation();
  const formRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const { observe } = useScrollHighlight();

  const scrollToForm = () => {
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

  return (
    <div ref={pageRef} className="min-h-screen bg-background">
      {/* Fixed Navigation */}
      <Navbar onScrollToSection={scrollToSection} />
      
      {/* Content wrapper with max-width for desktop readability */}
      <div className="max-w-[1400px] mx-auto">
        {/* 1. Hero - Beslisser-gericht, risicobesef */}
        <HeroSection onScrollToForm={scrollToForm} />
        
        {/* 2. Trust Bar - Logo's, certificeringen, live stats */}
        <TrustBar />
        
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
        
        {/* 10. What happens when... scenarios */}
        <WhatHappensWhenSection />
        
        {/* 11. Responsibility boundaries */}
        <ResponsibilitySection />
        
        {/* 12. How It Works - Process steps */}
        <StepsSection />
        
        {/* 13. Case Study / Success Story */}
        <CaseStudySection />
        
        {/* 14. Testimonials - Professional compliance outcomes */}
        <TestimonialsSection />
        
        {/* 15. Why APEX - Vergelijkingstabel */}
        <WhyApexSection />
        
        {/* 16. Pricing - Met differentiatie */}
        <PricingSection onScrollToForm={scrollToForm} />
        
        {/* 17. FAQ - Uitgebreid met compliance */}
        <section id="faq">
          <FAQSection />
        </section>
        
        {/* 18. Registration Form with Free Trial Badge */}
        <section ref={formRef} className="px-4 sm:px-6 py-16 md:py-24">
          <div className="max-w-xl mx-auto">
            {/* Free Trial Banner */}
            <div className="text-center mb-8">
              <Badge variant="outline" className="gap-2 px-4 py-2 text-base border-primary/30 bg-primary/5">
                <Gift className="w-4 h-4 text-primary" />
                {t('freeTrial.badge', '7 dagen gratis uitproberen')}
              </Badge>
              <h2 className="text-2xl md:text-3xl font-bold text-foreground mt-4 mb-2">
                {t('freeTrial.title', 'Start uw gratis proefperiode')}
              </h2>
              <p className="text-muted-foreground">
                {t('freeTrial.subtitle', 'Geen betaalgegevens nodig. Volledige toegang gedurende 7 dagen.')}
              </p>
            </div>
            
            <RegistrationForm formRef={formRef} />
          </div>
        </section>
      </div>
      
      {/* 19. Footer - Company credentials, legal links */}
      <Footer onScrollToForm={scrollToForm} />
      
      {/* Mobile Sticky CTA */}
      <MobileStickyCTA onScrollToForm={scrollToForm} formSectionRef={formRef} />
      
      <WhatsAppButton />
    </div>
  );
};

export default OnboardingPage;
