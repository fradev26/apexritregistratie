import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useIsMobile } from "@/hooks/use-mobile";

interface MobileStickyCTAProps {
  onScrollToForm: () => void;
  formSectionRef?: React.RefObject<HTMLDivElement>;
}

const MobileStickyCTA = ({ onScrollToForm, formSectionRef }: MobileStickyCTAProps) => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;
      const heroHeight = window.innerHeight * 0.6;
      
      // Show after scrolling past hero
      const shouldShow = scrollY > heroHeight;
      
      // Hide when form section is in view
      if (formSectionRef?.current) {
        const formRect = formSectionRef.current.getBoundingClientRect();
        const formInView = formRect.top < window.innerHeight && formRect.bottom > 0;
        setIsVisible(shouldShow && !formInView);
      } else {
        setIsVisible(shouldShow);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, [formSectionRef]);

  if (!isMobile || !isVisible) return null;

  return (
    <div 
      className="fixed bottom-0 left-0 right-0 z-50 p-4 pb-safe glass-effect border-t border-border/50"
      style={{ 
        animation: 'slideUp 0.3s ease-out',
      }}
    >
      <Button 
        onClick={onScrollToForm}
        size="lg"
        className="w-full gap-2 py-6 text-base font-medium"
      >
        {t('demoRequest.submit')}
        <ArrowRight className="w-5 h-5" />
      </Button>
    </div>
  );
};

export default MobileStickyCTA;
