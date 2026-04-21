import { useEffect, useMemo, useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { fetchAllRows, getScoreLabel } from "@/lib/crm-utils";
import { fetchCategories, fetchAssignmentsForLeads, type LeadCategory } from "@/lib/crm-notes";
import { createSession } from "@/lib/crm-call-blocks";
import type { PipelineLead } from "../tabs/CrmPipelineTab";
import CategoryFilter from "../shared/CategoryFilter";
import { CalendarDays, Loader2, Plus, Trash2, PhoneCall } from "lucide-react";
import { format, addDays } from "date-fns";
import { nl } from "date-fns/locale";
import { toast } from "sonner";

const SIZE_OPTIONS = [5, 10, 20, 30, 40, 50];

interface PlannedBlock {
  id: string; // local
  date: string; // yyyy-mm-dd
  size: number;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export default function BulkPlanningSheet({ open, onClose, onCreated }: Props) {
  const [leads, setLeads] = useState<PipelineLead[]>([]);
  const [cats, setCats] = useState<LeadCategory[]>([]);
  const [assignments, setAssignments] = useState<Record<string, string[]>>({});
  const [selectedCats, setSelectedCats] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  const [blocks, setBlocks] = useState<PlannedBlock[]>([
    { id: crypto.randomUUID(), date: format(new Date(), "yyyy-MM-dd"), size: 10 },
  ]);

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

  const eligibleLeads = useMemo(() => {
    const today = new Date().toISOString().split("T")[0];
    const filtered = leads.filter((l) => {
      if (l.status === "won" || l.status === "lost") return false;
      if (!l.phone) return false;
      if (selectedCats.size > 0) {
        const ids = assignments[l.id] || [];
        if (!ids.some((id) => selectedCats.has(id))) return false;
      }
      return true;
    });
    // Rank: overdue first, then by score
    return [...filtered].sort((a, b) => {
      const aOver = a.follow_up_date && a.follow_up_date < today ? 1 : 0;
      const bOver = b.follow_up_date && b.follow_up_date < today ? 1 : 0;
      if (aOver !== bOver) return bOver - aOver;
      return b.score - a.score;
    });
  }, [leads, assignments, selectedCats]);

  const totalNeeded = blocks.reduce((s, b) => s + b.size, 0);
  const enoughLeads = eligibleLeads.length >= totalNeeded;

  // Distribute leads across blocks (no overlap), in ranked order, sorted by date asc
  const distribution = useMemo(() => {
    const sorted = [...blocks].sort((a, b) => a.date.localeCompare(b.date));
    const result: Record<string, PipelineLead[]> = {};
    let cursor = 0;
    for (const b of sorted) {
      result[b.id] = eligibleLeads.slice(cursor, cursor + b.size);
      cursor += b.size;
    }
    return { sorted, result };
  }, [blocks, eligibleLeads]);

  const addBlock = () => {
    const last = [...blocks].sort((a, b) => a.date.localeCompare(b.date)).pop();
    const nextDate = last
      ? format(addDays(new Date(last.date), 1), "yyyy-MM-dd")
      : format(new Date(), "yyyy-MM-dd");
    setBlocks([...blocks, { id: crypto.randomUUID(), date: nextDate, size: 10 }]);
  };

  const removeBlock = (id: string) => setBlocks(blocks.filter((b) => b.id !== id));

  const updateBlock = (id: string, patch: Partial<PlannedBlock>) =>
    setBlocks(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));

  const handleCreate = async () => {
    if (blocks.length === 0) {
      toast.error("Voeg minstens 1 belblok toe");
      return;
    }
    if (!enoughLeads) {
      toast.error(`Niet genoeg leads beschikbaar (${eligibleLeads.length} / ${totalNeeded} nodig)`);
      return;
    }
    setCreating(true);
    try {
      let created = 0;
      for (const b of distribution.sorted) {
        const ids = distribution.result[b.id]?.map((l) => l.id) || [];
        if (ids.length === 0) continue;
        await createSession({ lead_ids: ids, scheduled_date: b.date });
        created++;
      }
      toast.success(`${created} belblok${created === 1 ? "" : "ken"} aangemaakt`);
      onCreated();
      onClose();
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
          <SheetTitle className="flex items-center gap-2"><CalendarDays className="h-5 w-5" />Bulk planning</SheetTitle>
          <SheetDescription>Plan meerdere belblokken vooruit op verschillende datums. Leads worden automatisch verdeeld op basis van score en follow-up urgentie (geen overlap).</SheetDescription>
        </SheetHeader>

        <div className="space-y-4 mt-4">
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

          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">
              {loading ? "Laden..." : `${eligibleLeads.length} leads beschikbaar`}
            </span>
            <span className={enoughLeads ? "text-muted-foreground" : "text-destructive font-medium"}>
              {totalNeeded} nodig
            </span>
          </div>

          <div className="space-y-2">
            {distribution.sorted.map((b) => {
              const assigned = distribution.result[b.id] || [];
              const short = assigned.length < b.size;
              return (
                <Card key={b.id}>
                  <CardContent className="p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <Input
                        type="date"
                        value={b.date}
                        min={format(new Date(), "yyyy-MM-dd")}
                        onChange={(e) => updateBlock(b.id, { date: e.target.value })}
                        className="h-9 max-w-[170px]"
                      />
                      <Select value={String(b.size)} onValueChange={(v) => updateBlock(b.id, { size: Number(v) })}>
                        <SelectTrigger className="h-9 w-[110px]"><SelectValue /></SelectTrigger>
                        <SelectContent>{SIZE_OPTIONS.map((n) => <SelectItem key={n} value={String(n)}>{n} leads</SelectItem>)}</SelectContent>
                      </Select>
                      <div className="flex-1" />
                      <Button variant="ghost" size="icon" onClick={() => removeBlock(b.id)} disabled={blocks.length === 1}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="secondary" className="text-[10px]">
                        {format(new Date(b.date), "EEE d MMM", { locale: nl })}
                      </Badge>
                      <Badge variant={short ? "destructive" : "outline"} className="text-[10px]">
                        {assigned.length} / {b.size} toegewezen
                      </Badge>
                      {assigned.slice(0, 3).map((l) => {
                        const s = getScoreLabel(l.score);
                        return (
                          <Badge key={l.id} className={`text-[10px] ${s.color}`}>
                            {l.company.length > 18 ? l.company.slice(0, 18) + "…" : l.company}
                          </Badge>
                        );
                      })}
                      {assigned.length > 3 && (
                        <span className="text-[10px] text-muted-foreground">+{assigned.length - 3} meer</span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Button variant="outline" size="sm" onClick={addBlock} className="w-full">
            <Plus className="h-4 w-4" />Belblok toevoegen
          </Button>

          <div className="flex items-center justify-between pt-3 border-t">
            <span className="text-sm text-muted-foreground">
              {blocks.length} belblok{blocks.length === 1 ? "" : "ken"} · {totalNeeded} leads
            </span>
            <Button onClick={handleCreate} disabled={creating || loading || !enoughLeads}>
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <PhoneCall className="h-4 w-4" />}
              Plan alles in
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
