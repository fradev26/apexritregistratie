import { REGISTRATION_PATH } from '@/config/signupLinks';
import { WhatsAppLink } from "@/components/WhatsAppLink";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { useRef, useState } from "react";
import { getTierByVehicleCount } from "@/config/pricing";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { Slider } from "@/components/ui/slider";
import { CheckCircle2, XCircle, ArrowRight, Smartphone, Wrench, RefreshCw, Zap, Car, AlertTriangle, HelpCircle, Euro, Clock, Wifi, WifiOff, Shield, Users } from "lucide-react";
import Navbar from "@/components/onboarding/Navbar";
import Footer from "@/components/onboarding/Footer";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, FAQPageSchema } from "@/components/seo/JsonLd";

const ChironDigitaalVsFysiekPage = () => {
  const { t } = useTranslation();
  const formRef = useRef<HTMLDivElement>(null);
  const [vehicleCount, setVehicleCount] = useState(3);

  const navigate = useNavigate();
  // Landing pages have no form of their own: go straight to the registration form.
  const scrollToForm = () => navigate(REGISTRATION_PATH);

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  // TCO Calculation
  const physicalCostPerVehicle = 1200;
  // Tarief volgt de centrale prijsconfiguratie (staffel op basis van het aantal voertuigen).
  const digitalMonthlyPerVehicle = getTierByVehicleCount(vehicleCount).monthly;
  const months = 36;
  
  const physicalTotal = vehicleCount * physicalCostPerVehicle;
  const digitalTotal = vehicleCount * digitalMonthlyPerVehicle * months;
  const breakEvenMonths = Math.ceil(physicalCostPerVehicle / digitalMonthlyPerVehicle);

  const faqs = [
    {
      question: t("chironDigitalVsPhysical.faq.q1.question"),
      answer: t("chironDigitalVsPhysical.faq.q1.answer")
    },
    {
      question: t("chironDigitalVsPhysical.faq.q2.question"),
      answer: t("chironDigitalVsPhysical.faq.q2.answer")
    },
    {
      question: t("chironDigitalVsPhysical.faq.q3.question"),
      answer: t("chironDigitalVsPhysical.faq.q3.answer")
    },
    {
      question: t("chironDigitalVsPhysical.faq.q4.question"),
      answer: t("chironDigitalVsPhysical.faq.q4.answer")
    },
    {
      question: t("chironDigitalVsPhysical.faq.q5.question"),
      answer: t("chironDigitalVsPhysical.faq.q5.answer")
    }
  ];

  const comparisonData = [
    {
      aspect: t("chironDigitalVsPhysical.comparison.purchaseCost"),
      physical: "€800-1500+",
      digital: "€39,95–€69,95/mnd",
      physicalBad: true
    },
    {
      aspect: t("chironDigitalVsPhysical.comparison.installation"),
      physical: t("chironDigitalVsPhysical.comparison.garageVisit"),
      digital: t("chironDigitalVsPhysical.comparison.fiveMinSetup"),
      physicalBad: true
    },
    {
      aspect: t("chironDigitalVsPhysical.comparison.updates"),
      physical: t("chironDigitalVsPhysical.comparison.recallWorkshop"),
      digital: t("chironDigitalVsPhysical.comparison.automaticRealtime"),
      physicalBad: true
    },
    {
      aspect: t("chironDigitalVsPhysical.comparison.flexibility"),
      physical: t("chironDigitalVsPhysical.comparison.fixedInVehicle"),
      digital: t("chironDigitalVsPhysical.comparison.worksOnAnySmartphone"),
      physicalBad: true
    },
    {
      aspect: t("chironDigitalVsPhysical.comparison.vehicleReplacement"),
      physical: t("chironDigitalVsPhysical.comparison.newPurchaseOrDismount"),
      digital: t("chironDigitalVsPhysical.comparison.transferAccount"),
      physicalBad: true
    },
    {
      aspect: t("chironDigitalVsPhysical.comparison.malfunctions"),
      physical: t("chironDigitalVsPhysical.comparison.hardwareRepair"),
      digital: t("chironDigitalVsPhysical.comparison.softwareFixHours"),
      physicalBad: true
    },
    {
      aspect: t("chironDigitalVsPhysical.comparison.offlineMode"),
      physical: t("chironDigitalVsPhysical.comparison.limited"),
      digital: t("chironDigitalVsPhysical.comparison.fullOfflineMode"),
      physicalBad: true
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* SEO */}
      <PageSEO
        title={t("chironDigitalVsPhysical.seo.title")}
        description={t("chironDigitalVsPhysical.seo.description")}
        canonical="/chiron-digitaal-vs-fysiek"
        type="article"
      />
      
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "https://apextracker.be" },
          { name: t("chironDigitalVsPhysical.breadcrumb"), url: "https://apextracker.be/chiron-digitaal-vs-fysiek" }
        ]}
      />
      
      <FAQPageSchema faqs={faqs} />

      <Navbar onScrollToSection={scrollToSection} />

      {/* Hero Section */}
      <section className="pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          <Badge variant="outline" className="mb-4">
            {t("chironDigitalVsPhysical.hero.badge")}
          </Badge>
          
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-foreground mb-6">
            {t("chironDigitalVsPhysical.hero.title")}
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-3xl mx-auto leading-relaxed">
            {t("chironDigitalVsPhysical.hero.subtitle")}
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" onClick={scrollToForm} className="gap-2">
              {t("chironDigitalVsPhysical.hero.cta")}
              <ArrowRight className="w-4 h-4" />
            </Button>
            <Button size="lg" variant="outline" asChild>
              <WhatsAppLink topic="question" className="gap-2"><WhatsAppIcon className="w-4 h-4 shrink-0" />{t("chironDigitalVsPhysical.hero.ctaSecondary")}</WhatsAppLink>
            </Button>
          </div>
        </div>
      </section>

      {/* Introduction */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6">
            {t("chironDigitalVsPhysical.intro.title")}
          </h2>
          
          <div className="prose prose-lg max-w-none text-muted-foreground space-y-4">
            <p>{t("chironDigitalVsPhysical.intro.p1")}</p>
            <p>{t("chironDigitalVsPhysical.intro.p2")}</p>
          </div>
        </div>
      </section>

      {/* Comparison Table */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            {t("chironDigitalVsPhysical.comparisonTable.title")}
          </h2>
          <p className="text-center text-muted-foreground mb-8">
            {t("chironDigitalVsPhysical.comparisonTable.subtitle")}
          </p>
          
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-1/3">{t("chironDigitalVsPhysical.comparisonTable.aspect")}</TableHead>
                    <TableHead className="w-1/3 text-destructive">{t("chironDigitalVsPhysical.comparisonTable.physical")}</TableHead>
                    <TableHead className="w-1/3 text-primary">{t("chironDigitalVsPhysical.comparisonTable.digital")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {comparisonData.map((row, index) => (
                    <TableRow key={index}>
                      <TableCell className="font-medium">{row.aspect}</TableCell>
                      <TableCell className={row.physicalBad ? "text-destructive" : ""}>
                        <div className="flex items-center gap-2">
                          {row.physicalBad && <XCircle className="w-4 h-4 shrink-0" />}
                          {row.physical}
                        </div>
                      </TableCell>
                      <TableCell className="text-primary">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          {row.digital}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Disadvantages Physical */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
            {t("chironDigitalVsPhysical.physicalDisadvantages.title")}
          </h2>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <Card className="border-destructive/30">
              <CardContent className="pt-6">
                <Euro className="w-10 h-10 text-destructive mb-4" />
                <h3 className="font-semibold text-foreground mb-2">
                  {t("chironDigitalVsPhysical.physicalDisadvantages.highCost.title")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("chironDigitalVsPhysical.physicalDisadvantages.highCost.description")}
                </p>
              </CardContent>
            </Card>
            
            <Card className="border-destructive/30">
              <CardContent className="pt-6">
                <Wrench className="w-10 h-10 text-destructive mb-4" />
                <h3 className="font-semibold text-foreground mb-2">
                  {t("chironDigitalVsPhysical.physicalDisadvantages.installationDowntime.title")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("chironDigitalVsPhysical.physicalDisadvantages.installationDowntime.description")}
                </p>
              </CardContent>
            </Card>
            
            <Card className="border-destructive/30">
              <CardContent className="pt-6">
                <RefreshCw className="w-10 h-10 text-destructive mb-4" />
                <h3 className="font-semibold text-foreground mb-2">
                  {t("chironDigitalVsPhysical.physicalDisadvantages.noUpdates.title")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("chironDigitalVsPhysical.physicalDisadvantages.noUpdates.description")}
                </p>
              </CardContent>
            </Card>
            
            <Card className="border-destructive/30">
              <CardContent className="pt-6">
                <AlertTriangle className="w-10 h-10 text-destructive mb-4" />
                <h3 className="font-semibold text-foreground mb-2">
                  {t("chironDigitalVsPhysical.physicalDisadvantages.defectRisk.title")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("chironDigitalVsPhysical.physicalDisadvantages.defectRisk.description")}
                </p>
              </CardContent>
            </Card>
            
            <Card className="border-destructive/30">
              <CardContent className="pt-6">
                <Car className="w-10 h-10 text-destructive mb-4" />
                <h3 className="font-semibold text-foreground mb-2">
                  {t("chironDigitalVsPhysical.physicalDisadvantages.vehicleBound.title")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("chironDigitalVsPhysical.physicalDisadvantages.vehicleBound.description")}
                </p>
              </CardContent>
            </Card>
            
            <Card className="border-destructive/30">
              <CardContent className="pt-6">
                <WifiOff className="w-10 h-10 text-destructive mb-4" />
                <h3 className="font-semibold text-foreground mb-2">
                  {t("chironDigitalVsPhysical.physicalDisadvantages.backupNeeded.title")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("chironDigitalVsPhysical.physicalDisadvantages.backupNeeded.description")}
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Advantages Digital */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
            {t("chironDigitalVsPhysical.digitalAdvantages.title")}
          </h2>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <Card className="border-primary/30">
              <CardContent className="pt-6">
                <Euro className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">
                  {t("chironDigitalVsPhysical.digitalAdvantages.noCapitalInvestment.title")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("chironDigitalVsPhysical.digitalAdvantages.noCapitalInvestment.description")}
                </p>
              </CardContent>
            </Card>
            
            <Card className="border-primary/30">
              <CardContent className="pt-6">
                <Smartphone className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">
                  {t("chironDigitalVsPhysical.digitalAdvantages.existingSmartphones.title")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("chironDigitalVsPhysical.digitalAdvantages.existingSmartphones.description")}
                </p>
              </CardContent>
            </Card>
            
            <Card className="border-primary/30">
              <CardContent className="pt-6">
                <RefreshCw className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">
                  {t("chironDigitalVsPhysical.digitalAdvantages.automaticUpdates.title")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("chironDigitalVsPhysical.digitalAdvantages.automaticUpdates.description")}
                </p>
              </CardContent>
            </Card>
            
            <Card className="border-primary/30">
              <CardContent className="pt-6">
                <Zap className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">
                  {t("chironDigitalVsPhysical.digitalAdvantages.scalable.title")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("chironDigitalVsPhysical.digitalAdvantages.scalable.description")}
                </p>
              </CardContent>
            </Card>
            
            <Card className="border-primary/30">
              <CardContent className="pt-6">
                <Shield className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">
                  {t("chironDigitalVsPhysical.digitalAdvantages.notHardwareDependent.title")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("chironDigitalVsPhysical.digitalAdvantages.notHardwareDependent.description")}
                </p>
              </CardContent>
            </Card>
            
            <Card className="border-primary/30">
              <CardContent className="pt-6">
                <Users className="w-10 h-10 text-primary mb-4" />
                <h3 className="font-semibold text-foreground mb-2">
                  {t("chironDigitalVsPhysical.digitalAdvantages.dashboardIncluded.title")}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t("chironDigitalVsPhysical.digitalAdvantages.dashboardIncluded.description")}
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* TCO Calculator */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4 text-center">
            {t("chironDigitalVsPhysical.tco.title")}
          </h2>
          <p className="text-center text-muted-foreground mb-8">
            {t("chironDigitalVsPhysical.tco.subtitle")}
          </p>
          
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Euro className="w-5 h-5 text-primary" />
                {t("chironDigitalVsPhysical.tco.calculator")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <label className="text-sm font-medium mb-2 block">
                  {t("chironDigitalVsPhysical.tco.vehicleCount")}: {vehicleCount}
                </label>
                <Slider
                  value={[vehicleCount]}
                  onValueChange={(value) => setVehicleCount(value[0])}
                  min={1}
                  max={10}
                  step={1}
                  className="w-full"
                />
              </div>
              
              <div className="grid md:grid-cols-2 gap-6">
                <Card className="border-destructive/30">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-lg text-destructive">
                      {t("chironDigitalVsPhysical.tco.physicalDevice")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground mb-2">
                      {vehicleCount} × €{physicalCostPerVehicle} = <span className="font-bold text-foreground">€{physicalTotal.toLocaleString("nl-BE")}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t("chironDigitalVsPhysical.tco.excludingMaintenance")}
                    </p>
                  </CardContent>
                </Card>
                
                <Card className="border-primary/30">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-lg text-primary">
                      {t("chironDigitalVsPhysical.tco.digitalSolution")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground mb-2">
                      {vehicleCount} × €{digitalMonthlyPerVehicle.toLocaleString("nl-BE", { minimumFractionDigits: 2 })} × {months} = <span className="font-bold text-foreground">€{Math.round(digitalTotal).toLocaleString("nl-BE")}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t("chironDigitalVsPhysical.tco.includingEverything")}
                    </p>
                  </CardContent>
                </Card>
              </div>
              
              <div className="bg-primary/10 rounded-lg p-4 text-center">
                <p className="text-sm text-muted-foreground">
                  {t("chironDigitalVsPhysical.tco.breakEvenNote", { months: breakEvenMonths })}
                </p>
                {vehicleCount >= 2 && (
                  <p className="text-sm font-medium text-primary mt-2">
                    {t("chironDigitalVsPhysical.tco.multiVehicleAdvantage")}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* When Physical Makes Sense */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-6">
            {t("chironDigitalVsPhysical.whenPhysical.title")}
          </h2>
          
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-muted-foreground" />
                {t("chironDigitalVsPhysical.whenPhysical.subtitle")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 text-muted-foreground">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
                  <span>{t("chironDigitalVsPhysical.whenPhysical.oldVehicles")}</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
                  <span>{t("chironDigitalVsPhysical.whenPhysical.noSmartphone")}</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
                  <span>{t("chironDigitalVsPhysical.whenPhysical.combinedTaximeter")}</span>
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* CTA Section */}
      <section ref={formRef} className="py-16 px-4 sm:px-6 bg-primary/5">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4">
            {t("chironDigitalVsPhysical.cta.title")}
          </h2>
          <p className="text-muted-foreground mb-8">
            {t("chironDigitalVsPhysical.cta.subtitle")}
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild className="gap-2">
              <Link to={REGISTRATION_PATH}>
                {t("chironDigitalVsPhysical.cta.startFree")}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild className="gap-2">
              <WhatsAppLink topic="question" className="gap-2">
                <WhatsAppIcon className="w-4 h-4 shrink-0" />
                {t("chironDigitalVsPhysical.cta.contactUs")}
              </WhatsAppLink>
            </Button>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center">
            {t("chironDigitalVsPhysical.faqSection.title")}
          </h2>
          
          <div className="space-y-4">
            {faqs.map((faq, index) => (
              <Card key={index}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg">{faq.question}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">{faq.answer}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Related Links */}
      <section className="py-16 px-4 sm:px-6 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-foreground mb-6 text-center">
            {t("chironDigitalVsPhysical.relatedLinks.title")}
          </h2>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Button variant="outline" asChild className="h-auto py-4 justify-start">
              <Link to="/chiron-taxi-software">
                <div className="text-left">
                  <div className="font-medium">{t("chironDigitalVsPhysical.relatedLinks.taxiSoftware")}</div>
                  <div className="text-xs text-muted-foreground">{t("chironDigitalVsPhysical.relatedLinks.taxiSoftwareDesc")}</div>
                </div>
              </Link>
            </Button>
            <Button variant="outline" asChild className="h-auto py-4 justify-start">
              <Link to="/chiron-koppeling">
                <div className="text-left">
                  <div className="font-medium">{t("chironDigitalVsPhysical.relatedLinks.koppeling")}</div>
                  <div className="text-xs text-muted-foreground">{t("chironDigitalVsPhysical.relatedLinks.koppelingDesc")}</div>
                </div>
              </Link>
            </Button>
            <Button variant="outline" asChild className="h-auto py-4 justify-start">
              <Link to="/chiron-wetgeving">
                <div className="text-left">
                  <div className="font-medium">{t("chironDigitalVsPhysical.relatedLinks.wetgeving")}</div>
                  <div className="text-xs text-muted-foreground">{t("chironDigitalVsPhysical.relatedLinks.wetgevingDesc")}</div>
                </div>
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default ChironDigitaalVsFysiekPage;
