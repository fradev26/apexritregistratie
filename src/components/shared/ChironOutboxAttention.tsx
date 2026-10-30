import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';
import { AlertTriangle, RefreshCw, Send } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { getChironErrorInfo } from '@/lib/chiron-error-codes';

interface OutboxRow {
  id: string;
  company_id: string;
  ritnummer: string;
  message_type: string;
  state: string;
  attempts: number;
  broncreatiedatum: string;
  last_error_codes: string[] | null;
  last_error_message: string | null;
  payload: Record<string, unknown>;
}

interface IssueRide {
  id: string;
  ritnummer: string;
  start_time: string | null;
  chiron_open_issue: 'missing_arrival' | 'open_departure_cancelled' | 'offline_action_rejected' | null;
  chiron_issue_deadline: string | null;
  chiron_issue_detail: string | null;
  price_eur: number | null;
  accumulated_km: number | null;
  afstand_km: number | null;
  last_gps_lat: number | null;
  last_gps_lng: number | null;
  last_gps_at: string | null;
  contractnummer: string | null;
  contractant: string | null;
  driver_late_completion: LateCompletion | null;
}

interface LateCompletion {
  tijdstip: string | null;
  lat: number | null;
  lng: number | null;
  afstand_km: number | null;
  prijs_eur: number | null;
  betaalwijze: string | null;
  submitted_at: string;
}

const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const ATTENTION_STATES = ['needs_correction', 'rejected', 'failed_config', 'expired', 'pending'];

const STATE_LABEL: Record<string, string> = {
  needs_correction: 'Corrigeren',
  rejected: 'Afgewezen',
  failed_config: 'Koppelingsfout',
  expired: 'Verlopen',
  pending: 'In wachtrij',
};

function explain(row: OutboxRow): string {
  const codes = (row.last_error_codes ?? []).filter((c) => /^CH\d{4}$/.test(c));
  if (codes.length) return codes.map((c) => `${c}: ${getChironErrorInfo(c).message}`).join(' · ');
  return row.last_error_message ?? '';
}

/** Chiron-berichten die aandacht vragen, met "corrigeren en opnieuw versturen". */
export function ChironOutboxAttention({ companyId }: { companyId?: string }) {
  const [rows, setRows] = useState<OutboxRow[]>([]);
  const [editing, setEditing] = useState<OutboxRow | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [issues, setIssues] = useState<IssueRide[]>([]);
  const [fixing, setFixing] = useState<IssueRide | null>(null);
  const [fix, setFix] = useState<Record<string, string>>({});
  const [resolving, setResolving] = useState<IssueRide | null>(null);
  const [note, setNote] = useState('');
  const [search, setSearch] = useState('');
  const [found, setFound] = useState<OutboxRow[]>([]);

  const load = useCallback(async () => {
    // chiron_outbox staat (nog) niet in de gegenereerde types
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let q = (supabase as any).from('chiron_outbox')
      .select('id, company_id, ritnummer, message_type, state, attempts, broncreatiedatum, last_error_codes, last_error_message, payload')
      .in('state', ATTENTION_STATES)
      .order('broncreatiedatum', { ascending: false })
      .limit(50);
    if (companyId) q = q.eq('company_id', companyId);
    const { data } = await q;
    // "pending" enkel tonen als het al een tijd niet lukt
    setRows(((data ?? []) as OutboxRow[]).filter((r) => r.state !== 'pending' || r.attempts >= 3));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let iq = (supabase as any).from('rides')
      .select('id, ritnummer, start_time, chiron_open_issue, chiron_issue_deadline, chiron_issue_detail, price_eur, accumulated_km, afstand_km, last_gps_lat, last_gps_lng, last_gps_at, contractnummer, contractant, driver_late_completion')
      .or('chiron_open_issue.not.is.null,driver_late_completion.not.is.null')
      .order('start_time', { ascending: false })
      .limit(50);
    if (companyId) iq = iq.eq('company_id', companyId);
    const { data: iss } = await iq;
    setIssues((iss ?? []) as IssueRide[]);
  }, [companyId]);

  useEffect(() => { load(); }, [load]);

  const isAdminView = !companyId;
  if (rows.length === 0 && issues.length === 0 && !isAdminView) return null;

  const findSent = async () => {
    const nr = search.trim();
    if (!nr) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabase as any).from('chiron_outbox')
      .select('id, company_id, ritnummer, message_type, state, attempts, broncreatiedatum, last_error_codes, last_error_message, payload')
      .eq('ritnummer', nr).order('broncreatiedatum', { ascending: true });
    setFound((data ?? []) as OutboxRow[]);
    if (!data?.length) toast.error('Geen Chiron-bericht gevonden voor dit ritnummer.');
  };

  const applyLate = async (r: IssueRide) => {
    const p = r.driver_late_completion;
    if (!p) return;
    setBusy(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: ob } = await (supabase as any).from('chiron_outbox')
      .select('id').eq('ride_id', r.id).eq('message_type', 'aankomst').maybeSingle();
    if (!ob?.id) { toast.error('Aankomstbericht niet gevonden.'); setBusy(false); return; }
    const patch: Record<string, unknown> = {};
    if (p.tijdstip) patch.tijdstip = p.tijdstip;
    if (p.lat != null && p.lng != null && !(p.lat === 0 && p.lng === 0)) { patch.lat = p.lat; patch.lng = p.lng; }
    if (p.afstand_km != null) patch.afstand_km = p.afstand_km;
    if (p.prijs_eur != null) patch.prijs_eur = p.prijs_eur;
    if (p.betaalwijze) patch.betaalwijze = p.betaalwijze;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any).rpc('correct_and_resend_outbox', { _id: ob.id, _fields: patch });
    if (error) toast.error(error.message);
    else {
      await supabase.functions.invoke('chiron-proxy', { body: { outboxId: ob.id } }).catch(() => undefined);
      toast.success('Voorstel toegepast en opnieuw aangeboden aan Chiron');
      load();
    }
    setBusy(false);
  };

  const openFix = (r: IssueRide) => {
    setFix({
      prijs: r.price_eur != null ? String(r.price_eur) : '',
      km: (r.accumulated_km ?? r.afstand_km) != null ? String(r.accumulated_km ?? r.afstand_km) : '',
      lat: r.last_gps_lat != null && r.last_gps_lat !== 0 ? String(r.last_gps_lat) : '',
      lng: r.last_gps_lng != null && r.last_gps_lng !== 0 ? String(r.last_gps_lng) : '',
      ts: toLocalInput(r.last_gps_at ?? r.start_time ?? new Date().toISOString()),
      contractnummer: r.contractnummer ?? '',
      contractant: r.contractant ?? '',
    });
    setFixing(r);
  };

  const submitFix = async () => {
    if (!fixing) return;
    const n = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')));
    const prijs = n(fix.prijs), km = n(fix.km), lat = n(fix.lat), lng = n(fix.lng);
    if ([prijs, km, lat, lng].some((x) => !Number.isFinite(x))) { toast.error('Vul prijs, afstand en eindpunt volledig in.'); return; }
    if (lat === 0 && lng === 0) { toast.error('Eindpunt 0,0 is ongeldig.'); return; }
    if (!fix.ts) { toast.error('Vul het aankomsttijdstip in.'); return; }
    setBusy(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase as any).rpc('manager_complete_open_ride', {
      _ride_id: fixing.id, _ts: new Date(fix.ts).toISOString(), _lat: lat, _lng: lng,
      _afstand_km: km, _prijs_eur: prijs,
      _contractnummer: fix.contractnummer.trim() || null, _contractant: fix.contractant.trim() || null,
    });
    if (error) {
      toast.error(error.message);
    } else {
      if (data?.outbox_id) await supabase.functions.invoke('chiron-proxy', { body: { outboxId: data.outbox_id } }).catch(() => undefined);
      toast.success('Aankomst aangeboden aan Chiron');
      setFixing(null);
      load();
    }
    setBusy(false);
  };

  const submitResolve = async () => {
    if (!resolving) return;
    setBusy(true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any).rpc('resolve_open_departure', { _ride_id: resolving.id, _note: note });
    if (error) toast.error(error.message);
    else { toast.success('Open vertrek gemarkeerd als afgehandeld'); setResolving(null); setNote(''); load(); }
    setBusy(false);
  };

  const openEdit = (row: OutboxRow) => {
    const p = row.payload ?? {};
    setFields({
      tijdstip: typeof p.tijdstip === 'string' ? toLocalInput(p.tijdstip) : '',
      prijs_eur: p.prijs_eur != null ? String(p.prijs_eur) : '',
      afstand_km: p.afstand_km != null ? String(p.afstand_km) : '',
      contractnummer: (p.contractnummer as string) ?? '',
      contractant: (p.contractant as string) ?? '',
    });
    setEditing(row);
  };

  const resend = async () => {
    if (!editing) return;
    setBusy(true);
    const patch: Record<string, unknown> = {};
    const prevTs = typeof editing.payload?.tijdstip === 'string' ? toLocalInput(editing.payload.tijdstip as string) : '';
    if (fields.tijdstip && fields.tijdstip !== prevTs) patch.tijdstip = new Date(fields.tijdstip).toISOString();
    if (editing.message_type === 'aankomst') {
      if (fields.prijs_eur !== '') patch.prijs_eur = Number(fields.prijs_eur.replace(',', '.'));
      if (fields.afstand_km !== '') patch.afstand_km = Number(fields.afstand_km.replace(',', '.'));
      patch.contractnummer = fields.contractnummer.trim() || null;
      patch.contractant = fields.contractant.trim() || null;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any).rpc('correct_and_resend_outbox', { _id: editing.id, _fields: patch });
    if (error) {
      toast.error(error.message);
    } else {
      await supabase.functions.invoke('chiron-proxy', { body: { outboxId: editing.id } }).catch(() => undefined);
      toast.success('Bericht opnieuw aangeboden aan Chiron');
      setEditing(null);
      setFound([]);
      load();
    }
    setBusy(false);
  };

  return (
    <Card className="border-destructive/30">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-destructive" />
          Chiron-berichten die aandacht vragen ({rows.length + issues.length})
        </CardTitle>
        <Button variant="ghost" size="icon" onClick={load} aria-label="Vernieuwen">
          <RefreshCw className="h-4 w-4" />
        </Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {issues.map((r) => (
          <div key={r.id} className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-mono">{r.ritnummer}</span>
                {r.driver_late_completion && <Badge variant="secondary">Correctievoorstel chauffeur</Badge>}
                {r.chiron_open_issue && <Badge variant="destructive">
                  {r.chiron_open_issue === 'missing_arrival' ? 'Rit zonder aankomst'
                    : r.chiron_open_issue === 'offline_action_rejected' ? 'Offline actie geweigerd'
                    : 'Open vertrek bij Chiron'}
                </Badge>}
                {r.start_time && (
                  <span className="text-xs text-muted-foreground">vertrek {format(new Date(r.start_time), 'dd MMM HH:mm', { locale: nl })}</span>
                )}
              </div>
              <p className="text-xs text-muted-foreground break-words">
                {(r.chiron_open_issue === 'missing_arrival' || r.chiron_open_issue === 'offline_action_rejected') && r.chiron_issue_deadline
                  ? `${r.chiron_open_issue === 'offline_action_rejected' ? 'Corrigeer de rit en registreer' : 'Vul prijs en eindpunt aan'} vóór ${format(new Date(r.chiron_issue_deadline), 'dd MMM yyyy HH:mm', { locale: nl })}. `
                  : ''}
                {r.chiron_issue_detail}
              </p>
              {r.driver_late_completion && (
                <p className="text-xs text-muted-foreground break-words">
                  Chauffeur gaf later door:
                  {r.driver_late_completion.tijdstip ? ` aankomst ${format(new Date(r.driver_late_completion.tijdstip), 'dd MMM HH:mm', { locale: nl })}` : ''}
                  {r.driver_late_completion.afstand_km != null ? ` · ${r.driver_late_completion.afstand_km} km` : ''}
                  {r.driver_late_completion.prijs_eur != null ? ` · € ${r.driver_late_completion.prijs_eur}` : ''}
                </p>
              )}
            </div>
            {r.driver_late_completion ? (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => applyLate(r)}>
                <Send className="h-4 w-4 mr-2" /> Voorstel toepassen
              </Button>
            ) : r.chiron_open_issue === 'missing_arrival' ? (
              <Button size="sm" variant="outline" onClick={() => openFix(r)}>
                <Send className="h-4 w-4 mr-2" /> Aankomst aanvullen
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => setResolving(r)}>Afgehandeld</Button>
            )}
          </div>
        ))}
        {rows.map((row) => (
          <div key={row.id} className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-mono">{row.ritnummer}</span>
                <Badge variant="outline">{row.message_type}</Badge>
                <Badge variant={row.state === 'pending' ? 'secondary' : 'destructive'}>{STATE_LABEL[row.state] ?? row.state}</Badge>
                <span className="text-xs text-muted-foreground">
                  {format(new Date(row.broncreatiedatum), 'dd MMM HH:mm', { locale: nl })}
                </span>
              </div>
              <p className="text-xs text-muted-foreground break-words">{explain(row)}</p>
            </div>
            {['needs_correction', 'rejected', 'failed_config'].includes(row.state) && (
              <Button size="sm" variant="outline" onClick={() => openEdit(row)}>
                <Send className="h-4 w-4 mr-2" /> Corrigeren en opnieuw versturen
              </Button>
            )}
          </div>
        ))}
        {isAdminView && (
          <div className="space-y-2 rounded-md border p-3">
            <Label htmlFor="sent-search">Verzonden bericht corrigeren (ritnummer)</Label>
            <div className="flex gap-2">
              <Input id="sent-search" value={search} onChange={(e) => setSearch(e.target.value)} />
              <Button size="sm" variant="outline" onClick={findSent}>Zoeken</Button>
            </div>
            {found.map((row) => (
              <div key={row.id} className="flex items-center justify-between gap-2 text-sm">
                <span><span className="font-mono">{row.ritnummer}</span> · {row.message_type} · {row.state}</span>
                {!['sending', 'expired'].includes(row.state) && (
                  <Button size="sm" variant="ghost" onClick={() => openEdit(row)}>Corrigeren</Button>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Corrigeren en opnieuw versturen</DialogTitle>
            <DialogDescription>
              {editing?.ritnummer} — {editing?.message_type}. Pas de gegevens aan (bv. nummerplaat of pasnummer in Vloot) en verstuur opnieuw.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            <Label htmlFor="tijdstip">{editing?.message_type === 'aankomst' ? 'Aankomsttijdstip' : 'Vertrektijdstip'}</Label>
            <Input id="tijdstip" type="datetime-local" value={fields.tijdstip ?? ''} onChange={(e) => setFields((f) => ({ ...f, tijdstip: e.target.value }))} />
          </div>
          {editing?.message_type === 'aankomst' && (
            <div className="grid grid-cols-2 gap-3">
              {([
                ['prijs_eur', 'Prijs (€)'], ['afstand_km', 'Afstand (km)'],
                ['contractnummer', 'Contractnummer'], ['contractant', 'Contractant'],
              ] as const).map(([k, label]) => (
                <div key={k} className="space-y-1">
                  <Label htmlFor={k}>{label}</Label>
                  <Input id={k} value={fields[k] ?? ''} onChange={(e) => setFields((f) => ({ ...f, [k]: e.target.value }))} />
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)} disabled={busy}>Annuleren</Button>
            <Button onClick={resend} disabled={busy}>Opnieuw versturen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!fixing} onOpenChange={(o) => !o && setFixing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rit zonder aankomst aanvullen</DialogTitle>
            <DialogDescription>
              {fixing?.ritnummer} — vul de echte prijs, afstand en het eindpunt in. De aankomst wordt via de wachtrij naar Chiron verstuurd.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            {([
              ['prijs', 'Prijs (€) *'], ['km', 'Afstand (km) *'],
              ['lat', 'Eindpunt breedtegraad *'], ['lng', 'Eindpunt lengtegraad *'],
              ['contractnummer', 'Contractnummer'], ['contractant', 'Contractant'],
            ] as const).map(([k, label]) => (
              <div key={k} className="space-y-1">
                <Label htmlFor={`fix-${k}`}>{label}</Label>
                <Input id={`fix-${k}`} value={fix[k] ?? ''} onChange={(e) => setFix((f) => ({ ...f, [k]: e.target.value }))} />
              </div>
            ))}
            <div className="col-span-2 space-y-1">
              <Label htmlFor="fix-ts">Aankomsttijdstip *</Label>
              <Input id="fix-ts" type="datetime-local" value={fix.ts ?? ''} onChange={(e) => setFix((f) => ({ ...f, ts: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFixing(null)} disabled={busy}>Annuleren</Button>
            <Button onClick={submitFix} disabled={busy}>Aankomst versturen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!resolving} onOpenChange={(o) => !o && setResolving(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Open vertrek afhandelen</DialogTitle>
            <DialogDescription>
              {resolving?.ritnummer} werd geannuleerd na vertrek. APEX stuurt hiervoor niets naar Chiron. Noteer hoe u dit in het Chiron-portaal heeft afgehandeld.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            <Label htmlFor="resolve-note">Notitie</Label>
            <Input id="resolve-note" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResolving(null)} disabled={busy}>Annuleren</Button>
            <Button onClick={submitResolve} disabled={busy}>Markeer als afgehandeld</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
