import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { fetchAllRows, PIPELINE_STATUSES } from "@/lib/crm-utils";
import { fetchAssignmentsForLeads, fetchCategories, type LeadCategory } from "@/lib/crm-notes";
import type { PipelineLead } from "../tabs/CrmPipelineTab";
import LeadNoteEditor from "./LeadNoteEditor";
import LeadDetailsEditor from "./LeadDetailsEditor";
import CategoryFilter from "../shared/CategoryFilter";
import CategoryManager from "../shared/CategoryManager";
import { Search, Loader2 } from "lucide-react";

export default function LeadNotesList() {
  const [leads, setLeads] = useState<PipelineLead[]>([]);
  const [categories, setCategories] = useState<LeadCategory[]>([]);
  const [assignments, setAssignments] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCats, setSelectedCats] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [allLeads, cats] = await Promise.all([
        fetchAllRows<PipelineLead>("pipeline_leads", "*", undefined, { column: "company", ascending: true }),
        fetchCategories(),
      ]);

      setLeads(allLeads);
      setCategories(cats);
      if (allLeads.length > 0 && !selectedId) setSelectedId(allLeads[0].id);

      const ids = allLeads.map((l) => l.id);
      const ass = await fetchAssignmentsForLeads(ids);
      setAssignments(ass);
    } catch (error) {
      console.error("Failed to load lead notes list", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const filtered = useMemo(() => {
    return leads.filter((l) => {
      if (search && !l.company.toLowerCase().includes(search.toLowerCase()) && !l.contact_name?.toLowerCase().includes(search.toLowerCase())) return false;
      if (selectedCats.size > 0) {
        const ids = assignments[l.id] || [];
        if (!ids.some((id) => selectedCats.has(id))) return false;
      }
      return true;
    });
  }, [leads, search, selectedCats, assignments]);

  const selected = leads.find((l) => l.id === selectedId) || null;

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-3">
      <CategoryFilter
        categories={categories}
        selected={selectedCats}
        onToggle={(id) => {
          const next = new Set(selectedCats);
          next.has(id) ? next.delete(id) : next.add(id);
          setSelectedCats(next);
        }}
        onClear={() => setSelectedCats(new Set())}
      />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 min-h-[60vh]">
        {/* Left column */}
        <div className="border rounded-md md:col-span-1 flex flex-col">
          <div className="p-2 border-b sticky top-0 bg-card">
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Zoek lead..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8 h-9" />
            </div>
            <p className="text-[11px] text-muted-foreground mt-1.5">{filtered.length} leads</p>
          </div>
          <div className="overflow-auto flex-1 max-h-[60vh]">
            {filtered.map((l) => {
              const status = PIPELINE_STATUSES.find((s) => s.key === l.status);
              return (
                <button
                  key={l.id}
                  onClick={() => setSelectedId(l.id)}
                  className={`w-full text-left px-3 py-2 border-b hover:bg-muted/50 transition-colors ${selectedId === l.id ? "bg-muted" : ""}`}
                >
                  <div className="font-medium text-sm truncate">{l.company}</div>
                  {l.contact_name && <div className="text-xs text-muted-foreground truncate">{l.contact_name}</div>}
                  <div className="flex items-center gap-1 mt-1">
                    {status && <Badge variant="outline" className="text-[10px] px-1.5 py-0">{status.label}</Badge>}
                    {(assignments[l.id] || []).slice(0, 3).map((cid) => {
                      const c = categories.find((x) => x.id === cid);
                      if (!c) return null;
                      return <span key={cid} className="w-2 h-2 rounded-full" style={{ backgroundColor: c.color }} />;
                    })}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right column */}
        <div className="border rounded-md md:col-span-2 p-4">
          {selected ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{selected.company}</h2>
                  {selected.contact_name && <p className="text-sm text-muted-foreground">{selected.contact_name}</p>}
                  <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                    {selected.phone && <a href={`tel:${selected.phone}`} className="hover:text-foreground">{selected.phone}</a>}
                    {selected.email && <a href={`mailto:${selected.email}`} className="hover:text-foreground">{selected.email}</a>}
                  </div>
                </div>
                <CategoryManager leadId={selected.id} onChange={load} />
              </div>
              <LeadNoteEditor leadId={selected.id} />
              <LeadDetailsEditor
                lead={selected}
                onUpdated={(updated) =>
                  setLeads((prev) => prev.map((l) => (l.id === updated.id ? { ...l, ...updated } : l)))
                }
              />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Selecteer een lead</p>
          )}
        </div>
      </div>
    </div>
  );
}
