import { useEffect, useState } from 'react';
import { Loader2, TrendingUp, Heart, XCircle, Sparkles, Bug, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface NpsStats {
  count: number;
  promoters: number;
  passives: number;
  detractors: number;
  score: number | null;
}
interface CsatStats {
  count: number;
  avg: number | null;
  percent_satisfied: number | null;
}
interface ReasonRow {
  reason: string;
  count: number;
}
interface FeedbackRow {
  id: string;
  comment: string | null;
  company_id: string | null;
  route?: string | null;
  resolved?: boolean;
  created_at: string;
}
interface TrendRow {
  month: string;
  score: number | null;
  count: number;
}
interface VocStats {
  nps_30d: NpsStats;
  nps_trend: TrendRow[];
  csat_30d: CsatStats;
  cancel_reasons: ReasonRow[];
  feature_requests: FeedbackRow[];
  bugs: FeedbackRow[];
}

const REASON_LABEL: Record<string, string> = {
  too_expensive: 'Te duur',
  too_few_rides: 'Te weinig ritten',
  technical_issues: 'Technische problemen',
  missing_feature: 'Ontbrekende functie',
  switching_competitor: 'Overstap concurrent',
  business_closed: 'Bedrijf gestopt',
  other: 'Andere',
};

export function VoiceOfCustomerTab() {
  const [stats, setStats] = useState<VocStats | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.rpc('get_voice_of_customer_stats');
    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }
    setStats(data as unknown as VocStats);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const markResolved = async (id: string) => {
    const { error } = await supabase
      .from('user_feedback')
      .update({ resolved: true, resolved_at: new Date().toISOString() })
      .eq('id', id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success('Gemarkeerd als opgelost');
    void load();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }
  if (!stats) return null;

  const nps = stats.nps_30d;
  const csat = stats.csat_30d;

  const npsColor = nps.score === null ? 'text-muted-foreground' : nps.score >= 30 ? 'text-green-600' : nps.score >= 0 ? 'text-amber-600' : 'text-destructive';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Voice of Customer</h2>
        <p className="text-sm text-muted-foreground">Inzichten uit NPS, CSAT, cancel-redenen en feedback van de laatste 30 / 90 dagen.</p>
      </div>

      {/* Top KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <TrendingUp className="h-4 w-4" /> NPS (30d)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={cn('text-3xl font-bold', npsColor)}>
              {nps.score === null ? '—' : nps.score}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {nps.count} antwoorden · {nps.promoters} promoters · {nps.passives} passives · {nps.detractors} detractors
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Heart className="h-4 w-4" /> CSAT (30d)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {csat.avg === null ? '—' : `${csat.avg}/5`}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {csat.count} antwoorden · {csat.percent_satisfied ?? 0}% tevreden
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <XCircle className="h-4 w-4" /> Annuleringen (90d)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {stats.cancel_reasons.reduce((a, b) => a + b.count, 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Top reden: {stats.cancel_reasons[0] ? REASON_LABEL[stats.cancel_reasons[0].reason] ?? stats.cancel_reasons[0].reason : '—'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* NPS trend */}
      {stats.nps_trend.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">NPS-trend (6 maanden)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-3 h-32">
              {stats.nps_trend.map((row) => {
                const h = row.score === null ? 0 : Math.max(8, Math.min(100, 50 + row.score / 2));
                return (
                  <div key={row.month} className="flex-1 flex flex-col items-center gap-1">
                    <div
                      className={cn(
                        'w-full rounded-t transition-all',
                        (row.score ?? 0) >= 30 ? 'bg-green-500' : (row.score ?? 0) >= 0 ? 'bg-amber-500' : 'bg-destructive',
                      )}
                      style={{ height: `${h}%` }}
                      title={`${row.score ?? '—'} (${row.count})`}
                    />
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(row.month).toLocaleDateString('nl-BE', { month: 'short' })}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Cancel reasons */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Cancel-redenen (90d)</CardTitle>
        </CardHeader>
        <CardContent>
          {stats.cancel_reasons.length === 0 ? (
            <p className="text-sm text-muted-foreground">Geen annuleringen.</p>
          ) : (
            <div className="space-y-2">
              {stats.cancel_reasons.map((r) => {
                const total = stats.cancel_reasons.reduce((a, b) => a + b.count, 0);
                const pct = Math.round((r.count / total) * 100);
                return (
                  <div key={r.reason} className="flex items-center gap-3">
                    <div className="w-40 text-sm">{REASON_LABEL[r.reason] ?? r.reason}</div>
                    <div className="flex-1 bg-muted rounded h-2 overflow-hidden">
                      <div className="bg-primary h-full" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="w-16 text-right text-sm tabular-nums">{r.count} ({pct}%)</div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Feature requests + bugs side by side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="h-4 w-4" /> Feature-verzoeken (90d)
            </CardTitle>
          </CardHeader>
          <CardContent className="max-h-96 overflow-y-auto space-y-2">
            {stats.feature_requests.length === 0 ? (
              <p className="text-sm text-muted-foreground">Geen verzoeken.</p>
            ) : (
              stats.feature_requests.map((f) => (
                <div key={f.id} className="border rounded p-2 text-sm">
                  <p>{f.comment}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {new Date(f.created_at).toLocaleDateString('nl-BE')}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Bug className="h-4 w-4" /> Bug-meldingen (90d)
            </CardTitle>
          </CardHeader>
          <CardContent className="max-h-96 overflow-y-auto space-y-2">
            {stats.bugs.length === 0 ? (
              <p className="text-sm text-muted-foreground">Geen meldingen.</p>
            ) : (
              stats.bugs.map((b) => (
                <div key={b.id} className={cn('border rounded p-2 text-sm', b.resolved && 'opacity-50')}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="flex-1">{b.comment}</p>
                    {b.resolved ? (
                      <Badge variant="secondary" className="shrink-0">Opgelost</Badge>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => void markResolved(b.id)}>
                        <CheckCircle2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {b.route ?? '—'} · {new Date(b.created_at).toLocaleDateString('nl-BE')}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
