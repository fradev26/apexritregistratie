import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { LogOut, Plug, ShieldCheck, Settings2, ArrowRight } from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ApiTab } from './tabs/ApiTab';
import { SubscriptionTab } from './tabs/SubscriptionTab';
import { OnboardingChat } from './chat/OnboardingChat';
import { AdminPreviewBanner } from '@/components/admin/AdminPreviewBanner';
import apexLogo from '@/assets/apex-logo.png';

interface ApiGateScreenProps {
  companyId: string;
  onLogout: () => void;
  refreshProgress: () => Promise<void> | void;
  isAdminPreview?: boolean;
}

export function ApiGateScreen({
  companyId,
  onLogout,
  refreshProgress,
  isAdminPreview = false,
}: ApiGateScreenProps) {
  const { t } = useTranslation();
  const [subOpen, setSubOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      {isAdminPreview && <AdminPreviewBanner viewingAs="manager" />}

      <header className="sticky top-0 bg-card border-b border-border p-4 z-10" role="banner">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src={apexLogo}
              alt="APEX Tracker Logo"
              className="h-8 w-8"
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
            <h1 className="text-2xl font-bold text-primary whitespace-nowrap">APEX Tracker</h1>
          </div>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
            <Button variant="ghost" size="icon" onClick={onLogout} aria-label={t('common.logout')}>
              <LogOut className="h-5 w-5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto p-4 space-y-6">
        <Alert className="border-primary/40 bg-primary/5">
          <ShieldCheck className="h-5 w-5 text-primary" />
          <AlertTitle className="text-base">{t('manager.apiGate.title')}</AlertTitle>
          <AlertDescription className="mt-1">
            {t('manager.apiGate.description')}
          </AlertDescription>
        </Alert>

        <Card className="border-dashed">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Settings2 className="h-4 w-4" />
                {t('manager.apiGate.subscriptionCard.title')}
              </CardTitle>
              <CardDescription>
                {t('manager.apiGate.subscriptionCard.description')}
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => setSubOpen(true)}>
              {t('manager.apiGate.manageSubscription')}
            </Button>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plug className="h-5 w-5 text-primary" />
              {t('manager.apiGate.subtitle')}
              <Badge variant="secondary">{t('manager.apiGate.requiredBadge')}</Badge>
            </CardTitle>
            <CardDescription>{t('manager.apiGate.whyRequired')}</CardDescription>
          </CardHeader>
          <CardContent>
            <ApiTab
              companyId={companyId}
              onStepComplete={() => { void refreshProgress(); }}
              showOnboardingCard={false}
              isAdminPreview={isAdminPreview}
            />
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { void refreshProgress(); }}
          >
            {t('manager.apiGate.openDashboard')}
            <ArrowRight className="h-4 w-4 ml-1" />
          </Button>
        </div>
      </main>

      <Dialog open={subOpen} onOpenChange={setSubOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('manager.apiGate.manageSubscriptionDialogTitle')}</DialogTitle>
          </DialogHeader>
          <SubscriptionTab
            companyId={companyId}
            hasSelectedPlan={true}
            onPlanSelected={() => { void refreshProgress(); }}
            onStepComplete={() => { void refreshProgress(); }}
            showOnboardingCard={false}
            isAdminPreview={isAdminPreview}
          />
        </DialogContent>
      </Dialog>

      {!isAdminPreview && (
        <OnboardingChat
          companyId={companyId}
          companyContext={{
            currentStep: 5,
            completedSteps: [],
            hasChironCredentials: false,
            currentTab: 'api',
          }}
          currentTab="api"
        />
      )}
    </div>
  );
}
