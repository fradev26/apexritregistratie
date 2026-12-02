import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { 
  BarChart3, 
  Users, 
  Car, 
  FileText, 
  Bell, 
  Settings,
  Play,
  MapPin,
  Clock,
  Smartphone
} from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import managerScreenshot from "@/assets/manager-rides-screenshot.png";
import managerMobileScreenshot from "@/assets/manager-mobile-screenshot.jpeg";
import driverScreenshot from "@/assets/driver-app-screenshot.png";

// Laptop Mockup Component
const LaptopMockup = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`relative ${className}`}>
    {/* Laptop Frame */}
    <div className="relative bg-gradient-to-b from-gray-700 to-gray-800 rounded-t-xl p-2 shadow-2xl">
      {/* Browser Chrome */}
      <div className="bg-gray-900 rounded-t-lg overflow-hidden">
        {/* Browser Header */}
        <div className="flex items-center gap-2 px-4 py-2 bg-gray-800 border-b border-gray-700">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-500"></div>
            <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
            <div className="w-3 h-3 rounded-full bg-green-500"></div>
          </div>
          <div className="flex-1 mx-4">
            <div className="bg-gray-700 rounded-md px-3 py-1 text-xs text-gray-400 max-w-xs">
              manager.apextracker.be
            </div>
          </div>
        </div>
        {/* Screen Content */}
        <div className="bg-gray-900 overflow-hidden">
          {children}
        </div>
      </div>
    </div>
    {/* Laptop Base */}
    <div className="relative h-4 bg-gradient-to-b from-gray-600 to-gray-700 rounded-b-lg">
      <div className="absolute inset-x-1/4 top-0 h-1 bg-gray-500 rounded-b-sm"></div>
    </div>
    {/* Shadow */}
    <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-3/4 h-4 bg-black/20 blur-xl rounded-full"></div>
  </div>
);

// Phone Mockup Component
const PhoneMockup = ({ children, className = "", placeholder = false, placeholderTitle = "", placeholderSubtitle = "" }: { 
  children?: React.ReactNode; 
  className?: string; 
  placeholder?: boolean;
  placeholderTitle?: string;
  placeholderSubtitle?: string;
}) => (
  <div className={`relative ${className}`}>
    {/* Phone Frame */}
    <div className="relative bg-gradient-to-b from-gray-800 to-gray-900 rounded-[2.5rem] p-2 shadow-2xl">
      {/* Inner bezel */}
      <div className="relative bg-black rounded-[2rem] p-1 overflow-hidden">
        {/* Notch */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-6 bg-black rounded-b-2xl z-10"></div>
        {/* Screen */}
        <div className="relative aspect-[9/19.5] bg-gray-900 rounded-[1.75rem] overflow-hidden">
          {placeholder ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-gray-800 to-gray-900 text-center p-6">
              <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center mb-4">
                <Smartphone className="w-8 h-8 text-primary" />
              </div>
              <p className="text-sm font-medium text-white mb-1">{placeholderTitle}</p>
              <p className="text-xs text-gray-400">{placeholderSubtitle}</p>
            </div>
          ) : (
            children
          )}
        </div>
      </div>
    </div>
    {/* Shadow */}
    <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-3/4 h-4 bg-black/20 blur-xl rounded-full"></div>
  </div>
);

const FeaturesPreview = () => {
  const { t } = useTranslation();

  const managerFeatures = [
    { icon: BarChart3, label: t('featuresPreview.manager.features.stats') },
    { icon: Users, label: t('featuresPreview.manager.features.drivers') },
    { icon: Car, label: t('featuresPreview.manager.features.vehicles') },
    { icon: FileText, label: t('featuresPreview.manager.features.documents') },
    { icon: Bell, label: t('featuresPreview.manager.features.notifications') },
    { icon: Settings, label: t('featuresPreview.manager.features.settings') },
  ];

  const driverFeatures = [
    { icon: Play, label: t('featuresPreview.driver.features.startStop') },
    { icon: MapPin, label: t('featuresPreview.driver.features.gps') },
    { icon: Clock, label: t('featuresPreview.driver.features.liveTime') },
    { icon: FileText, label: t('featuresPreview.driver.features.history') },
  ];

  return (
    <section className="py-24 bg-gradient-to-b from-background to-muted/30">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            {t('featuresPreview.title')}
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            {t('featuresPreview.subtitle')}
          </p>
        </div>

        {/* Manager Dashboard Section */}
        <div className="mb-24">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Text Content */}
            <div className="order-2 lg:order-1">
              <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-medium mb-4">
                <BarChart3 className="w-4 h-4" />
                {t('featuresPreview.manager.badge')}
              </div>
              <h3 className="text-2xl md:text-3xl font-bold mb-4">
                {t('featuresPreview.manager.title')}
              </h3>
              <p className="text-muted-foreground mb-6">
                {t('featuresPreview.manager.description')}
              </p>
              
              {/* Features Grid */}
              <div className="grid grid-cols-2 gap-3 mb-8">
                {managerFeatures.map((feature, index) => (
                  <div key={index} className="flex items-center gap-2 text-sm">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                      <feature.icon className="w-4 h-4 text-primary" />
                    </div>
                    <span>{feature.label}</span>
                  </div>
                ))}
              </div>

              <Button asChild size="lg" className="bg-primary hover:bg-primary/90">
                <Link to="/manager">
                  {t('featuresPreview.manager.button')}
                </Link>
              </Button>
            </div>

            {/* Visual Content */}
            <div className="order-1 lg:order-2">
              <div className="flex flex-col lg:flex-row items-center gap-6">
                {/* Laptop Mockup */}
                <LaptopMockup className="w-full max-w-2xl">
                  <img 
                    src={managerScreenshot} 
                    alt="APEX Tracker Manager Dashboard - Ritten overzicht" 
                    className="w-full h-auto"
                  />
                </LaptopMockup>

                {/* Mobile Manager App Screenshot */}
                <div className="hidden xl:block">
                  <PhoneMockup className="w-36">
                    <img 
                      src={managerMobileScreenshot} 
                      alt="APEX Tracker Manager App - Mobiel dashboard" 
                      className="w-full h-full object-cover object-top"
                    />
                  </PhoneMockup>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Driver App Section */}
        <div>
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Visual Content */}
            <div className="flex justify-center lg:justify-end">
              <PhoneMockup className="w-56 md:w-64">
                <img 
                  src={driverScreenshot} 
                  alt="APEX Tracker Driver App - Start/Stop interface" 
                  className="w-full h-full object-cover object-top"
                />
              </PhoneMockup>
            </div>

            {/* Text Content */}
            <div>
              <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-3 py-1 rounded-full text-sm font-medium mb-4">
                <Smartphone className="w-4 h-4" />
                {t('featuresPreview.driver.badge')}
              </div>
              <h3 className="text-2xl md:text-3xl font-bold mb-4">
                {t('featuresPreview.driver.title')}
              </h3>
              <p className="text-muted-foreground mb-6">
                {t('featuresPreview.driver.description')}
              </p>
              
              {/* Features Grid */}
              <div className="grid grid-cols-2 gap-3 mb-8">
                {driverFeatures.map((feature, index) => (
                  <div key={index} className="flex items-center gap-2 text-sm">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                      <feature.icon className="w-4 h-4 text-primary" />
                    </div>
                    <span>{feature.label}</span>
                  </div>
                ))}
              </div>

              <Button asChild size="lg" className="bg-primary hover:bg-primary/90">
                <Link to="/driver">
                  {t('featuresPreview.driver.button')}
                </Link>
              </Button>
            </div>
          </div>
        </div>

        {/* Bottom CTA */}
        <Card className="mt-20 border-primary/20 bg-gradient-to-r from-primary/5 to-primary/10">
          <CardContent className="p-8 text-center">
            <h3 className="text-2xl font-bold mb-2">
              {t('featuresPreview.cta.title')}
            </h3>
            <p className="text-muted-foreground mb-6 max-w-xl mx-auto">
              {t('featuresPreview.cta.description')}
            </p>
            <Button asChild size="lg" className="bg-primary hover:bg-primary/90">
              <a href="/#registration">{t('featuresPreview.cta.button')}</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    </section>
  );
};

export default FeaturesPreview;
