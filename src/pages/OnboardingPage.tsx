import { useRef, useEffect } from "react";
import HeroSection from "@/components/onboarding/HeroSection";
import CompanyInfoSection from "@/components/onboarding/CompanyInfoSection";
import TrustBadgesBar from "@/components/onboarding/TrustBadgesBar";
import SocialProofSection from "@/components/onboarding/SocialProofSection";
import ProblemSection from "@/components/onboarding/ProblemSection";
import SolutionSection from "@/components/onboarding/SolutionSection";
import ChironExplainerSection from "@/components/onboarding/ChironExplainerSection";
import TestimonialsSection from "@/components/onboarding/TestimonialsSection";
import BenefitsSection from "@/components/onboarding/BenefitsSection";
import StepsSection from "@/components/onboarding/StepsSection";
import FeaturesPreview from "@/components/onboarding/FeaturesPreview";
import FAQSection from "@/components/onboarding/FAQSection";
import UrgencySection from "@/components/onboarding/UrgencySection";
import RegistrationForm from "@/components/onboarding/RegistrationForm";
import Footer from "@/components/onboarding/Footer";
import PricingSection from "@/components/onboarding/PricingSection";
import WhatsAppButton from "@/components/WhatsAppButton";
import { useScrollHighlight } from "@/hooks/useScrollHighlight";

const OnboardingPage = () => {
  const formRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const { observe } = useScrollHighlight();

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    observe(pageRef.current);
  }, [observe]);

  return (
    <div ref={pageRef} className="min-h-screen bg-background">
      {/* 1. Hero - Simplified, focus on value prop */}
      <HeroSection onScrollToForm={scrollToForm} />
      
      {/* 2. Company Info + Trust Badges - Authority & legitimacy */}
      <CompanyInfoSection />
      <TrustBadgesBar />
      
      {/* 3. Live Statistics - Social proof with real numbers */}
      <SocialProofSection />
      
      {/* 4. Problem Section - Pain points */}
      <ProblemSection />
      
      {/* 5. Solution + Chiron Explainer - Technical transparency */}
      <SolutionSection />
      <ChironExplainerSection />
      
      {/* 6. Testimonials - Social proof from customers */}
      <TestimonialsSection />
      
      {/* 7. How It Works - Process clarity */}
      <StepsSection />
      
      {/* 8. Benefits - Feature highlights */}
      <BenefitsSection />
      
      {/* 9. Features Preview - Visual demo */}
      <FeaturesPreview />
      
      {/* 10. Pricing - Transparent costs */}
      <PricingSection onScrollToForm={scrollToForm} />
      
      {/* 11. FAQ - Extended with edge cases */}
      <FAQSection />
      
      {/* 12. Urgency + Registration */}
      <UrgencySection onScrollToForm={scrollToForm} />
      <RegistrationForm formRef={formRef} />
      
      {/* 13. Footer - Extended with company details */}
      <Footer onScrollToForm={scrollToForm} />
      
      <WhatsAppButton />
    </div>
  );
};

export default OnboardingPage;
