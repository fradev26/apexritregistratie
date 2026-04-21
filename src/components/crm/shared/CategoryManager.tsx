import { useEffect, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Tag, Plus, X } from "lucide-react";
import { fetchCategories, assignCategory, removeCategory, fetchAssignmentsForLeads, type LeadCategory } from "@/lib/crm-notes";
import { toast } from "sonner";

interface Props {
  leadId: string;
  compact?: boolean;
  onChange?: () => void;
}

export default function CategoryManager({ leadId, compact, onChange }: Props) {
  const [cats, setCats] = useState<LeadCategory[]>([]);
  const [assigned, setAssigned] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [allCats, assignMap] = await Promise.all([fetchCategories(), fetchAssignmentsForLeads([leadId])]);
      setCats(allCats);
      setAssigned(new Set(assignMap[leadId] || []));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [leadId]);

  const toggle = async (id: string) => {
    try {
      if (assigned.has(id)) {
        await removeCategory(leadId, id);
        const next = new Set(assigned); next.delete(id); setAssigned(next);
      } else {
        await assignCategory(leadId, id);
        setAssigned(new Set([...assigned, id]));
      }
      onChange?.();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size={compact ? "sm" : "default"} className="gap-1">
          <Tag className="h-3.5 w-3.5" />
          {compact ? "" : "Categorieën"}
          {assigned.size > 0 && <span className="text-xs">({assigned.size})</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64">
        <p className="text-xs text-muted-foreground mb-2">Klik om toe te wijzen / verwijderen</p>
        {loading ? (
          <p className="text-xs">Laden...</p>
        ) : cats.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nog geen categorieën. Vraag een admin om er toe te voegen.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {cats.map((c) => {
              const on = assigned.has(c.id);
              return (
                <button
                  key={c.id}
                  onClick={() => toggle(c.id)}
                  className={`px-2 py-0.5 rounded-full text-xs border ${on ? "" : "opacity-60"}`}
                  style={{ borderColor: c.color, backgroundColor: on ? c.color + "33" : "transparent" }}
                >
                  <span className="inline-block w-2 h-2 rounded-full mr-1 align-middle" style={{ backgroundColor: c.color }} />
                  {c.name}
                  {on && <X className="h-3 w-3 inline ml-1" />}
                </button>
              );
            })}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
