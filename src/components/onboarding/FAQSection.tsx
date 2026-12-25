import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { SectionHeading } from './SectionHeading';

const INITIAL_COUNT = 6;

const FAQSection = () => {
  const { t } = useTranslation();
  const [showAll, setShowAll] = useState(false);
  const faqs = t('faq.items', { returnObjects: true }) as Array<{ question: string; answer: string }>;
  const visibleFaqs = showAll ? faqs : faqs.slice(0, INITIAL_COUNT);

  return (
    <div className="px-5 py-16 sm:px-8 md:py-24">
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
        <SectionHeading title={t('faq.title')} subtitle={t('faq.subtitle')} />
        <div>
          <Accordion type="single" collapsible className="border-t border-border">
            {visibleFaqs.map((faq, index) => (
              <AccordionItem key={faq.question} value={`item-${index}`}>
                <AccordionTrigger className="py-5 text-left text-base font-medium md:text-lg">{faq.question}</AccordionTrigger>
                <AccordionContent className="max-w-2xl pb-5 text-base leading-relaxed text-muted-foreground">{faq.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          {faqs.length > INITIAL_COUNT && (
            <Button variant="outline" size="lg" className="mt-8" aria-expanded={showAll} onClick={() => setShowAll((value) => !value)}>
              {t(showAll ? 'home.faqLess' : 'home.faqMore')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default FAQSection;
