import { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { fetchAllRows, FOLLOW_UP_DAYS, logActivity, PIPELINE_STATUSES } from "@/lib/crm-utils";
import { fetchNotesForLeads, createNote, type LeadNote } from "@/lib/crm-notes";
import { updateSession, type CallBlockSession, type CallResult } from "@/lib/crm-call-blocks";
import type { PipelineLead } from "../tabs/CrmPipelineTab";
import { supabase } from "@/integrations/supabase/client";
import { format, addDays } from "date-fns";
import { Phone, Mail, Globe, ChevronLeft, ChevronRight, Loader2, Check, X, PhoneOff, CalendarClock, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

interface Props {
  session: CallBlockSession;
  onComplete: () => void;
}

const OUTCOMES: { key: CallResult["outcome"]; label: string; status: string; icon: any; variant: any }[] = [
  { key: "reached", label: "Bereikt", status: "warm_lead", icon: Check, variant: "default" },
  { key: "no_answer", label: "Niet opgenomen", status: "no_answer", icon: PhoneOff, variant: "secondary" },
  { key: "not_interested", label: "Niet geïnteresseerd", status: "not_interested", icon: X, variant: "outline" },
  { key: "demo_booked", label: "Demo geboekt", status: "demo_scheduled", icon: CalendarClock, variant: "default" },
  { key: "callback", label: "Callback later", status: "warm_lead", icon: CalendarClock, variant: "secondary" },
];

export default function CallBlockSessionView({ session, onComplete }: Props) {
  const [leads, setLeads] = useState<PipelineLead[]>([]);
  const [notes, setNotes] = useState<Record<string, LeadNote[]>>({});
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(session.current_index || 0);
  const [callNote, setCallNote] = useState("");
  const [results, setResults] = useState<Record<string, CallResult>>(session.call_results || {});
  const [saving, setSaving] = useState(false);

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

  const current = leads[index];
  const progress = leads.length > 0 ? ((index + 1) / leads.length) * 100 : 0;
  const prep = useMemo(() => session.prep_notes?.[current?.id || ""]?.note || "", [session, current]);

  const persistIndex = async (i: number) => {
    await updateSession(session.id, { current_index: i } as any);
  };

  const recordOutcome = async (outcome: CallResult["outcome"], statusKey: string) => {
    if (!current) return;
    setSaving(true);
    try {
      const result: CallResult = { outcome, note: callNote.trim() || undefined, recorded_at: new Date().toISOString() };
      const next = { ...results, [current.id]: result };
      setResults(next);

      // Update lead status + follow_up
      const followDays = FOLLOW_UP_DAYS[statusKey];
      const updates: any = { status: statusKey, last_contact_date: new Date().toISOString() };
      if (followDays) updates.follow_up_date = format(addDays(new Date(), followDays), "yyyy-MM-dd");
      await (supabase.from("pipeline_leads") as any).update(updates).eq("id", current.id);

      // Log activity + create persistent note
      await logActivity(current.id, "call", `Belblok: ${OUTCOMES.find((o) => o.key === outcome)?.label}`);
      if (callNote.trim()) {
        await createNote(current.id, `[Belblok] ${callNote.trim()}`);
      }

      // Persist session
      await updateSession(session.id, { call_results: next } as any);

      // Advance
      if (index < leads.length - 1) {
        const ni = index + 1;
        setIndex(ni);
        setCallNote("");
        await persistIndex(ni);
      } else {
        await updateSession(session.id, { status: "completed" } as any);
        toast.success("Belblok voltooid");
        onComplete();
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const goPrev = async () => {
    if (index > 0) {
      const ni = index - 1;
      setIndex(ni);
      setCallNote("");
      await persistIndex(ni);
    }
  };

  const goNext = async () => {
    if (index < leads.length - 1) {
      const ni = index + 1;
      setIndex(ni);
      setCallNote("");
      await persistIndex(ni);
    }
  };

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (!current) return <p className="text-muted-foreground">Geen leads in deze sessie.</p>;

  const existingResult = results[current.id];

  return (
    <div className="space-y-3">
      {/* Progress */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span>Lead {index + 1} / {leads.length}</span>
          <span>{Object.keys(results).length} afgehandeld</span>
        </div>
        <Progress value={progress} className="h-2" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Left: lead info */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <div>
              <h2 className="text-xl font-semibold">{current.company}</h2>
              {current.contact_name && <p className="text-sm text-muted-foreground">{current.contact_name}</p>}
            </div>

            <div className="space-y-2">
              {current.phone && (
                <a href={`tel:${current.phone}`} className="flex items-center gap-2 p-3 bg-primary text-primary-foreground rounded-md font-medium hover:opacity-90">
                  <Phone className="h-5 w-5" />
                  Bel: {current.phone}
                </a>
              )}
              <div className="flex flex-wrap gap-2 text-xs">
                {current.email && <a href={`mailto:${current.email}`} className="inline-flex items-center gap-1 hover:underline"><Mail className="h-3 w-3" />{current.email}</a>}
                {current.website && <a href={current.website.startsWith("http") ? current.website : `https://${current.website}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline"><Globe className="h-3 w-3" />Website</a>}
              </div>
              {(current.street || current.city) && (
                <p className="text-xs text-muted-foreground">
                  {[current.street, current.house_number].filter(Boolean).join(" ")}
                  {(current.street && current.city) && ", "}
                  {[current.postcode, current.city].filter(Boolean).join(" ")}
                </p>
              )}
            </div>

            {prep && (
              <div className="bg-accent/30 rounded p-2">
                <p className="text-xs font-medium text-muted-foreground mb-1">Prep-notitie:</p>
                <p className="text-sm whitespace-pre-wrap">{prep}</p>
              </div>
            )}

            {(notes[current.id] || []).length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Historiek ({(notes[current.id] || []).length}):</p>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {(notes[current.id] || []).slice(0, 5).map((n) => (
                    <p key={n.id} className="text-xs border-l-2 pl-2 text-muted-foreground whitespace-pre-wrap">{n.note}</p>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: outcomes */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <div>
              <p className="text-sm font-medium mb-2">Notitie van dit gesprek</p>
              <Textarea
                value={callNote}
                onChange={(e) => setCallNote(e.target.value)}
                placeholder="Wat is er besproken?"
                rows={4}
              />
            </div>

            <div>
              <p className="text-sm font-medium mb-2">Resultaat</p>
              <div className="grid grid-cols-1 gap-2">
                {OUTCOMES.map((o) => {
                  const Icon = o.icon;
                  return (
                    <Button
                      key={o.key}
                      variant={o.variant}
                      onClick={() => recordOutcome(o.key, o.status)}
                      disabled={saving}
                      className="justify-start"
                    >
                      <Icon className="h-4 w-4 mr-2" />
                      {o.label}
                    </Button>
                  );
                })}
              </div>
            </div>

            {existingResult && (
              <Badge variant="outline" className="gap-1">
                <CheckCircle2 className="h-3 w-3" />
                Reeds genoteerd: {OUTCOMES.find((o) => o.key === existingResult.outcome)?.label}
              </Badge>
            )}

            <div className="flex justify-between pt-2 border-t">
              <Button variant="ghost" size="sm" onClick={goPrev} disabled={index === 0}>
                <ChevronLeft className="h-4 w-4" />Vorige
              </Button>
              <Button variant="ghost" size="sm" onClick={goNext} disabled={index === leads.length - 1}>
                Volgende<ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
