import { CookieSettingsButton } from '@/components/CookieSettingsButton';
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, AlertTriangle, XCircle, RefreshCw, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { useSystemStatus } from "@/hooks/useSystemStatus";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import apexLogo from "@/assets/apex-logo.png";
import { PageSEO } from "@/components/seo/PageSEO";
import { BreadcrumbSchema, WebPageSchema } from "@/components/seo/JsonLd";

const StatusPage = () => {
  const { t } = useTranslation();
  const { overall, components, lastUpdated, isLoading, refresh } = useSystemStatus();

  const getStatusIcon = (status: 'operational' | 'degraded' | 'outage' | 'unknown') => {
    switch (status) {
      case 'unknown':
        return <Activity className="h-5 w-5 text-muted-foreground" />;
      case 'operational':
        return <CheckCircle2 className="h-5 w-5 text-primary" />;
      case 'degraded':
        return <AlertTriangle className="h-5 w-5 text-muted-foreground" />;
      case 'outage':
        return <XCircle className="h-5 w-5 text-destructive" />;
    }
  };

  const getStatusColor = (state: string) => state === 'operational' ? 'bg-primary' : state === 'outage' ? 'bg-destructive' : 'bg-muted-foreground';
  const getStatusBgColor = (state: string) => state === 'outage' ? 'bg-destructive/10 border-destructive/20' : 'bg-card border-border';

  const formatLatency = (latency?: number) => {
    if (latency === undefined) return '-';
    return `${latency}ms`;
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('nl-BE', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* SEO */}
      <PageSEO
        title="Systeemstatus | APEX Tracker Uptime & Performance"
        description="Bekijk de actuele systeemstatus van APEX Tracker. Real-time monitoring van uptime, responstijden en service availability. Actuele gemeten status."
        canonical="/status"
        type="website"
      />
      <BreadcrumbSchema
        items={[
          { name: 'Home', url: 'https://apextracker.be' },
          { name: 'Systeemstatus', url: 'https://apextracker.be/status' },
        ]}
      />
      <WebPageSchema
        name="APEX Tracker Systeemstatus"
        description="Real-time systeemstatus en uptime monitoring voor APEX Tracker"
        url="https://apextracker.be/status"
      />
      {/* Header */}
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link to="/">
                <img src={apexLogo} alt="APEX" className="h-8 w-8" />
              </Link>
              <div>
                <h1 className="text-lg font-semibold">{t('status.title')}</h1>
                <p className="text-xs text-muted-foreground">{t('status.subtitle')}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <LanguageSwitcher />
              <Button variant="ghost" size="sm" asChild>
                <Link to="/">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  {t('common.back')}
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-12">
        {/* Overall Status Banner */}
        <Card className={`mb-8 border-2 ${getStatusBgColor(overall)}`}>
          <CardContent className="py-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className={`h-4 w-4 rounded-full ${getStatusColor(overall)} ${overall === 'operational' ? '' : 'animate-pulse'}`} />
                <div>
                  <h2 className="text-2xl font-bold">
                    {t(`status.overall.${overall}`)}
                  </h2>
                  <p className="text-muted-foreground">
                    {t('status.lastUpdated')}: {formatTime(lastUpdated)}
                  </p>
                </div>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={refresh}
                disabled={isLoading}
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                {t('status.refresh')}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Uptime Stats */}
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {t('status.uptime30d')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-lg font-medium text-muted-foreground">{t('status.uptimeUnavailable')}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {t('status.responseTime')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-bold text-primary">
                  {components.find(c => c.name === 'api')?.latency || '-'}
                </span>
                <span className="text-muted-foreground text-sm">ms</span>
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                {t('status.avgResponseTime')}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Component Status */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              {t('status.components')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {components.map((component) => (
                <div 
                  key={component.name}
                  className="flex items-center justify-between py-3 border-b border-border/50 last:border-0"
                >
                  <div className="flex items-center gap-3">
                    {getStatusIcon(component.status)}
                    <div>
                      <p className="font-medium">
                        {t(`status.componentNames.${component.name}`)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t(`status.componentStatus.${component.status}`)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-mono">
                      {formatLatency(component.latency)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatTime(component.lastChecked)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* SLA Information */}
        <Card>
          <CardHeader>
            <CardTitle>{t('status.slaInfo')}</CardTitle>
          </CardHeader>
          <CardContent className="prose prose-sm dark:prose-invert max-w-none">
            <p className="text-muted-foreground">
              {t('status.slaDescription')}
            </p>
            <div className="grid md:grid-cols-3 gap-4 mt-4">
              <div className="bg-muted/50 rounded-lg p-4">
                <p className="text-2xl font-bold text-primary">99.5%</p>
                <p className="text-xs text-muted-foreground">{t('status.uptimeGuarantee')}</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-4">
                <p className="text-2xl font-bold text-primary">1h</p>
                <p className="text-xs text-muted-foreground">{t('status.criticalResponse')}</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-4">
                <p className="text-2xl font-bold text-primary">24/7</p>
                <p className="text-xs text-muted-foreground">{t('status.monitoring')}</p>
              </div>
            </div>
            <div className="mt-6">
              <Button variant="outline" asChild>
                <Link to="/sla">
                  {t('status.viewFullSla')}
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/50 py-6 mt-12">
        <div className="max-w-4xl mx-auto px-6 text-center text-sm text-muted-foreground">
          <p>© {new Date().getFullYear()} APEX Tracker. {t('status.autoRefresh')}</p>
        </div>
        <div className="flex justify-center mt-4"><CookieSettingsButton /></div>
      </footer>
    </div>
  );
};

export default StatusPage;
