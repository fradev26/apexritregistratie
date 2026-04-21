import { useEffect, useMemo, useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { fetchAllRows, PIPELINE_STATUSES, getScoreLabel } from "@/lib/crm-utils";
import { fetchCategories, fetchAssignmentsForLeads, type LeadCategory } from "@/lib/crm-notes";
import { createSession } from "@/lib/crm-call-blocks";
import type { PipelineLead } from "../tabs/CrmPipelineTab";
import CategoryFilter from "../shared/CategoryFilter";
import { Loader2, PhoneCall } from "lucide-react";
import { toast } from "sonner";

const SIZE_OPTIONS = [5, 10, 20, 30, 40, 50];

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (sessionId: string) => void;
}

export default function NewBlockSheet({ open, onClose, onCreated }: Props) {
  const [size, setSize] = useState(10);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [scoreFilter, setScoreFilter] = useState<string>("all");
  const [followFilter, setFollowFilter] = useState<string>("all");
  const [selectedCats, setSelectedCats] = useState<Set<string>>(new Set());
  const [leads, setLeads] = useState<PipelineLead[]>([]);
  const [cats, setCats] = useState<LeadCategory[]>([]);
  const [assignments, setAssignments] = useState<Record<string, string[]>>({});
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    (async () => {
      try {
        const [l, c] = await Promise.all([
          fetchAllRows<PipelineLead>("pipeline_leads", "*", undefined, { column: "score", ascending: false }),
          fetchCategories(),
        ]);
        const ass = await fetchAssignmentsForLeads(l.map((x) => x.id));
        setLeads(l);
        setCats(c);
        setAssignments(ass);
      } finally {
        setLoading(false);
      }
    })();
  }, [open]);

  const filtered = useMemo(() => {
    const today = new Date().toISOString().split("T")[0];
    return leads.filter((l) => {
      if (l.status === "won" || l.status === "lost") return false;
      if (statusFilter !== "all" && l.status !== statusFilter) return false;
      if (scoreFilter === "hot" && l.score < 70) return false;
      if (scoreFilter === "warm" && (l.score < 40 || l.score >= 70)) return false;
      if (scoreFilter === "cold" && l.score >= 40) return false;
      if (followFilter === "overdue" && (!l.follow_up_date || l.follow_up_date >= today)) return false;
      if (followFilter === "today" && l.follow_up_date !== today) return false;
      if (followFilter === "none" && l.follow_up_date) return false;
      if (selectedCats.size > 0) {
        const ids = assignments[l.id] || [];
        if (!ids.some((id) => selectedCats.has(id))) return false;
      }
      if (!l.phone) return false;
      return true;
    });
  }, [leads, statusFilter, scoreFilter, followFilter, selectedCats, assignments]);

  const ranked = useMemo(() => {
    const today = new Date().toISOString().split("T")[0];
    return [...filtered].sort((a, b) => {
      const aOver = a.follow_up_date && a.follow_up_date < today ? 1 : 0;
      const bOver = b.follow_up_date && b.follow_up_date < today ? 1 : 0;
      if (aOver !== bOver) return bOver - aOver;
      return b.score - a.score;
    });
  }, [filtered]);

  // Auto-pick top N when filters change
  useEffect(() => {
    setPicked(new Set(ranked.slice(0, size).map((l) => l.id)));
  }, [ranked, size]);

  const togglePick = (id: string) => {
    const next = new Set(picked);
    next.has(id) ? next.delete(id) : next.add(id);
    setPicked(next);
  };

  const handleStart = async () => {
    if (picked.size === 0) {
      toast.error("Selecteer minstens 1 lead");
      return;
    }
    setCreating(true);
    try {
      // Maintain ranked order
      const orderedIds = ranked.filter((l) => picked.has(l.id)).map((l) => l.id);
      const session = await createSession({ lead_ids: orderedIds });
      toast.success("Belblok aangemaakt");
      onCreated(session.id);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2"><PhoneCall className="h-5 w-5" />Nieuw belblok</SheetTitle>
        </SheetHeader>
        <div className="space-y-4 mt-4">
          {/* Filters */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-muted-foreground">Aantal leads</label>
              <Select value={String(size)} onValueChange={(v) => setSize(Number(v))}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>{SIZE_OPTIONS.map((n) => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Status</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Alle</SelectItem>
                  {PIPELINE_STATUSES.filter((s) => s.key !== "won" && s.key !== "lost").map((s) => (
                    <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Score</label>
              <Select value={scoreFilter} onValueChange={setScoreFilter}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Alle</SelectItem>
                  <SelectItem value="hot">Hot (70+)</SelectItem>
                  <SelectItem value="warm">Warm (40-69)</SelectItem>
                  <SelectItem value="cold">Cold (&lt;40)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Follow-up</label>
              <Select value={followFilter} onValueChange={setFollowFilter}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Alle</SelectItem>
                  <SelectItem value="overdue">Overdue</SelectItem>
                  <SelectItem value="today">Vandaag</SelectItem>
                  <SelectItem value="none">Geen follow-up</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <CategoryFilter
            categories={cats}
            selected={selectedCats}
            onToggle={(id) => {
              const next = new Set(selectedCats);
              next.has(id) ? next.delete(id) : next.add(id);
              setSelectedCats(next);
            }}
            onClear={() => setSelectedCats(new Set())}
          />

          {/* Lead list */}
          <div className="border rounded-md max-h-[40vh] overflow-y-auto">
            {loading ? (
              <div className="p-4 text-center"><Loader2 className="h-4 w-4 animate-spin inline" /></div>
            ) : ranked.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">Geen leads gevonden met deze filters (leads zonder telefoonnummer worden uitgesloten).</p>
            ) : (
              ranked.map((l) => {
                const score = getScoreLabel(l.score);
                const isPicked = picked.has(l.id);
                return (
                  <label key={l.id} className="flex items-center gap-2 px-2 py-1.5 border-b hover:bg-muted/30 cursor-pointer">
                    <Checkbox checked={isPicked} onCheckedChange={() => togglePick(l.id)} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm truncate font-medium">{l.company}</div>
                      <div className="text-[11px] text-muted-foreground truncate">{l.phone} · {l.city}</div>
                    </div>
                    <Badge className={`text-[10px] ${score.color}`}>{score.label} {l.score}</Badge>
                  </label>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t">
            <span className="text-sm text-muted-foreground">{picked.size} geselecteerd</span>
            <Button onClick={handleStart} disabled={creating || picked.size === 0}>
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <PhoneCall className="h-4 w-4" />}
              Start belblok
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
