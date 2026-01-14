import { useRef } from "react";
import HeroSection from "@/components/onboarding/HeroSection";
import BenefitsSection from "@/components/onboarding/BenefitsSection";
import StepsSection from "@/components/onboarding/StepsSection";
import FeaturesPreview from "@/components/onboarding/FeaturesPreview";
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
      <BenefitsSection />
      <StepsSection />
      <FeaturesPreview />
      <RegistrationForm formRef={formRef} />
      <Footer />
    </div>
  );
};

export default OnboardingPage;
