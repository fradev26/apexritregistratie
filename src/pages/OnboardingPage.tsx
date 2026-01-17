import { useRef, useEffect } from "react";
import HeroSection from "@/components/onboarding/HeroSection";
import ProblemSection from "@/components/onboarding/ProblemSection";
import SolutionSection from "@/components/onboarding/SolutionSection";
import BenefitsSection from "@/components/onboarding/BenefitsSection";
import StepsSection from "@/components/onboarding/StepsSection";
import FeaturesPreview from "@/components/onboarding/FeaturesPreview";
import SocialProofSection from "@/components/onboarding/SocialProofSection";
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
      <HeroSection onScrollToForm={scrollToForm} />
      <SocialProofSection />
      <ProblemSection />
      <SolutionSection />
      <BenefitsSection />
      <PricingSection onScrollToForm={scrollToForm} />
      <StepsSection />
      <FeaturesPreview />
      <FAQSection />
      <UrgencySection onScrollToForm={scrollToForm} />
      <RegistrationForm formRef={formRef} />
      <Footer onScrollToForm={scrollToForm} />
      <WhatsAppButton />
    </div>
  );
};

export default OnboardingPage;
