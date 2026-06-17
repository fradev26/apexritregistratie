import { useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Activity,
  PhoneCall,
  CheckCircle2,
  XCircle,
  PlayCircle,
  RefreshCw,
  Mail,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  useProactiveInterventions,
  useRunStuckDetection,
  useResolveIntervention,
  type ProactiveIntervention,
  type InterventionStatus,
} from '@/hooks/useProactiveInterventions';
import { formatDistanceToNow } from 'date-fns';
import { nl } from 'date-fns/locale';

const TRIGGER_META: Record<string, { label: string; icon: React.ComponentType<{ className?: string }>; description: string }> = {
  chiron_error_burst: {
    label: '3+ Chiron-fouten in 24u',
    icon: AlertTriangle,
    description: 'Klant heeft herhaaldelijk Chiron-foutmeldingen — risico op churn.',
  },
  onboarding_idle: {
    label: 'Onboarding vastgelopen (≥ 48u)',
    icon: Clock,
    description: 'Klant heeft onboarding gestart maar al meer dan 48u niets meer afgerond.',
  },
  no_rides_after_first: {
    label: 'Geen ritten meer (7d+)',
    icon: Activity,
    description: 'Klant gebruikte het platform actief, maar registreert geen ritten meer.',
  },
  subscription_view_loop: {
    label: 'Bekijkt abonnement herhaaldelijk',
    icon: PhoneCall,
    description: 'Klant heeft 3x het abonnement-tabblad geopend zonder actie.',
  },
};

const SEVERITY_VARIANT: Record<string, 'destructive' | 'default' | 'secondary'> = {
  high: 'destructive',
  medium: 'default',
  low: 'secondary',
};

export function ProactiveHelpTab() {
  const [tab, setTab] = useState<InterventionStatus | 'all'>('open');
  const { data, isLoading } = useProactiveInterventions(tab);
  const detect = useRunStuckDetection();

  const stats = {
    open: data?.filter((d) => d.status === 'open').length ?? 0,
    inProgress: data?.filter((d) => d.status === 'in_progress').length ?? 0,
    high: data?.filter((d) => d.severity === 'high').length ?? 0,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Proactieve hulp</h2>
          <p className="text-sm text-muted-foreground">
            Automatisch gedetecteerde klanten die hulp nodig hebben.
          </p>
        </div>
        <Button
          onClick={() => detect.mutate()}
          disabled={detect.isPending}
          variant="outline"
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${detect.isPending ? 'animate-spin' : ''}`} />
          Detectie nu uitvoeren
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Openstaand</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{stats.open}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">In behandeling</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold">{stats.inProgress}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Hoog risico</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold text-destructive">{stats.high}</p></CardContent>
        </Card>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as InterventionStatus | 'all')}>
        <TabsList>
          <TabsTrigger value="open">Open</TabsTrigger>
          <TabsTrigger value="in_progress">In behandeling</TabsTrigger>
          <TabsTrigger value="resolved">Opgelost</TabsTrigger>
          <TabsTrigger value="dismissed">Genegeerd</TabsTrigger>
          <TabsTrigger value="all">Alles</TabsTrigger>
        </TabsList>

        <TabsContent value={tab} className="mt-4 space-y-3">
          {isLoading && <p className="text-sm text-muted-foreground">Laden...</p>}
          {!isLoading && (data?.length ?? 0) === 0 && (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <CheckCircle2 className="h-10 w-10 mx-auto mb-3 opacity-50" />
                <p>Geen interventies in deze categorie.</p>
              </CardContent>
            </Card>
          )}
          {data?.map((iv) => <InterventionCard key={iv.id} intervention={iv} />)}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function InterventionCard({ intervention }: { intervention: ProactiveIntervention }) {
  const meta = TRIGGER_META[intervention.trigger_type] ?? {
    label: intervention.trigger_type,
    icon: AlertTriangle,
    description: '',
  };
  const Icon = meta.icon;
  const resolve = useResolveIntervention();
  const [dialog, setDialog] = useState<null | InterventionStatus>(null);
  const [note, setNote] = useState('');

  const submit = async () => {
    if (!dialog) return;
    await resolve.mutateAsync({ id: intervention.id, status: dialog, note: note.trim() || undefined });
    setDialog(null);
    setNote('');
  };

  return (
    <Card>
      <CardContent className="pt-6 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 flex-1">
            <div className="p-2 rounded-md bg-muted shrink-0">
              <Icon className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-semibold">{intervention.company?.name ?? 'Onbekend bedrijf'}</h3>
                <Badge variant={SEVERITY_VARIANT[intervention.severity] ?? 'default'}>
                  {intervention.severity}
                </Badge>
                <Badge variant="outline">{meta.label}</Badge>
              </div>
              <p className="text-sm text-muted-foreground mt-1">{meta.description}</p>
              <p className="text-xs text-muted-foreground mt-1">
                Gedetecteerd {formatDistanceToNow(new Date(intervention.created_at), { addSuffix: true, locale: nl })}
              </p>
              {intervention.payload && Object.keys(intervention.payload).length > 0 && (
                <pre className="text-xs bg-muted/50 rounded p-2 mt-2 overflow-x-auto">
                  {JSON.stringify(intervention.payload, null, 2)}
                </pre>
              )}
              {intervention.resolution_note && (
                <p className="text-sm mt-2 italic">Notitie: {intervention.resolution_note}</p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {intervention.company?.contact_email && (
            <Button size="sm" variant="outline" asChild>
              <a href={`mailto:${intervention.company.contact_email}`}>
                <Mail className="h-3.5 w-3.5 mr-1.5" /> Mail klant
              </a>
            </Button>
          )}
          {intervention.company?.contact_phone && (
            <Button size="sm" variant="outline" asChild>
              <a href={`tel:${intervention.company.contact_phone}`}>
                <PhoneCall className="h-3.5 w-3.5 mr-1.5" /> Bel
              </a>
            </Button>
          )}
          {intervention.status === 'open' && (
            <Button size="sm" onClick={() => setDialog('in_progress')}>
              <PlayCircle className="h-3.5 w-3.5 mr-1.5" /> In behandeling
            </Button>
          )}
          {intervention.status !== 'resolved' && intervention.status !== 'dismissed' && (
            <>
              <Button size="sm" variant="default" onClick={() => setDialog('resolved')}>
                <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" /> Opgelost
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDialog('dismissed')}>
                <XCircle className="h-3.5 w-3.5 mr-1.5" /> Negeren
              </Button>
            </>
          )}
        </div>
      </CardContent>

      <Dialog open={dialog !== null} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialog === 'resolved' && 'Markeren als opgelost'}
              {dialog === 'dismissed' && 'Interventie negeren'}
              {dialog === 'in_progress' && 'In behandeling nemen'}
            </DialogTitle>
          </DialogHeader>
          <Textarea
            placeholder="Optionele notitie (wat is gedaan?)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={4}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(null)}>Annuleren</Button>
            <Button onClick={submit} disabled={resolve.isPending}>Bevestigen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
