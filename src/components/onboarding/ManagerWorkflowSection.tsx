import { BarChart3, Users, FileCheck, Bell, TrendingUp, Download } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import managerScreenshot from "@/assets/manager-rides-screenshot.png";

const ManagerWorkflowSection = () => {
  const { t } = useTranslation();

  const features = [
    { 
      icon: BarChart3, 
      title: t('managerWorkflow.features.realtime.title', 'Real-time overzicht'),
      description: t('managerWorkflow.features.realtime.description', 'Zie alle ritten live, inclusief status')
    },
    { 
      icon: Users, 
      title: t('managerWorkflow.features.personnel.title', 'Personeelsbeheer'),
      description: t('managerWorkflow.features.personnel.description', 'Voeg chauffeurs toe, wijs voertuigen toe')
    },
    { 
      icon: FileCheck, 
      title: t('managerWorkflow.features.audit.title', 'Audit-ready export'),
      description: t('managerWorkflow.features.audit.description', 'Download rittenlijst voor inspecties')
    },
    { 
      icon: Bell, 
      title: t('managerWorkflow.features.alerts.title', 'Alerts & notificaties'),
      description: t('managerWorkflow.features.alerts.description', 'Krijg melding bij vergeten stops')
    },
    { 
      icon: TrendingUp, 
      title: t('managerWorkflow.features.revenue.title', 'Omzetrapportage'),
      description: t('managerWorkflow.features.revenue.description', 'Dagelijkse en wekelijkse inzichten')
    },
    { 
      icon: Download, 
      title: t('managerWorkflow.features.documents.title', 'Documentbeheer'),
      description: t('managerWorkflow.features.documents.description', 'Verloopmeldingen automatisch')
    },
  ];

  return (
    <section className="px-4 sm:px-6 py-16 md:py-24 bg-gradient-to-b from-muted/30 to-background">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <span className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-full text-sm font-medium mb-4">
            <BarChart3 className="w-4 h-4" />
            {t('managerWorkflow.badge', 'Manager Dashboard')}
          </span>
          <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold mb-4">
            {t('managerWorkflow.title', 'Uw Dashboard, Uw Controle')}
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            {t('managerWorkflow.subtitle', 'Alles wat u nodig heeft om compliant te blijven en uw vloot efficiënt te beheren')}
          </p>
        </div>

        {/* Content Grid */}
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Features List */}
          <div className="order-2 lg:order-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {features.map((feature, index) => (
                <div 
                  key={index}
                  className="flex items-start gap-3 p-4 rounded-lg bg-card border border-border/50 hover:border-primary/30 transition-colors"
                >
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <feature.icon className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-medium text-foreground">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground">{feature.description}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-8">
              <Button asChild size="lg" className="gap-2">
                <Link to="/manager">
                  {t('managerWorkflow.button', 'Bekijk Manager Dashboard')}
                </Link>
              </Button>
            </div>
          </div>

          {/* Screenshot */}
          <div className="order-1 lg:order-2">
            <div className="relative">
              {/* Laptop Frame */}
              <div className="relative bg-gradient-to-b from-gray-700 to-gray-800 rounded-t-xl p-2 shadow-2xl">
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
                    <img 
                      src={managerScreenshot} 
                      alt={t('managerWorkflow.screenshotAlt', 'APEX Tracker Manager Dashboard')} 
                      className="w-full h-auto"
                    />
                  </div>
                </div>
              </div>
              {/* Laptop Base */}
              <div className="relative h-4 bg-gradient-to-b from-gray-600 to-gray-700 rounded-b-lg">
                <div className="absolute inset-x-1/4 top-0 h-1 bg-gray-500 rounded-b-sm"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ManagerWorkflowSection;
