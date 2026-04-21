import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { fetchAllRows } from "@/lib/crm-utils";
import { updateSession, type CallBlockSession } from "@/lib/crm-call-blocks";
import type { PipelineLead } from "../tabs/CrmPipelineTab";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface Props {
  session: CallBlockSession;
  onClose: () => void;
}

const OUTCOME_LABELS: Record<string, string> = {
  reached: "Bereikt",
  no_answer: "Niet opgenomen",
  not_interested: "Niet geïnteresseerd",
  demo_booked: "Demo geboekt",
  callback: "Callback",
};

export default function CallBlockSummary({ session, onClose }: Props) {
  const [leads, setLeads] = useState<PipelineLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    (async () => {
      const all = await fetchAllRows<PipelineLead>("pipeline_leads");
      setLeads(session.lead_ids.map((id) => all.find((l) => l.id === id)).filter(Boolean) as PipelineLead[]);
      setLoading(false);
    })();
  }, [session.id]);

  const counts: Record<string, number> = {};
  Object.values(session.call_results || {}).forEach((r) => {
    counts[r.outcome] = (counts[r.outcome] || 0) + 1;
  });

  const handleClose = async () => {
    setClosing(true);
    try {
      await updateSession(session.id, { status: "completed" } as any);
      toast.success("Sessie afgesloten");
      onClose();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setClosing(false);
    }
  };

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-green-600" />Belblok afgerond</h2>
          <p className="text-sm text-muted-foreground">{leads.length} leads gebeld</p>
        </div>
        <Button onClick={handleClose} disabled={closing}>
          {closing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Sluit & terug
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        {Object.entries(OUTCOME_LABELS).map(([key, label]) => (
          <Card key={key}>
            <CardContent className="p-3 text-center">
              <p className="text-2xl font-bold">{counts[key] || 0}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="text-sm font-medium">Per lead</h3>
        {leads.map((l) => {
          const r = session.call_results?.[l.id];
          return (
            <Card key={l.id}>
              <CardContent className="p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">{l.company}</p>
                  {r?.note && <p className="text-xs text-muted-foreground truncate">{r.note}</p>}
                </div>
                {r ? (
                  <Badge variant="outline">{OUTCOME_LABELS[r.outcome] || r.outcome}</Badge>
                ) : (
                  <Badge variant="secondary">Geen resultaat</Badge>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
