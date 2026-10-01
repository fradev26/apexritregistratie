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
  }, [companyId]);

  useEffect(() => { load(); }, [load]);

  if (!companyId && rows.length === 0) return null;
  if (rows.length === 0) return null;

  const openEdit = (row: OutboxRow) => {
    const p = row.payload ?? {};
    setFields({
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
      load();
    }
    setBusy(false);
  };

  return (
    <Card className="border-destructive/30">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-destructive" />
          Chiron-berichten die aandacht vragen ({rows.length})
        </CardTitle>
        <Button variant="ghost" size="icon" onClick={load} aria-label="Vernieuwen">
          <RefreshCw className="h-4 w-4" />
        </Button>
      </CardHeader>
      <CardContent className="space-y-2">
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
      </CardContent>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Corrigeren en opnieuw versturen</DialogTitle>
            <DialogDescription>
              {editing?.ritnummer} — {editing?.message_type}. Pas de gegevens aan (bv. nummerplaat of pasnummer in Vloot) en verstuur opnieuw.
            </DialogDescription>
          </DialogHeader>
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
    </Card>
  );
}
