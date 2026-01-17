import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
import { Building2, CreditCard, Plug, LogOut, ExternalLink, AlertTriangle } from 'lucide-react';
import { useSubscription } from '@/hooks/useSubscription';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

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
}

interface ApiCredential {
  provider: string;
  environment: string;
  is_active: boolean;
}

export function SettingsTab({ companyId, onLogout }: SettingsTabProps) {
  const { subscribed, tierName, vehicleCount, subscriptionEnd, openCustomerPortal, isLoading } = useSubscription();
  const [companyData, setCompanyData] = useState<CompanyData | null>(null);
  const [apiCredentials, setApiCredentials] = useState<ApiCredential[]>([]);
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    if (companyId && companyId !== 'DEV_MODE') {
      fetchData();
    }
  }, [companyId]);

  const fetchData = async () => {
    const [companyResult, credentialsResult] = await Promise.all([
      supabase
        .from('companies')
        .select('name, kbo_number, btw_number, contact_email, contact_phone')
        .eq('id', companyId)
        .single(),
      supabase
        .from('company_api_credentials')
        .select('provider, environment, is_active')
        .eq('company_id', companyId),
    ]);

    if (companyResult.data) {
      setCompanyData(companyResult.data);
    }
    if (credentialsResult.data) {
      setApiCredentials(credentialsResult.data);
    }
  };

  const handleCancelSubscription = async () => {
    setIsCancelling(true);
    try {
      // Open customer portal directly - Stripe handles cancellation there
      await openCustomerPortal();
      toast.info('Je wordt doorgestuurd naar het abonnementsbeheer...');
    } catch (error) {
      toast.error('Kon abonnementsbeheer niet openen');
    } finally {
      setIsCancelling(false);
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Onbekend';
    return new Date(dateString).toLocaleDateString('nl-BE', {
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
            Bedrijfsgegevens
          </CardTitle>
          <CardDescription>
            Overzicht van je bedrijfsinformatie
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {companyData ? (
            <div className="grid gap-3">
              <div className="flex justify-between py-2 border-b border-border">
                <span className="text-muted-foreground">Bedrijfsnaam</span>
                <span className="font-medium">{companyData.name}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-border">
                <span className="text-muted-foreground">KBO Nummer</span>
                <span className="font-mono">{companyData.kbo_number}</span>
              </div>
              {companyData.btw_number && (
                <div className="flex justify-between py-2 border-b border-border">
                  <span className="text-muted-foreground">BTW Nummer</span>
                  <span className="font-mono">{companyData.btw_number}</span>
                </div>
              )}
              <div className="flex justify-between py-2 border-b border-border">
                <span className="text-muted-foreground">Contact Email</span>
                <span>{companyData.contact_email}</span>
              </div>
              {companyData.contact_phone && (
                <div className="flex justify-between py-2">
                  <span className="text-muted-foreground">Telefoon</span>
                  <span>{companyData.contact_phone}</span>
                </div>
              )}
            </div>
          ) : (
            <p className="text-muted-foreground">Laden...</p>
          )}
        </CardContent>
      </Card>

      {/* API Connections */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plug className="h-5 w-5" />
            API Connecties
          </CardTitle>
          <CardDescription>
            Status van je Chiron API koppeling
          </CardDescription>
        </CardHeader>
        <CardContent>
          {apiCredentials.length > 0 ? (
            <div className="space-y-3">
              {apiCredentials.map((cred, idx) => (
                <div key={idx} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <div>
                    <span className="font-medium capitalize">{cred.provider}</span>
                    <Badge variant="outline" className="ml-2">
                      {cred.environment}
                    </Badge>
                  </div>
                  <Badge className={cred.is_active ? 'bg-green-500/10 text-green-600 border-green-500/20' : 'bg-red-500/10 text-red-600 border-red-500/20'}>
                    {cred.is_active ? 'Actief' : 'Inactief'}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground">Geen API connecties geconfigureerd</p>
          )}
        </CardContent>
      </Card>

      {/* Subscription */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Abonnement
          </CardTitle>
          <CardDescription>
            Beheer je APEX Tracker abonnement
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <p className="text-muted-foreground">Laden...</p>
          ) : subscribed ? (
            <>
              <div className="grid gap-3">
                <div className="flex justify-between py-2 border-b border-border">
                  <span className="text-muted-foreground">Plan</span>
                  <span className="font-medium">{tierName || 'APEX Plan'}</span>
                </div>
                {vehicleCount && (
                  <div className="flex justify-between py-2 border-b border-border">
                    <span className="text-muted-foreground">Voertuigen</span>
                    <span>{vehicleCount}</span>
                  </div>
                )}
                <div className="flex justify-between py-2">
                  <span className="text-muted-foreground">Verlenging</span>
                  <span>{formatDate(subscriptionEnd)}</span>
                </div>
              </div>

              <Separator />

              <div className="flex flex-col sm:flex-row gap-3">
                <Button onClick={openCustomerPortal} variant="outline" className="flex-1">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Beheer Abonnement
                </Button>

                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" className="flex-1">
                      <AlertTriangle className="h-4 w-4 mr-2" />
                      Abonnement Opzeggen
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Weet je het zeker?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Als je je abonnement opzegt, verlies je toegang tot APEX Tracker 
                        aan het einde van je huidige factureringsperiode ({formatDate(subscriptionEnd)}).
                        Je kunt later altijd opnieuw abonneren.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Annuleren</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleCancelSubscription}
                        disabled={isCancelling}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        {isCancelling ? 'Laden...' : 'Ja, opzeggen'}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </>
          ) : (
            <div className="text-center py-4">
              <p className="text-muted-foreground mb-4">
                Je hebt momenteel geen actief abonnement
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Account */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LogOut className="h-5 w-5" />
            Account
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Button onClick={onLogout} variant="outline">
            <LogOut className="h-4 w-4 mr-2" />
            Uitloggen
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
