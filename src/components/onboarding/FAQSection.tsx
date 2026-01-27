import { useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useTranslation } from "react-i18next";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import { ChevronDown } from "lucide-react";

const FAQSection = () => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [showAll, setShowAll] = useState(false);

  const faqs = t('faq.items', { returnObjects: true }) as Array<{ question: string; answer: string }>;

  // On mobile, show only first 5 FAQs initially
  const visibleFaqs = isMobile && !showAll ? faqs.slice(0, 5) : faqs;

  return (
    <section className="px-4 sm:px-6 py-16 md:py-24">
      <div className="max-w-3xl mx-auto">
        {/* Section header */}
        <div className="text-center mb-8 md:mb-12">
          <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-foreground mb-3 md:mb-4">
            {t('faq.title')}
          </h2>
          <p className="text-sm md:text-base lg:text-lg text-muted-foreground">
            {t('faq.subtitle')}
          </p>
        </div>

        {/* FAQ Accordion */}
        <Accordion type="single" collapsible className="w-full">
          {visibleFaqs.map((faq, index) => (
            <AccordionItem key={index} value={`item-${index}`} className="border-border/50">
              <AccordionTrigger className="text-left text-sm md:text-base text-foreground hover:text-primary py-4">
                {faq.question}
              </AccordionTrigger>
              <AccordionContent className="text-sm md:text-base text-muted-foreground leading-relaxed pb-4">
                {faq.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>

        {/* Show more button - mobile only */}
        {isMobile && !showAll && faqs.length > 5 && (
          <div className="flex justify-center mt-6">
            <Button
              variant="outline"
              onClick={() => setShowAll(true)}
              className="gap-2"
            >
              {t('common.showMore', 'Alle vragen bekijken')}
              <ChevronDown className="w-4 h-4" />
            </Button>
          </div>
        )}
      </div>
    </section>
  );
};

export default FAQSection;
