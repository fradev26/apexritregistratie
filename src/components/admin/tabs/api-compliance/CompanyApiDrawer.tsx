import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertTriangle, KeyRound, Plug, RefreshCw, Loader2, CheckCircle2, XCircle, Power } from 'lucide-react';
import { ErrorLogTable } from './ErrorLogTable';
import { ChironTestPhaseSection } from '../ChironTestPhaseSection';
import { useAdminApiOverview, type AdminApiOverviewRow } from '@/hooks/useAdminApiOverview';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface CredentialDetail {
  id: string;
  client_id: string | null;
  environment: string;
  auth_method: string;
  is_active: boolean;
  jwt_kid: string | null;
  updated_at: string;
}

interface Props {
  company: AdminApiOverviewRow | null;
  open: boolean;
  onClose: () => void;
}

export function CompanyApiDrawer({ company, open, onClose }: Props) {
  const { refetch } = useAdminApiOverview();
  const [creds, setCreds] = useState<CredentialDetail[]>([]);
  const [loadingCreds, setLoadingCreds] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<Record<string, { success: boolean; message: string }>>({});

  useEffect(() => {
    if (!company || !open) return;
    void loadCreds(company.company_id);
  }, [company?.company_id, open]);

  const loadCreds = async (companyId: string) => {
    setLoadingCreds(true);
    const { data, error } = await supabase
      .from('company_api_credentials')
      .select('id, client_id, environment, auth_method, is_active, jwt_kid, updated_at')
      .eq('company_id', companyId)
      .eq('provider', 'chiron')
      .order('environment');
    if (error) {
      toast.error('Kon credentials niet laden');
    } else {
      setCreds((data ?? []) as CredentialDetail[]);
    }
    setLoadingCreds(false);
  };

  const testConnection = async (cred: CredentialDetail) => {
    if (!company) return;
    setTesting(cred.id);
    try {
      const { data, error } = await supabase.functions.invoke('validate-api-credentials', {
        body: { companyId: company.company_id, environment: cred.environment },
      });
      if (error) throw error;
      const ok = (data as any)?.success === true || (data as any)?.valid === true;
      setTestResult((prev) => ({
        ...prev,
        [cred.id]: { success: ok, message: ok ? 'Verbinding geldig' : ((data as any)?.error ?? 'Validatie mislukt') },
      }));
      toast[ok ? 'success' : 'error'](ok ? 'Verbinding OK' : 'Verbinding faalt');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Test mislukt';
      setTestResult((prev) => ({ ...prev, [cred.id]: { success: false, message: msg } }));
      toast.error(msg);
    } finally {
      setTesting(null);
    }
  };

  const toggleActive = async (cred: CredentialDetail) => {
    const { error } = await supabase
      .from('company_api_credentials')
      .update({ is_active: !cred.is_active })
      .eq('id', cred.id);
    if (error) {
      toast.error('Kon status niet wijzigen');
      return;
    }
    toast.success(cred.is_active ? 'Credential gedeactiveerd' : 'Credential geactiveerd');
    if (company) await loadCreds(company.company_id);
    refetch();
  };

  if (!company) return null;

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="sm:max-w-2xl w-full overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Plug className="h-5 w-5 text-primary" />
            {company.company_name}
          </SheetTitle>
          <SheetDescription>
            KBO {company.kbo_number} · {company.errors_7d} fout(en) afgelopen 7 dagen
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-4 mt-4">
          {/* Credentials */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <KeyRound className="h-4 w-4" /> API-credentials
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {loadingCreds ? (
                <Skeleton className="h-24 w-full" />
              ) : creds.length === 0 ? (
                <p className="text-sm text-muted-foreground">Geen credentials.</p>
              ) : (
                creds.map((c) => {
                  const r = testResult[c.id];
                  return (
                    <div key={c.id} className="border rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge variant={c.environment === 'production' ? 'default' : 'outline'}>
                            {c.environment}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {c.auth_method === 'jwt_assertion' ? 'JWT RS256' : 'Client Credentials'}
                          </span>
                          {!c.is_active && <Badge variant="outline" className="text-muted-foreground">Inactief</Badge>}
                        </div>
                        <span className="text-[10px] text-muted-foreground">
                          {format(new Date(c.updated_at), 'dd/MM/yy', { locale: nl })}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground font-mono break-all">
                        client_id: {c.client_id ? maskMiddle(c.client_id) : '—'}
                        {c.jwt_kid && <> · kid: {c.jwt_kid}</>}
                      </div>
                      {r && (
                        <div className={`text-xs flex items-center gap-1 ${r.success ? 'text-green-600' : 'text-destructive'}`}>
                          {r.success ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                          {r.message}
                        </div>
                      )}
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => testConnection(c)} disabled={testing === c.id}>
                          {testing === c.id ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <RefreshCw className="h-3 w-3 mr-1" />}
                          Test verbinding
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => toggleActive(c)}>
                          <Power className="h-3 w-3 mr-1" />
                          {c.is_active ? 'Deactiveer' : 'Activeer'}
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Testfase */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Testfase</CardTitle>
            </CardHeader>
            <CardContent>
              <ChironTestPhaseSection companyId={company.company_id} companyName={company.company_name} />
            </CardContent>
          </Card>

          {/* Foutlogboek (klant-scope) */}
          <ErrorLogTable defaultCompanyId={company.company_id} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

function maskMiddle(s: string): string {
  if (s.length <= 8) return s;
  return `${s.slice(0, 4)}…${s.slice(-4)}`;
}
