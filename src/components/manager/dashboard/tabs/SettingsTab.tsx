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
import { Building2, CreditCard, Plug, LogOut, ExternalLink, AlertTriangle, CheckCircle2, Pencil } from 'lucide-react';
import { useSubscription } from '@/hooks/useSubscription';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { EditCredentialsDialog } from './EditCredentialsDialog';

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
  environment: 'test' | 'production';
  is_active: boolean;
  created_at: string;
}

export function SettingsTab({ companyId, onLogout }: SettingsTabProps) {
  const { subscribed, tierName, vehicleCount, subscriptionEnd, openCustomerPortal, isLoading } = useSubscription();
  const [companyData, setCompanyData] = useState<CompanyData | null>(null);
  const [apiCredentials, setApiCredentials] = useState<ApiCredential[]>([]);
  const [isCancelling, setIsCancelling] = useState(false);
  const [editingEnvironment, setEditingEnvironment] = useState<'test' | 'production' | null>(null);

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
        .select('provider, environment, is_active, created_at')
        .eq('company_id', companyId)
        .eq('is_active', true)
        .order('created_at', { ascending: false }),
    ]);

    if (companyResult.data) {
      setCompanyData(companyResult.data);
    }
    if (credentialsResult.data) {
      // Get only the most recent credential per environment
      const latestByEnv = credentialsResult.data.reduce((acc, cred) => {
        if (!acc[cred.environment] || new Date(cred.created_at) > new Date(acc[cred.environment].created_at)) {
          acc[cred.environment] = cred;
        }
        return acc;
      }, {} as Record<string, ApiCredential>);
      setApiCredentials(Object.values(latestByEnv));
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
        <CardContent className="space-y-4">
          {apiCredentials.length > 0 ? (
            <>
              {/* Test Credentials */}
              {apiCredentials.find(c => c.environment === 'test') && (
                <div className="border border-blue-200 bg-blue-50/30 dark:border-blue-800 dark:bg-blue-950/20 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Chiron Test</span>
                      <Badge variant="outline" className="border-blue-300 text-blue-700 dark:border-blue-700 dark:text-blue-400">
                        testomgeving
                      </Badge>
                    </div>
                    <Badge className="bg-green-500/10 text-green-600 border-green-500/20">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Actief
                    </Badge>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2 border-blue-200 text-blue-700 hover:bg-blue-100/50 dark:border-blue-700 dark:text-blue-400 dark:hover:bg-blue-900/30"
                      onClick={() => window.open('https://chiron-acc.vlaanderen.be', '_blank')}
                    >
                      <ExternalLink className="h-3 w-3" />
                      Open Testplatform
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2 border-blue-200 text-blue-700 hover:bg-blue-100/50 dark:border-blue-700 dark:text-blue-400 dark:hover:bg-blue-900/30"
                      onClick={() => setEditingEnvironment('test')}
                    >
                      <Pencil className="h-3 w-3" />
                      Bewerken
                    </Button>
                  </div>
                </div>
              )}

              {/* Production Credentials */}
              {apiCredentials.find(c => c.environment === 'production') && (
                <div className="border border-amber-200 bg-amber-50/30 dark:border-amber-800 dark:bg-amber-950/20 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Chiron Productie</span>
                      <Badge variant="outline" className="border-amber-300 text-amber-700 dark:border-amber-700 dark:text-amber-400">
                        productie
                      </Badge>
                    </div>
                    <Badge className="bg-green-500/10 text-green-600 border-green-500/20">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Actief
                    </Badge>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2 border-amber-200 text-amber-700 hover:bg-amber-100/50 dark:border-amber-700 dark:text-amber-400 dark:hover:bg-amber-900/30"
                      onClick={() => window.open('https://chiron.vlaanderen.be', '_blank')}
                    >
                      <ExternalLink className="h-3 w-3" />
                      Open Productieplatform
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2 border-amber-200 text-amber-700 hover:bg-amber-100/50 dark:border-amber-700 dark:text-amber-400 dark:hover:bg-amber-900/30"
                      onClick={() => setEditingEnvironment('production')}
                    >
                      <Pencil className="h-3 w-3" />
                      Bewerken
                    </Button>
                  </div>
                </div>
              )}

              {/* Show message if no credentials for an environment */}
              {!apiCredentials.find(c => c.environment === 'test') && !apiCredentials.find(c => c.environment === 'production') && (
                <p className="text-muted-foreground">Geen actieve API connecties gevonden</p>
              )}
            </>
          ) : (
            <p className="text-muted-foreground">Geen API connecties geconfigureerd</p>
          )}
        </CardContent>
      </Card>

      {/* Edit Credentials Dialog */}
      {editingEnvironment && (
        <EditCredentialsDialog
          open={!!editingEnvironment}
          onOpenChange={(open) => !open && setEditingEnvironment(null)}
          companyId={companyId}
          environment={editingEnvironment}
          onSaved={fetchData}
        />
      )}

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
