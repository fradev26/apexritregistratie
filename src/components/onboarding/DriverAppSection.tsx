import { Smartphone, Play, Wifi, MapPin, CheckCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import driverScreenshot from "@/assets/driver-app-screenshot.png";
import { InstallAppBanner } from "@/components/InstallAppBanner";

const DriverAppSection = () => {
  const { t } = useTranslation();

  const features = [
    { 
      icon: Play, 
      text: t('driverApp.features.oneButton', 'Grote START/STOP knop')
    },
    { 
      icon: Wifi, 
      text: t('driverApp.features.offline', 'Werkt volledig offline')
    },
    { 
      icon: MapPin, 
      text: t('driverApp.features.gps', 'Automatische GPS tracking')
    },
    { 
      icon: CheckCircle, 
      text: t('driverApp.features.noTraining', 'Geen training nodig')
    },
  ];

  return (
    <section className="px-4 sm:px-6 py-16 md:py-20">
      <div className="max-w-5xl mx-auto">
        <div className="grid md:grid-cols-2 gap-8 md:gap-12 items-center">
          {/* Phone Mockup - Smaller */}
          <div className="flex justify-center md:justify-end order-1 md:order-1">
            <div className="relative w-48 md:w-56">
              {/* Phone Frame */}
              <div className="relative bg-gradient-to-b from-gray-800 to-gray-900 rounded-[2.5rem] p-2 shadow-2xl">
                {/* Inner bezel */}
                <div className="relative bg-black rounded-[2rem] p-1 overflow-hidden">
                  {/* Notch */}
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-20 h-5 bg-black rounded-b-xl z-10"></div>
                  {/* Screen */}
                  <div className="relative aspect-[9/19.5] bg-gray-900 rounded-[1.75rem] overflow-hidden">
                    <img 
                      src={driverScreenshot} 
                      alt={t('driverApp.screenshotAlt', 'APEX Tracker Driver App')} 
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="order-2 md:order-2 text-center md:text-left">
            <span className="inline-flex items-center gap-2 bg-muted text-muted-foreground px-4 py-2 rounded-full text-sm font-medium mb-4">
              <Smartphone className="w-4 h-4" />
              {t('driverApp.badge', 'Chauffeur App')}
            </span>
            
            <h2 className="text-2xl md:text-3xl font-bold mb-4">
              {t('driverApp.title', 'Simpel voor uw chauffeurs')}
            </h2>
            
            <p className="text-muted-foreground mb-6">
              {t('driverApp.description', 'De chauffeur app is bewust minimalistisch. Uw chauffeurs hoeven alleen te tikken. Wij doen de rest.')}
            </p>

            {/* Features */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              {features.map((feature, index) => (
                <div key={index} className="flex items-center gap-2 text-sm">
                  <feature.icon className="w-4 h-4 text-primary flex-shrink-0" />
                  <span className="text-foreground">{feature.text}</span>
                </div>
              ))}
            </div>

            {/* Reassurance */}
            <div className="bg-muted/50 border border-border/50 rounded-lg p-4 mb-6">
              <p className="text-sm text-muted-foreground italic">
                "{t('driverApp.reassurance', 'Uw chauffeurs hoeven alleen te tikken. Wij doen de rest.')}"
              </p>
            </div>

            <Button asChild variant="outline" size="lg" className="gap-2">
              <Link to="/driver">
                {t('driverApp.button', 'Bekijk Driver App')}
              </Link>
            </Button>

            <InstallAppBanner variant="inline" />
          </div>
        </div>
      </div>
    </section>
  );
};

export default DriverAppSection;
