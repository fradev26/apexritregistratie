import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ShieldCheck, Bug, Plug, RefreshCw, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { ComplianceTab } from './ComplianceTab';
import { ErrorLogsTab } from './ErrorLogsTab';
import { ApiComplianceTab } from './api-compliance/ApiComplianceTab';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface SyncResult {
  tier: string;
  name: string;
  config_monthly: number;
  config_yearly_per_month: number;
  stripe_monthly: number | null;
  stripe_monthly_active: boolean;
  stripe_yearly_per_month: number | null;
  stripe_yearly_interval: string | null;
  stripe_yearly_active: boolean;
  db_monthly: number | null;
  mismatch: boolean;
  issues: string[];
}

function PricingSyncPanel() {
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SyncResult[] | null>(null);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [mismatchCount, setMismatchCount] = useState<number>(0);

  const runCheck = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('verify-pricing-sync');
      if (error) throw error;
      setResults(data.results);
      setCheckedAt(data.checked_at);
      setMismatchCount(data.mismatches_count);
      if (data.mismatches_count === 0) {
        toast.success('Prijzen volledig gesynchroniseerd');
      } else {
        toast.error(`${data.mismatches_count} mismatch(es) gedetecteerd`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Check mislukt');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <RefreshCw className="h-5 w-5 text-primary" />
            Prijssynchronisatie
          </span>
          <Button onClick={runCheck} disabled={loading} size="sm">
            {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
            Controleer nu
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {!results && (
          <p className="text-sm text-muted-foreground">
            Vergelijkt frontend-config, database en Stripe-prices per tier. Mismatches worden gelogd in foutmeldingen.
          </p>
        )}
        {results && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm">
              {mismatchCount === 0 ? (
                <Badge className="bg-green-500/10 text-green-700 border-green-500/30">
                  <CheckCircle2 className="h-3 w-3 mr-1" /> Alles in sync
                </Badge>
              ) : (
                <Badge variant="destructive">
                  <AlertTriangle className="h-3 w-3 mr-1" /> {mismatchCount} mismatch(es)
                </Badge>
              )}
              {checkedAt && (
                <span className="text-xs text-muted-foreground">
                  {new Date(checkedAt).toLocaleString('nl-BE')}
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-muted-foreground text-left">
                    <th className="py-2 pr-3">Tier</th>
                    <th className="py-2 pr-3">Config /m</th>
                    <th className="py-2 pr-3">Stripe /m</th>
                    <th className="py-2 pr-3">Yearly /m (config)</th>
                    <th className="py-2 pr-3">Yearly /m (Stripe)</th>
                    <th className="py-2 pr-3">DB /m</th>
                    <th className="py-2 pr-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r.tier} className="border-b last:border-0">
                      <td className="py-2 pr-3 font-medium">{r.name}</td>
                      <td className="py-2 pr-3">€{r.config_monthly.toFixed(2)}</td>
                      <td className="py-2 pr-3">{r.stripe_monthly !== null ? `€${r.stripe_monthly.toFixed(2)}` : '—'}</td>
                      <td className="py-2 pr-3">€{r.config_yearly_per_month.toFixed(2)}</td>
                      <td className="py-2 pr-3">
                        {r.stripe_yearly_per_month !== null ? `€${r.stripe_yearly_per_month.toFixed(2)}` : '—'}
                        {r.stripe_yearly_interval && r.stripe_yearly_interval !== 'year' && (
                          <span className="ml-1 text-xs text-destructive">({r.stripe_yearly_interval})</span>
                        )}
                      </td>
                      <td className="py-2 pr-3">{r.db_monthly !== null ? `€${r.db_monthly.toFixed(2)}` : '—'}</td>
                      <td className="py-2 pr-3">
                        {r.mismatch ? (
                          <span className="text-destructive text-xs" title={r.issues.join(', ')}>
                            {r.issues.length} issue(s)
                          </span>
                        ) : (
                          <CheckCircle2 className="h-4 w-4 text-green-600" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function MonitoringTab() {
  const [activeSubTab, setActiveSubTab] = useState('compliance');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-primary" />
          Platform Monitoring
        </h2>
        <p className="text-muted-foreground">Compliance, foutmeldingen en API-activiteit in één overzicht</p>
      </div>

      <PricingSyncPanel />

      <Tabs value={activeSubTab} onValueChange={setActiveSubTab}>
        <TabsList>
          <TabsTrigger value="compliance" className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" />
            Compliance
          </TabsTrigger>
          <TabsTrigger value="errors" className="flex items-center gap-2">
            <Bug className="h-4 w-4" />
            Foutmeldingen
          </TabsTrigger>
          <TabsTrigger value="api" className="flex items-center gap-2">
            <Plug className="h-4 w-4" />
            API Compliance
          </TabsTrigger>
        </TabsList>

        <TabsContent value="compliance">
          <ComplianceTab />
        </TabsContent>

        <TabsContent value="errors">
          <ErrorLogsTab />
        </TabsContent>

        <TabsContent value="api">
          <ApiComplianceTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
