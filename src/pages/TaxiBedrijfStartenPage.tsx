import { REGISTRATION_PATH } from '@/config/signupLinks';
import { WhatsAppLink } from "@/components/WhatsAppLink";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, Check, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';
import { CookieSettingsButton } from '@/components/CookieSettingsButton';
import { PageSEO } from '@/components/seo/PageSEO';
import { BreadcrumbSchema, FAQPageSchema } from '@/components/seo/JsonLd';
import { startupFaqs, startupPackages, startupPricing } from '@/data/taxiStartup';
import apexLogo from '@/assets/apex-logo.png';

const steps = [
  { title: 'Je onderneming oprichten', items: [
    'Kies een rechtsvorm (eenmanszaak of vennootschap) en schrijf je in bij de Kruispuntbank van Ondernemingen (KBO) via een erkend ondernemingsloket, met taxivervoer als activiteit.',
    'Vraag een btw-nummer aan en sluit je aan bij een sociaal verzekeringsfonds.',
    'Een attest bedrijfsbeheer is in Vlaanderen niet meer nodig.',
    'Tip: neem een erkende accountant onder de arm voor je boekhouding en aangiftes.',
  ] },
  { title: 'Je documenten verzamelen', intro: 'Voor elke zaakvoerder (en, bij een vennootschap, ook voor de vennootschap):', items: [
    'Kopie van de identiteitskaart (voor- en achterkant)',
    'Uittreksel uit het strafregister (model 596.1-27)',
    'Attest van FOD Financiën dat je geen fiscale schulden hebt',
    'Attest van de RSZ dat je geen sociale schulden hebt (zonder personeel: een attest van niet-inschrijving)',
  ], note: 'Ook als nieuwe onderneming heb je die attesten nodig.' },
  { title: 'Je voertuig in orde brengen', items: [
    'Inschrijving met een T-X-nummerplaat (T-L alleen voor voertuigen die uitsluitend ceremonieel vervoer doen)',
    "Geldig keuringsbewijs (taxi’s worden elke 12 maanden gekeurd)",
    'Gelijkvormigheidsattest (COC), daarmee wordt de milieunorm gecontroleerd',
    'Verzekeringspolis en witte verzekeringskaart (internationale verzekeringskaart)',
    'Bewijs van eigendom: aankoopfactuur, afbetalings- of leasingcontract',
    'Het voertuig moet voldoen aan de ecoscore-eis: voor een voertuig tot 5 zitplaatsen dat na 1 januari 2025 als taxi wordt ingeschreven minimaal 74 (meer dan 5 zitplaatsen: 67; minibus: 55). Vanaf 2030 moeten nieuw ingeschreven taxi’s emissievrij zijn.',
  ], external: { href: 'https://ecoscore.be', label: 'Bereken de ecoscore op ecoscore.be' } },
  { title: 'Bewijs dat je een dienststaat en vervoerbewijs kunt opmaken', items: [
    'De gemeente vraagt een bewijs dat je een dienststaat en vervoerbewijs kunt opmaken: een screenshot, attest of contract van een app, of bij een taximeter een afgedrukt vervoerbewijs en dienststaat van een testrit.',
  ], link: { href: '/', label: 'Met APEX Tracker heb je dat bewijs meteen' } },
  { title: 'De vergunning aanvragen via Centaurus', items: [
    'Je dient de aanvraag online in via het platform Centaurus, bij de gemeente van je exploitatiezetel.',
    'De gemeente beslist binnen 45 dagen nadat alle documenten correct zijn ingediend. Een volledig dossier scheelt dus veel tijd.',
    'De vergunning is 5 jaar geldig en geldt in heel Vlaanderen.',
    'Jaarlijkse vergoeding per voertuig (2026): € 312,48 voor een emissievrij voertuig, € 437,47 voor andere taxivoertuigen. Bedragen worden jaarlijks geïndexeerd.',
    'Daarna: elk jaar een nieuw uittreksel uit het strafregister opladen in Centaurus, en wijzigingen (adres, zaakvoerder, voertuig) melden.',
  ] },
  { title: 'De bestuurderspas voor elke chauffeur', intro: 'Ook voor jezelf als je zelf rijdt.', items: [
    'Minimaal 21 jaar',
    'Rijbewijs met geneeskundige geschiktheid (vak 12 op de achterkant)',
    'Uittreksel uit het strafregister (model 596.1-28)',
    'Nederlands op niveau B1 (A2 volstaat om de pas te krijgen, B1 moet je binnen 2 jaar halen)',
    'Aanvragen via Centaurus of je gemeente; beslissing binnen 20 dagen na een volledig dossier; kost € 25; 5 jaar geldig',
  ] },
  { title: 'Aansluiten op Chiron', items: [
    'Als uitbater van een taxidienst moet je je ritgegevens doorsturen naar de rittendatabank Chiron. Rijd je via Uber of Bolt, dan moet je voertuig ook gekoppeld zijn aan Chiron.',
    'De aansluiting gebeurt in drie stappen: registreren in de testomgeving, testberichten versturen, en dan registreren in de productieomgeving.',
  ], link: { href: '/chiron-koppeling', label: 'APEX Tracker doet die koppeling en registreert elke rit automatisch' } },
];

const sources = [
  { label: 'Vergunning voor taxidiensten', href: 'https://www.vlaanderen.be/taxi/vergunning-voor-taxidiensten' },
  { label: 'Bestuurderspas', href: 'https://www.vlaanderen.be/taxi/bestuurderspas-individueel-bezoldigd-personenvervoer' },
  { label: 'Rittendatabank Chiron', href: 'https://www.vlaanderen.be/taxi/rittendatabank-chiron' },
  { label: 'Taxi: soorten en voorwaarden', href: 'https://www.vlaanderen.be/taxi/taxi-soorten-en-voorwaarden' },
];

export default function TaxiBedrijfStartenPage() {
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  return (
    <div className="min-h-screen bg-background text-foreground" lang="nl">
      <PageSEO title="Taxibedrijf starten in Vlaanderen: vergunning, bestuurderspas en Chiron | APEX Tracker" description="Stappenplan om een taxibedrijf te starten in Vlaanderen: onderneming, IBP-vergunning via Centaurus, voertuig, bestuurderspas en Chiron. Met opstartbegeleiding door Jasper Descamps." canonical="/taxibedrijf-starten" hreflangs={[{ lang: 'nl', url: 'https://apextracker.be/taxibedrijf-starten' }]} />
      <BreadcrumbSchema items={[{ name: 'Home', url: 'https://apextracker.be' }, { name: 'Taxibedrijf starten', url: 'https://apextracker.be/taxibedrijf-starten' }]} />
      <FAQPageSchema faqs={startupFaqs} />
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2 shrink-0"><img src={apexLogo} alt="" className="h-8 w-8" /><span className="font-bold text-base sm:text-xl text-primary whitespace-nowrap">APEX Tracker</span></Link>
          <div className="flex items-center gap-1 sm:gap-2"><LanguageSwitcher variant="ghost" /><ThemeToggle /><Button asChild className="hidden sm:inline-flex"><Link to={REGISTRATION_PATH}>Start nu</Link></Button></div>
        </div>
      </header>
      <main>
        <section className="px-6 py-14 md:py-20 border-b border-border">
          <div className="max-w-4xl mx-auto text-center">
            <img src={apexLogo} alt="APEX Tracker" className="h-14 w-14 mx-auto mb-6" />
            <h1 className="text-3xl md:text-5xl font-bold leading-tight mb-6">Een taxibedrijf starten in Vlaanderen</h1>
            <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">Het volledige stappenplan: van onderneming tot vergunning, en Chiron in orde vanaf je eerste rit.</p>
            <div className="flex flex-wrap justify-center gap-3"><Button size="lg" onClick={() => scrollTo('stappenplan')}>Bekijk het stappenplan<ArrowDown className="w-4 h-4 ml-2" /></Button><Button variant="outline" size="lg" onClick={() => scrollTo('opstartbegeleiding')}>Opstartbegeleiding (vanaf €495 excl. btw)</Button></div>
          </div>
        </section>
        <section id="stappenplan" className="px-4 sm:px-6 py-14 md:py-16 scroll-mt-24">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-2xl md:text-3xl font-bold mb-5">Het stappenplan</h2>
            <p className="text-muted-foreground leading-relaxed mb-8">Sinds 2020 heb je in Vlaanderen één vergunning nodig voor individueel bezoldigd personenvervoer (IBP). Die geldt voor straattaxi, standplaatstaxi, ceremonieel vervoer en openbaarvervoertaxi. Je vraagt ze aan bij de gemeente waar je exploitatiezetel ligt.</p>
            <div className="space-y-5">{steps.map((step, index) => <Card key={step.title} className="rounded-lg"><CardHeader><div className="flex items-start gap-4"><span className="h-9 w-9 shrink-0 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center">{index + 1}</span><CardTitle className="text-xl leading-snug pt-1">{step.title}</CardTitle></div></CardHeader><CardContent className="space-y-4">{step.intro && <p className="font-medium">{step.intro}</p>}<ul className="list-disc pl-5 space-y-3 text-muted-foreground leading-relaxed">{step.items.map(item => <li key={item}>{item}</li>)}</ul>{step.note && <p className="text-sm font-medium">{step.note}</p>}{step.link && <Link to={step.link.href} className="text-primary underline underline-offset-4 block">{step.link.label}</Link>}{step.external && <a href={step.external.href} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4 inline-flex items-center gap-2">{step.external.label}<ExternalLink className="w-4 h-4" /></a>}</CardContent></Card>)}</div>
            <aside className="mt-8 border-l-2 border-primary pl-5 space-y-4 text-sm text-muted-foreground leading-relaxed"><p><strong className="text-foreground">Lokale regels:</strong> Sommige steden hebben extra regels, bijvoorbeeld voor taxistandplaatsen (in Gent is daarvoor een aparte machtiging nodig, met een wachtlijst). Vraag het na bij je gemeente.</p><p>Laatst gecontroleerd: 11 november 2026. Bronnen: <a href="https://www.vlaanderen.be/taxi" target="_blank" rel="noreferrer" className="text-primary underline">vlaanderen.be/taxi</a>, <a href="https://codex.vlaanderen.be" target="_blank" rel="noreferrer" className="text-primary underline">codex.vlaanderen.be</a>.</p><ul className="flex flex-wrap gap-x-5 gap-y-2">{sources.map(source => <li key={source.href}><a href={source.href} target="_blank" rel="noreferrer" className="underline hover:text-primary">{source.label}</a></li>)}</ul></aside>
          </div>
        </section>
        <section className="px-6 py-12 bg-muted/30"><div className="max-w-4xl mx-auto"><h2 className="text-2xl font-bold mb-4">Waarom het vaak lang duurt</h2><p className="text-muted-foreground text-lg leading-relaxed">De termijn van 45 dagen start pas als je dossier volledig is. Elk ontbrekend of fout document betekent een nieuwe ronde, en elke week vertraging is een week zonder inkomsten.</p></div></section>
        <section id="opstartbegeleiding" className="px-4 sm:px-6 py-14 md:py-16 scroll-mt-24"><div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold mb-6">Liever begeleid? Wij zetten je dossier in één keer correct klaar.</h2>
          <div className="flex items-center gap-3 mb-8"><span className="w-12 h-12 shrink-0 rounded-full bg-primary/10 text-primary font-semibold flex items-center justify-center" aria-hidden="true">JD</span><p className="text-muted-foreground">Je begeleider: <strong className="text-foreground">Jasper Descamps</strong>, oprichter van APEX Tracker.</p></div>
          <div className="grid md:grid-cols-2 gap-5">{startupPackages.map(pack => <Card key={pack.name} className={`rounded-lg ${pack.recommended ? 'border-primary' : 'border-border'}`}><CardHeader><div className="flex items-center justify-between gap-2"><CardTitle className="text-xl">{pack.name}</CardTitle>{pack.recommended && <Badge>Aanrader</Badge>}</div><p className="pt-3"><span className="text-4xl font-bold">€ {pack.price}</span><span className="text-sm text-muted-foreground ml-2">excl. btw</span></p></CardHeader><CardContent><ul className="space-y-4 text-muted-foreground">{pack.features.map(feature => <li key={feature} className="flex items-start gap-3"><Check className="w-4 h-4 mt-1 shrink-0 text-primary" /><span>{feature}</span></li>)}</ul></CardContent></Card>)}</div>
          <p className="text-sm text-muted-foreground mt-6 leading-relaxed">Prijzen voor {startupPricing.includedManagers} zaakvoerder en {startupPricing.includedVehicles} voertuig. Extra voertuig: € {startupPricing.extraVehicle} excl. btw. Extra zaakvoerder: € {startupPricing.extraManager} excl. btw. Betaling: {startupPricing.startPaymentPercent}% bij de start, {startupPricing.readyPaymentPercent}% wanneer je dossier klaar is om in te dienen.</p>
          <p className="text-sm text-muted-foreground mt-2 leading-relaxed">Opstartbegeleiding wordt geleverd en gefactureerd door Frades BV, volgens artikel 12 van onze <Link to="/algemene-voorwaarden" className="underline">algemene voorwaarden</Link>. De opdracht start bij het intakegesprek en staat los van je abonnement.</p>
          <Button size="lg" className="mt-6 h-auto whitespace-normal py-3" asChild><WhatsAppLink topic="startup" className="gap-2"><WhatsAppIcon className="w-4 h-4 shrink-0" />Vraag opstartbegeleiding aan via WhatsApp</WhatsAppLink></Button>
          <aside className="mt-10 border-t border-border pt-6"><h3 className="text-xl font-semibold mb-4">Wat we niet doen</h3><ul className="list-disc pl-5 space-y-3 text-muted-foreground"><li>We dienen je aanvraag niet in met jouw itsme of eID: dat doe je zelf, wij bereiden alles voor.</li><li>De beslissing ligt bij de gemeente. We garanderen een volledig en correct dossier, geen vergunning.</li><li>Boekhouding, belastingaangiftes en verzekeringen regel je met een erkende accountant en verzekeraar.</li></ul></aside>
        </div></section>
        <section className="px-6 py-14 bg-muted/30"><div className="max-w-3xl mx-auto"><h2 className="text-2xl md:text-3xl font-bold mb-6">Veelgestelde vragen</h2><Accordion type="single" collapsible>{startupFaqs.map((faq, index) => <AccordionItem key={faq.question} value={`faq-${index}`}><AccordionTrigger className="text-left">{faq.question}</AccordionTrigger><AccordionContent className="text-muted-foreground leading-relaxed">{faq.answer}{faq.pricingLink && <Link to="/#pricing" className="text-primary underline ml-2">Bekijk prijzen</Link>}</AccordionContent></AccordionItem>)}</Accordion></div></section>
      </main>
      <footer className="px-6 py-8 border-t border-border"><div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4"><Link to="/" className="flex items-center gap-2"><img src={apexLogo} alt="" className="h-6 w-6" /><span className="text-sm text-muted-foreground">© {new Date().getFullYear()} APEX Tracker · Frades BV</span></Link><div className="flex flex-wrap justify-center gap-4 text-sm"><Link to="/algemene-voorwaarden" className="text-muted-foreground hover:text-primary">Algemene Voorwaarden</Link><Link to="/privacybeleid" className="text-muted-foreground hover:text-primary">Privacybeleid</Link><Link to="/cookiebeleid" className="text-muted-foreground hover:text-primary">Cookiebeleid</Link><Link to="/sla" className="text-muted-foreground hover:text-primary">SLA</Link><Button variant="link" className="h-auto p-0 text-muted-foreground" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>↑ Naar boven</Button></div></div><div className="flex justify-center mt-4"><CookieSettingsButton /></div></footer>
    </div>
  );
}