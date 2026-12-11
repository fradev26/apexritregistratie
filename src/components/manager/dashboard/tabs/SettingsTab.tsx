import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Building2, CreditCard, LogOut, ExternalLink, AlertTriangle, Infinity as InfinityIcon, FileText, Save } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSubscription } from '@/hooks/useSubscription';
import { useCanStartRides } from '@/hooks/useCanStartRides';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { SepaMandateCard } from '@/components/manager/SepaMandateCard';
import { useBillingProvider } from '@/hooks/useBillingProvider';
import { ComplaintSettingsCard } from '@/components/manager/dashboard/ComplaintSettingsCard';


interface SettingsTabProps {
  companyId: string;
  onLogout: () => void;
}

interface CompanyData {
  name: string;
  kbo_number: string;
  btw_number: string | null;
  contact_email: string;
  contact_phone: string | null;
  exploitatievergunning_nummer: string | null;
}

export function SettingsTab({ companyId, onLogout }: SettingsTabProps) {
  const { t, i18n } = useTranslation();
  const { provider: billingProvider } = useBillingProvider();
  const billitMode = billingProvider === 'billit';
  const { subscribed, tierName, vehicleCount, subscriptionEnd, openCustomerPortal, isLoading, isInternal, subscriptionStatus } = useSubscription(companyId);
  const { canStartRides, refetch: refetchGate } = useCanStartRides(companyId);
  const [companyData, setCompanyData] = useState<CompanyData | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [evInput, setEvInput] = useState('');
  const [savingEv, setSavingEv] = useState(false);

  useEffect(() => {
    if (companyId && companyId !== 'DEV_MODE') {
      fetchCompanyData();
    }
  }, [companyId]);

  const fetchCompanyData = async () => {
    const { data } = await supabase
      .from('companies')
      .select('name, kbo_number, btw_number, contact_email, contact_phone, exploitatievergunning_nummer')
      .eq('id', companyId)
      .maybeSingle();

    if (data) {
      setCompanyData(data);
      setEvInput(data.exploitatievergunning_nummer ?? '');
    }
  };

  const handleSaveEv = async () => {
    const value = evInput.trim();
    if (!value) {
      toast.error(t('common.missingExploitatie.title'));
      return;
    }
    setSavingEv(true);
    const { error } = await supabase
      .from('companies')
      .update({ exploitatievergunning_nummer: value })
      .eq('id', companyId);
    setSavingEv(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t('manager.company.saved'));
    setCompanyData((prev) => (prev ? { ...prev, exploitatievergunning_nummer: value } : prev));
    refetchGate();
  };

  const handleCancelSubscription = async () => {
    setIsCancelling(true);
    try {
      await openCustomerPortal();
      toast.info(t('manager.settings.redirectingToPortal'));
    } catch (error) {
      toast.error(t('manager.settings.portalError'));
    } finally {
      setIsCancelling(false);
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return t('manager.settings.unknown');
    const locale = i18n.language === 'nl' ? 'nl-BE' : i18n.language === 'fr' ? 'fr-BE' : 'en-GB';
    return new Date(dateString).toLocaleDateString(locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Company Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            {t('manager.settings.companyInfo')}
          </CardTitle>
          <CardDescription>
            {t('manager.settings.companyInfoDesc')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {companyData ? (
            <div className="grid gap-3">
              <div className="flex justify-between py-2 border-b border-border">
                <span className="text-muted-foreground">{t('manager.company.companyName')}</span>
                <span className="font-medium">{companyData.name}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-border">
                <span className="text-muted-foreground">{t('manager.company.kboNumber')}</span>
                <span className="font-mono">{companyData.kbo_number}</span>
              </div>
              {companyData.btw_number && (
                <div className="flex justify-between py-2 border-b border-border">
                  <span className="text-muted-foreground">{t('manager.company.vatNumber')}</span>
                  <span className="font-mono">{companyData.btw_number}</span>
                </div>
              )}
              <div className="flex justify-between py-2 border-b border-border">
                <span className="text-muted-foreground">{t('manager.company.contactEmail')}</span>
                <span>{companyData.contact_email}</span>
              </div>
              {companyData.contact_phone && (
                <div className="flex justify-between py-2">
                  <span className="text-muted-foreground">{t('manager.company.contactPhone')}</span>
                  <span>{companyData.contact_phone}</span>
                </div>
              )}
            </div>
          ) : (
            <p className="text-muted-foreground">{t('common.loading')}</p>
          )}
        </CardContent>
      </Card>

      {/* Exploitatievergunning */}
      <Card className={!canStartRides ? 'border-destructive/50' : ''}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            {t('manager.company.exploitatieNumber')}
            {!canStartRides && (
              <Badge variant="destructive" className="ml-2">
                {t('common.missingExploitatie.badge')}
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            {canStartRides
              ? t('manager.company.exploitatieHelp')
              : t('common.missingExploitatie.description')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Label htmlFor="ev-number">{t('manager.company.exploitatieNumber')}</Label>
          <div className="flex gap-2">
            <Input
              id="ev-number"
              value={evInput}
              onChange={(e) => setEvInput(e.target.value)}
              placeholder={t('manager.company.exploitatiePlaceholder')}
            />
            <Button onClick={handleSaveEv} disabled={savingEv || !evInput.trim()}>
              <Save className="h-4 w-4 mr-1" />
              {t('common.save')}
            </Button>
          </div>
        </CardContent>
      </Card>


      {/* Klachtvermelding vervoersbewijs */}
      <ComplaintSettingsCard companyId={companyId} />

      {/* Subscription */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            {t('manager.settings.subscription')}
          </CardTitle>
          <CardDescription>
            {t('manager.settings.subscriptionDesc')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <p className="text-muted-foreground">{t('common.loading')}</p>
          ) : isInternal ? (
            <div className="flex items-start gap-3 p-4 rounded-lg bg-primary/5 border border-primary/20">
              <InfinityIcon className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-medium">{t('manager.settings.internalAccount')}</span>
                  <Badge variant="secondary">{t('manager.settings.internalBadge')}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">{t('manager.settings.internalAccountDesc')}</p>
              </div>
            </div>
          ) : subscribed ? (
            <>
              <div className="grid gap-3">
                <div className="flex justify-between py-2 border-b border-border">
                  <span className="text-muted-foreground">{t('manager.settings.plan')}</span>
                  <span className="font-medium">{tierName || 'APEX Plan'}</span>
                </div>
                {vehicleCount && (
                  <div className="flex justify-between py-2 border-b border-border">
                    <span className="text-muted-foreground">{t('manager.settings.vehicles')}</span>
                    <span>{vehicleCount}</span>
                  </div>
                )}
                <div className="flex justify-between py-2">
                  <span className="text-muted-foreground">{t('manager.settings.renewal')}</span>
                  <span>{formatDate(subscriptionEnd)}</span>
                </div>
              </div>

              <Separator />

              {billitMode ? (
                <p className="text-sm text-muted-foreground">
                  {t(
                    'manager.settings.billitManagedNotice',
                    'Uw abonnement loopt via Billit. Contacteer support voor wijzigingen of opzegging.',
                  )}
                </p>
              ) : (
                <div className="flex flex-col sm:flex-row gap-3">
                  <Button onClick={openCustomerPortal} variant="outline" className="flex-1">
                    <ExternalLink className="h-4 w-4 mr-2" />
                    {t('manager.settings.manageSubscription')}
                  </Button>

                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive" className="flex-1">
                        <AlertTriangle className="h-4 w-4 mr-2" />
                        {t('manager.settings.cancelSubscription')}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>{t('manager.settings.cancelConfirmTitle')}</AlertDialogTitle>
                        <AlertDialogDescription>
                          {t('manager.settings.cancelConfirmDesc', { date: formatDate(subscriptionEnd) })}
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={handleCancelSubscription}
                          disabled={isCancelling}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          {isCancelling ? t('common.loading') : t('manager.settings.yesCancel')}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              )}

              {subscriptionStatus === 'past_due' && (
                <p className="text-sm text-destructive">{t('manager.settings.pastDueWarning')}</p>
              )}
            </>
          ) : (
            <div className="text-center py-4">
              <p className="text-muted-foreground mb-4">
                {t('manager.settings.noActiveSubscription')}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* SEPA Direct Debit — only in Billit-modus */}
      {billitMode && companyId && companyId !== 'DEV_MODE' && (
        <SepaMandateCard companyId={companyId} defaultCompanyName={companyData?.name} source="apex_settings_ui" />
      )}

      {/* Account */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LogOut className="h-5 w-5" />
            {t('manager.settings.account')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Button onClick={onLogout} variant="outline">
            <LogOut className="h-4 w-4 mr-2" />
            {t('auth.logout')}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
