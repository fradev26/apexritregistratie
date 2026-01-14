import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  {
    question: "Is ritregistratie via Chiron verplicht?",
    answer: "Ja, elke Vlaamse taxiexploitant is wettelijk verplicht om ritten te registreren via de Chiron API. Dit is vastgelegd in het Vlaams Decreet betreffende het individueel bezoldigd personenvervoer."
  },
  {
    question: "Kost het veel tijd om APEX Tracker op te zetten?",
    answer: "De setup bestaat uit een paar eenvoudige stappen: registratie, API-koppeling, en het toevoegen van voertuigen en chauffeurs. Wij begeleiden u bij elke stap en staan klaar om te helpen."
  },
  {
    question: "Wat kost APEX Tracker?",
    answer: "APEX Tracker werkt met een maandelijks abonnement per voertuig. De basisprijs is €69,95 excl. BTW per voertuig. Bij meerdere voertuigen geldt staffelkorting: 2-5 voertuigen €59,95, 6-10 voertuigen €49,95, en 11+ voertuigen €39,95 per voertuig. Meerdere chauffeurs kunnen hetzelfde voertuig delen zonder extra kosten."
  },
  {
    question: "Is mijn data veilig?",
    answer: "Absoluut. Wij gebruiken bankwaardige encryptie (AES-256) en voldoen aan alle GDPR-vereisten. Uw data wordt opgeslagen in beveiligde Europese datacenters."
  },
  {
    question: "Wat als er geen internetverbinding is?",
    answer: "De APEX Tracker app werkt volledig offline. Ritten worden lokaal opgeslagen op het toestel van de chauffeur en automatisch gesynchroniseerd zodra er weer verbinding is."
  },
  {
    question: "Kan ik APEX Tracker eerst uitproberen?",
    answer: "Ja! Na registratie kunt u direct aan de slag en het platform verkennen. We begeleiden u bij elke stap van de setup."
  }
];

const FAQSection = () => {
  return (
    <section className="px-6 py-24">
      <div className="max-w-3xl mx-auto">
        {/* Section header */}
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
            Veelgestelde vragen
          </h2>
          <p className="text-muted-foreground text-lg">
            Alles wat u moet weten over APEX Tracker
          </p>
        </div>

        {/* FAQ Accordion */}
        <Accordion type="single" collapsible className="w-full">
          {faqs.map((faq, index) => (
            <AccordionItem key={index} value={`item-${index}`} className="border-border/50">
              <AccordionTrigger className="text-left text-foreground hover:text-primary">
                {faq.question}
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">
                {faq.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
};

export default FAQSection;
