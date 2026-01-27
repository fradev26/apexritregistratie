import { useRef, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Navbar from "@/components/onboarding/Navbar";
import HeroSection from "@/components/onboarding/HeroSection";
import InspectionTimeline from "@/components/onboarding/InspectionTimeline";
import ProblemSection from "@/components/onboarding/ProblemSection";
import SolutionSection from "@/components/onboarding/SolutionSection";
import ChironExplainerSection from "@/components/onboarding/ChironExplainerSection";
import WhatHappensWhenSection from "@/components/onboarding/WhatHappensWhenSection";
import ResponsibilitySection from "@/components/onboarding/ResponsibilitySection";
import StepsSection from "@/components/onboarding/StepsSection";
import TestimonialsSection from "@/components/onboarding/TestimonialsSection";
import FeaturesPreview from "@/components/onboarding/FeaturesPreview";
import FAQSection from "@/components/onboarding/FAQSection";
import PricingSection from "@/components/onboarding/PricingSection";
import DemoRequestForm from "@/components/onboarding/DemoRequestForm";
import RegistrationForm from "@/components/onboarding/RegistrationForm";
import Footer from "@/components/onboarding/Footer";
import WhatsAppButton from "@/components/WhatsAppButton";
import MobileStickyCTA from "@/components/onboarding/MobileStickyCTA";
import { useScrollHighlight } from "@/hooks/useScrollHighlight";
import { useIsMobile } from "@/hooks/use-mobile";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar, Building2 } from "lucide-react";

const OnboardingPage = () => {
  const { t } = useTranslation();
  const formRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const { observe } = useScrollHighlight();
  const isMobile = useIsMobile();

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
        {/* 1. Hero - Legal problem first, company credentials */}
        <HeroSection onScrollToForm={scrollToForm} />
        
        {/* 2. Inspection Timeline - What happens at control */}
        <InspectionTimeline />
        
        {/* 3. Problem Section - Pain points with scenarios */}
        <ProblemSection />
        
        {/* 4. Solution Section */}
        <SolutionSection />
        
        {/* 5. Technical Transparency - Chiron explainer */}
        <ChironExplainerSection />
        
        {/* 6. What happens when... scenarios */}
        <WhatHappensWhenSection />
        
        {/* 7. Responsibility boundaries */}
        <ResponsibilitySection />
        
        {/* 8. How It Works - Process steps */}
        <StepsSection />
        
        {/* 9. Testimonials - Professional compliance outcomes */}
        <TestimonialsSection />
        
        {/* 10. Features Preview - Outcome-focused */}
        <FeaturesPreview />
        
        {/* 11. Pricing - Simplified */}
        <PricingSection onScrollToForm={scrollToForm} />
        
        {/* 12. FAQ - Extended with edge cases */}
        <section id="faq">
          <FAQSection />
        </section>
        
        {/* 13. Dual Form Section: Demo Request + Direct Registration */}
        <section ref={formRef} className="px-4 sm:px-6 py-16 md:py-24">
          <div className="max-w-5xl mx-auto">
            {/* Section Header */}
            <div className="text-center mb-8 md:mb-12">
              <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-3">
                {t('formSection.title', 'Kies uw startpunt')}
              </h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                {t('formSection.subtitle', 'Vraag een vrijblijvende demo aan of start direct met registreren')}
              </p>
            </div>

            {/* Desktop: Side by side */}
            {!isMobile && (
              <div className="grid md:grid-cols-2 gap-6 lg:gap-8">
                <div className="flex flex-col">
                  <DemoRequestForm />
                </div>
                <div className="flex flex-col">
                  <RegistrationForm formRef={formRef} />
                </div>
              </div>
            )}

            {/* Mobile: Tabs */}
            {isMobile && (
              <Tabs defaultValue="demo" className="w-full">
                <TabsList className="grid w-full grid-cols-2 mb-6">
                  <TabsTrigger value="demo" className="gap-2">
                    <Calendar className="w-4 h-4" />
                    {t('formSection.tabs.demo', 'Demo')}
                  </TabsTrigger>
                  <TabsTrigger value="register" className="gap-2">
                    <Building2 className="w-4 h-4" />
                    {t('formSection.tabs.register', 'Registreren')}
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="demo" className="mt-0">
                  <DemoRequestForm />
                </TabsContent>
                <TabsContent value="register" className="mt-0">
                  <RegistrationForm formRef={formRef} />
                </TabsContent>
              </Tabs>
            )}
          </div>
        </section>
      </div>
      
      {/* 14. Footer - Company credentials, legal links */}
      <Footer onScrollToForm={scrollToForm} />
      
      {/* Mobile Sticky CTA */}
      <MobileStickyCTA onScrollToForm={scrollToForm} formSectionRef={formRef} />
      
      <WhatsAppButton />
    </div>
  );
};

export default OnboardingPage;
