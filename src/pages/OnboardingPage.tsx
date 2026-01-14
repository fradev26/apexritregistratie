import { useRef } from "react";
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

const OnboardingPage = () => {
  const formRef = useRef<HTMLDivElement>(null);

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-background">
      <HeroSection onScrollToForm={scrollToForm} />
      <ProblemSection />
      <SolutionSection />
      <BenefitsSection />
      <StepsSection />
      <FeaturesPreview />
      <SocialProofSection />
      <FAQSection />
      <UrgencySection onScrollToForm={scrollToForm} />
      <RegistrationForm formRef={formRef} />
      <Footer onScrollToForm={scrollToForm} />
    </div>
  );
};

export default OnboardingPage;
