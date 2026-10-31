import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Mail, RefreshCw, Save } from 'lucide-react';
import type { BillingGate } from '@/hooks/useBillingGate';

interface Row extends BillingGate { company_id: string; name: string; billing_block_after: string | null }
export function BillingSetupTab() {
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_billing_gate_list');
    if (error) { toast.error('Overzicht laden mislukt'); return; }
    setRows(data as unknown as Row[]);
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  const save = async (row: Row, exempt: boolean, deadline: string | null) => {
    setBusy(row.company_id);
    const { error } = await supabase.rpc('admin_set_billing_gate', { _company_id: row.company_id, _exempt: exempt, _block_after: deadline });
    if (error) toast.error('Aanpassing mislukt'); else await refresh();
    setBusy(null);
  };
  const notify = async (row: Row) => {
    if (!window.confirm(`Herinnering versturen naar ${row.name}?`)) return;
    setBusy(row.company_id);
    const { data, error } = await supabase.functions.invoke('notify-company-event', { body: { event: 'billing-setup-required', companyId: row.company_id } });
    if (error || !data?.success) toast.error('Herinnering niet verstuurd'); else { toast.success('Herinnering aangeboden voor verzending'); await refresh(); }
    setBusy(null);
  };
  return <section className="space-y-4">
    <div className="flex justify-between gap-3"><h2 className="text-xl font-semibold">Facturatie in orde brengen</h2><Button variant="ghost" size="icon" onClick={refresh} aria-label="Verversen"><RefreshCw className="h-4 w-4" /></Button></div>
    <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="p-3">Bedrijf</th><th className="p-3">Status / deadline</th><th className="p-3">Herinnering</th><th className="p-3">Vrijgesteld</th><th className="p-3">Deadline aanpassen</th><th className="p-3">Actie</th></tr></thead><tbody>
      {rows.map(row => <tr key={row.company_id} className="border-b align-top">
        <td className="p-3 font-medium">{row.name}</td><td className="p-3"><Badge variant={row.state === 'blocked' ? 'destructive' : 'secondary'}>{row.state}</Badge><p className="mt-2">{row.deadline ? new Date(row.deadline).toLocaleString('nl-BE', { timeZone: 'Europe/Brussels' }) : 'Geen deadline'}</p></td>
        <td className="p-3">{row.notice_sent_at ? new Date(row.notice_sent_at).toLocaleString('nl-BE', { timeZone: 'Europe/Brussels' }) : 'Niet verstuurd'}</td>
        <td className="p-3"><Switch aria-label={`Vrijgesteld: ${row.name}`} checked={row.exempt} disabled={busy === row.company_id} onCheckedChange={value => void save(row, value, row.billing_block_after)} /></td>
        <td className="p-3"><form className="flex gap-2" onSubmit={event => { event.preventDefault(); const value = String(new FormData(event.currentTarget).get('deadline') ?? ''); void save(row, row.exempt, value ? new Date(value).toISOString() : null); }}><Input key={row.billing_block_after} name="deadline" type="datetime-local" aria-label={`Deadline: ${row.name}`} defaultValue={row.billing_block_after ? new Date(new Date(row.billing_block_after).getTime() - new Date(row.billing_block_after).getTimezoneOffset() * 60000).toISOString().slice(0,16) : ''} /><Button type="submit" variant="outline" size="icon" disabled={busy === row.company_id} aria-label="Deadline opslaan"><Save className="h-4 w-4" /></Button></form></td>
        <td className="p-3"><Button variant="outline" disabled={busy === row.company_id || row.exempt} onClick={() => void notify(row)}><Mail className="h-4 w-4 mr-2" />Herinnering versturen</Button></td>
      </tr>)}
    </tbody></table></div>
  </section>;
}