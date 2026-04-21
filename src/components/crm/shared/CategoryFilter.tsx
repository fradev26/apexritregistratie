import { Badge } from "@/components/ui/badge";
import type { LeadCategory } from "@/lib/crm-notes";
import { X } from "lucide-react";

interface Props {
  categories: LeadCategory[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  onClear?: () => void;
}

export default function CategoryFilter({ categories, selected, onToggle, onClear }: Props) {
  if (categories.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-muted-foreground">Categorieën:</span>
      {categories.map((c) => {
        const active = selected.has(c.id);
        return (
          <button
            key={c.id}
            onClick={() => onToggle(c.id)}
            className={`px-2 py-0.5 rounded-full text-[11px] border transition-colors ${
              active ? "border-primary" : "border-border hover:border-foreground/30"
            }`}
            style={active ? { backgroundColor: c.color + "33", borderColor: c.color } : undefined}
          >
            <span className="inline-block w-2 h-2 rounded-full mr-1 align-middle" style={{ backgroundColor: c.color }} />
            {c.name}
          </button>
        );
      })}
      {selected.size > 0 && onClear && (
        <button onClick={onClear} className="text-[11px] text-muted-foreground hover:text-foreground inline-flex items-center gap-0.5">
          <X className="h-3 w-3" /> wis
        </button>
      )}
    </div>
  );
}
