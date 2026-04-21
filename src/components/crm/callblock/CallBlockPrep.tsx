import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { fetchAllRows, getScoreLabel } from "@/lib/crm-utils";
import { fetchNotesForLeads, type LeadNote } from "@/lib/crm-notes";
import { updateSession, debounce, type CallBlockSession } from "@/lib/crm-call-blocks";
import type { PipelineLead } from "../tabs/CrmPipelineTab";
import { Globe, Phone, Mail, Loader2, ArrowRight } from "lucide-react";
import { toast } from "sonner";

interface Props {
  session: CallBlockSession;
  onStart: () => void;
}

export default function CallBlockPrep({ session, onStart }: Props) {
  const [leads, setLeads] = useState<PipelineLead[]>([]);
  const [notes, setNotes] = useState<Record<string, LeadNote[]>>({});
  const [prepNotes, setPrepNotes] = useState<Record<string, string>>(
    Object.fromEntries(Object.entries(session.prep_notes || {}).map(([k, v]) => [k, v.note]))
  );
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const all = await fetchAllRows<PipelineLead>("pipeline_leads");
        const filtered = session.lead_ids
          .map((id) => all.find((l) => l.id === id))
          .filter(Boolean) as PipelineLead[];
        setLeads(filtered);
        const notesMap = await fetchNotesForLeads(session.lead_ids);
        setNotes(notesMap);
      } finally {
        setLoading(false);
      }
    })();
  }, [session.id]);

  const debouncedSave = debounce(async (next: Record<string, string>) => {
    const payload: Record<string, { note: string; day: string }> = {};
    Object.entries(next).forEach(([id, n]) => {
      if (n.trim()) payload[id] = { note: n, day: new Date().toISOString().split("T")[0] };
    });
    await updateSession(session.id, { prep_notes: payload } as any);
  }, 600);

  const handleNote = (leadId: string, value: string) => {
    const next = { ...prepNotes, [leadId]: value };
    setPrepNotes(next);
    debouncedSave(next);
  };

  const handleStart = async () => {
    setStarting(true);
    try {
      await updateSession(session.id, { status: "active", current_index: 0 } as any);
      onStart();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setStarting(false);
    }
  };

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Voorbereiding</h2>
          <p className="text-sm text-muted-foreground">{leads.length} leads — voeg research/aantekeningen toe</p>
        </div>
        <Button onClick={handleStart} disabled={starting}>
          {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          Start belronde
        </Button>
      </div>

      <div className="space-y-2">
        {leads.map((l, idx) => {
          const score = getScoreLabel(l.score);
          return (
            <Card key={l.id}>
              <CardContent className="p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">#{idx + 1}</span>
                      <span className="font-medium">{l.company}</span>
                      <Badge className={`text-[10px] ${score.color}`}>{score.label} {l.score}</Badge>
                    </div>
                    {l.contact_name && <p className="text-xs text-muted-foreground">{l.contact_name}</p>}
                    <div className="flex items-center gap-1 mt-1">
                      {l.phone && <a href={`tel:${l.phone}`} className="text-xs inline-flex items-center gap-1 hover:underline"><Phone className="h-3 w-3" />{l.phone}</a>}
                      {l.email && <a href={`mailto:${l.email}`} className="text-xs inline-flex items-center gap-1 hover:underline"><Mail className="h-3 w-3" />{l.email}</a>}
                      {l.website && <a href={l.website.startsWith("http") ? l.website : `https://${l.website}`} target="_blank" rel="noreferrer" className="text-xs inline-flex items-center gap-1 hover:underline"><Globe className="h-3 w-3" />Website</a>}
                    </div>
                  </div>
                </div>
                {(notes[l.id] || []).length > 0 && (
                  <div className="bg-muted/40 rounded p-2 text-xs space-y-1 max-h-24 overflow-y-auto">
                    <p className="font-medium text-muted-foreground">Eerdere notities:</p>
                    {(notes[l.id] || []).slice(0, 3).map((n) => (
                      <p key={n.id} className="border-l-2 border-border pl-2 whitespace-pre-wrap">{n.note}</p>
                    ))}
                  </div>
                )}
                <Textarea
                  placeholder="Prep-notitie voor vandaag..."
                  value={prepNotes[l.id] || ""}
                  onChange={(e) => handleNote(l.id, e.target.value)}
                  rows={2}
                  className="text-sm"
                />
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
