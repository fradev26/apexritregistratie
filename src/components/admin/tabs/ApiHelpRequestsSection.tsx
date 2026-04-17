import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { LifeBuoy, Phone, Mail, CheckCircle2, UserCheck, Eye, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';

interface HelpRequest {
  id: string;
  company_id: string;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  reason: string | null;
  contact_phone: string | null;
  preferred_contact_method: 'email' | 'phone';
  admin_notes: string | null;
  assigned_admin_id: string | null;
  created_at: string;
  company?: { name: string; contact_email: string; contact_phone: string | null; kbo_number: string };
}

interface Props {
  onOpenCompany?: (companyId: string) => void;
}

export function ApiHelpRequestsSection({ onOpenCompany }: Props) {
  const [requests, setRequests] = useState<HelpRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('api_setup_requests')
      .select('*')
      .in('status', ['pending', 'in_progress'])
      .order('created_at', { ascending: true });

    const list = (data ?? []) as HelpRequest[];
    if (list.length) {
      const ids = Array.from(new Set(list.map((r) => r.company_id)));
      const { data: companies } = await supabase
        .from('companies')
        .select('id, name, contact_email, contact_phone, kbo_number')
        .in('id', ids);
      const byId = new Map((companies ?? []).map((c: any) => [c.id, c]));
      list.forEach((r) => (r.company = byId.get(r.company_id) as any));
    }
    setRequests(list);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const channel = supabase
      .channel('api-help-requests')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'api_setup_requests' }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const updateStatus = async (req: HelpRequest, status: HelpRequest['status']) => {
    setBusyId(req.id);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const patch: any = { status, admin_notes: notesDraft[req.id] ?? req.admin_notes };
      if (status === 'in_progress') patch.assigned_admin_id = userData.user?.id;
      if (status === 'completed') patch.completed_at = new Date().toISOString();

      const { error } = await supabase.from('api_setup_requests').update(patch).eq('id', req.id);
      if (error) throw error;

      // log admin action
      if (userData.user) {
        await supabase.from('admin_activity_log').insert({
          admin_user_id: userData.user.id,
          action: `api_help_${status}`,
          entity_type: 'api_setup_request',
          entity_id: req.id,
          details: { company_id: req.company_id },
        });
      }

      toast.success('Status bijgewerkt');
      await load();
    } catch (e: any) {
      toast.error(e?.message || 'Kon status niet bijwerken');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-6 text-center text-muted-foreground text-sm">
          <Loader2 className="h-4 w-4 inline animate-spin mr-2" /> Hulpverzoeken laden...
        </CardContent>
      </Card>
    );
  }

  if (requests.length === 0) return null;

  return (
    <Card className="border-primary/40">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <LifeBuoy className="h-5 w-5 text-primary" />
          API-hulpverzoeken
          <Badge variant="secondary">{requests.length}</Badge>
        </CardTitle>
        <CardDescription>
          Klanten die hulp hebben gevraagd bij het instellen van hun Chiron API-koppeling.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {requests.map((req) => (
          <div key={req.id} className="rounded-lg border border-border bg-card p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="font-semibold">{req.company?.name ?? 'Onbekend bedrijf'}</div>
                <div className="text-xs text-muted-foreground">
                  KBO {req.company?.kbo_number ?? '-'} · aangevraagd{' '}
                  {format(new Date(req.created_at), 'd MMM yyyy HH:mm', { locale: nl })}
                </div>
              </div>
              <Badge variant={req.status === 'in_progress' ? 'default' : 'secondary'}>
                {req.status === 'pending' ? 'Nieuw' : 'In behandeling'}
              </Badge>
            </div>

            <div className="grid sm:grid-cols-2 gap-2 text-sm">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <a href={`mailto:${req.company?.contact_email}`} className="text-primary hover:underline">
                  {req.company?.contact_email ?? '-'}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-muted-foreground" />
                {req.contact_phone || req.company?.contact_phone || '-'}
                {req.preferred_contact_method === 'phone' && (
                  <Badge variant="outline" className="text-xs">voorkeur</Badge>
                )}
              </div>
            </div>

            {req.reason && (
              <div className="rounded-md bg-muted p-3 text-sm whitespace-pre-wrap">
                {req.reason}
              </div>
            )}

            <Textarea
              placeholder="Interne notities (optioneel)"
              defaultValue={req.admin_notes ?? ''}
              onChange={(e) => setNotesDraft({ ...notesDraft, [req.id]: e.target.value })}
              rows={2}
            />

            <div className="flex flex-wrap gap-2">
              {onOpenCompany && (
                <Button size="sm" variant="outline" onClick={() => onOpenCompany(req.company_id)} className="gap-1">
                  <Eye className="h-4 w-4" /> Open bedrijf
                </Button>
              )}
              {req.status === 'pending' && (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busyId === req.id}
                  onClick={() => updateStatus(req, 'in_progress')}
                  className="gap-1"
                >
                  <UserCheck className="h-4 w-4" /> Toewijzen aan mij
                </Button>
              )}
              <Button
                size="sm"
                disabled={busyId === req.id}
                onClick={() => updateStatus(req, 'completed')}
                className="gap-1"
              >
                <CheckCircle2 className="h-4 w-4" /> Markeer als opgelost
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
