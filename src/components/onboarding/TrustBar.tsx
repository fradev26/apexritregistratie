import { Shield, Server, Lock, CheckCircle, TrendingUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePublicStats } from "@/hooks/usePublicStats";

const TrustBar = () => {
  const { t } = useTranslation();
  const { data: stats } = usePublicStats();

  const trustBadges = [
    { 
      icon: <span className="text-lg">🇧🇪</span>, 
      text: t('trustBar.belgian', 'Belgisch bedrijf'),
    },
    { 
      icon: <Shield className="w-4 h-4 text-primary" />, 
      text: t('trustBar.gdpr', 'GDPR Compliant'),
    },
    { 
      icon: <Server className="w-4 h-4 text-primary" />, 
      text: t('trustBar.sla', '99,5% SLA'),
    },
    { 
      icon: <CheckCircle className="w-4 h-4 text-primary" />, 
      text: t('trustBar.chiron', 'Chiron API'),
    },
    { 
      icon: <Lock className="w-4 h-4 text-primary" />, 
      text: t('trustBar.encryption', 'AES-256'),
    },
  ];

  return (
    <section className="px-4 sm:px-6 py-6 md:py-8 bg-muted/30 border-y border-border/50">
      <div className="max-w-6xl mx-auto">
        {/* Live Stats - Prominent */}
        {stats && (
          <div className="flex flex-wrap justify-center gap-6 md:gap-12 mb-6">
            <div className="text-center">
              <div className="flex items-center justify-center gap-2">
                <TrendingUp className="w-5 h-5 text-primary" />
                <span className="text-2xl md:text-3xl font-bold text-primary">
                  {stats.total_rides?.toLocaleString() || '0'}+
                </span>
              </div>
              <p className="text-xs md:text-sm text-muted-foreground mt-1">
                {t('trustBar.rides', 'ritten geregistreerd')}
              </p>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <span className="text-2xl md:text-3xl font-bold text-green-600">0</span>
              </div>
              <p className="text-xs md:text-sm text-muted-foreground mt-1">
                {t('trustBar.sanctions', 'sancties bij klanten')}
              </p>
            </div>
            <div className="text-center hidden sm:block">
              <div className="flex items-center justify-center gap-2">
                <span className="text-2xl md:text-3xl font-bold text-foreground">
                  {stats.active_vehicles || '0'}+
                </span>
              </div>
              <p className="text-xs md:text-sm text-muted-foreground mt-1">
                {t('trustBar.vehicles', 'actieve voertuigen')}
              </p>
            </div>
          </div>
        )}

        {/* Trust Badges */}
        <div className="flex flex-wrap justify-center gap-3 md:gap-4">
          {trustBadges.map((badge, index) => (
            <div 
              key={index}
              className="flex items-center gap-2 px-3 py-1.5 bg-background/50 rounded-full border border-border/50 text-xs md:text-sm"
            >
              {badge.icon}
              <span className="text-muted-foreground">{badge.text}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TrustBar;
