import { useState, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { PIPELINE_STATUSES } from "@/lib/crm-utils";
import { toast } from "sonner";
import { Upload, Loader2 } from "lucide-react";

interface Props {
  onClose: () => void;
  onImported: () => void;
}

const FIELD_MAP: Record<string, string[]> = {
  company: ["bedrijf", "company", "naam", "name", "bedrijfsnaam"],
  contact_name: ["contact", "contactnaam", "contact_name", "contactpersoon"],
  email: ["email", "e-mail", "mail"],
  phone: ["telefoon", "phone", "tel", "gsm"],
  city: ["stad", "city", "plaats", "gemeente"],
  postcode: ["postcode", "zip", "postal"],
  street: ["straat", "street", "adres"],
  house_number: ["huisnummer", "nr", "number", "house_number"],
  website: ["website", "web", "url", "site"],
  source: ["bron", "source"],
};

export default function CsvImportDialog({ onClose, onImported }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [targetStatus, setTargetStatus] = useState("cold_lead");
  const [importing, setImporting] = useState(false);

  const parseCsv = (text: string): { headers: string[]; rows: string[][] } => {
    const sep = text.includes(";") ? ";" : ",";
    const lines = text.split("\n").filter((l) => l.trim());
    const h = lines[0].split(sep).map((s) => s.trim().replace(/^"|"$/g, ""));
    const r = lines.slice(1).map((l) => l.split(sep).map((s) => s.trim().replace(/^"|"$/g, "")));
    return { headers: h, rows: r };
  };

  const autoMap = (csvHeaders: string[]) => {
    const m: Record<string, string> = {};
    for (const [field, patterns] of Object.entries(FIELD_MAP)) {
      const match = csvHeaders.find((h) => patterns.some((p) => h.toLowerCase().includes(p)));
      if (match) m[field] = match;
    }
    return m;
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Max 5MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const { headers: h, rows: r } = parseCsv(text);
      setHeaders(h);
      setRows(r);
      setMapping(autoMap(h));
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!mapping.company) {
      toast.error("Map minstens het 'bedrijf' veld");
      return;
    }
    setImporting(true);
    try {
      const batchSize = 50;
      let imported = 0;
      for (let i = 0; i < rows.length; i += batchSize) {
        const batch = rows.slice(i, i + batchSize).map((row) => {
          const lead: any = { status: targetStatus };
          for (const [field, csvHeader] of Object.entries(mapping)) {
            const idx = headers.indexOf(csvHeader);
            if (idx >= 0 && row[idx]) lead[field] = row[idx];
          }
          return lead;
        }).filter((l) => l.company);

        if (batch.length > 0) {
          const { error } = await (supabase.from("pipeline_leads") as any).insert(batch);
          if (error) throw error;
          imported += batch.length;
        }
      }
      toast.success(`${imported} leads geïmporteerd`);
      onImported();
      onClose();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setImporting(false);
    }
  };

  const fields = Object.keys(FIELD_MAP);

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>CSV Import</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {headers.length === 0 ? (
            <div className="text-center py-8">
              <input ref={fileRef} type="file" accept=".csv" onChange={handleFile} className="hidden" />
              <Button variant="outline" onClick={() => fileRef.current?.click()}>
                <Upload className="h-4 w-4 mr-1" />CSV uploaden (max 5MB)
              </Button>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label>Kolomtoewijzing</Label>
                {fields.map((field) => (
                  <div key={field} className="flex items-center gap-2 text-sm">
                    <span className="w-28 capitalize">{field.replace("_", " ")}</span>
                    <Select value={mapping[field] || ""} onValueChange={(v) => setMapping((p) => ({ ...p, [field]: v }))}>
                      <SelectTrigger className="flex-1 h-8 text-xs"><SelectValue placeholder="—" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">—</SelectItem>
                        {headers.map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
              <div className="space-y-1">
                <Label>Doelstatus</Label>
                <Select value={targetStatus} onValueChange={setTargetStatus}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{PIPELINE_STATUSES.map((s) => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              {/* Preview */}
              <div className="text-xs text-muted-foreground">
                Preview: {rows.length} rijen gevonden
                {rows.slice(0, 3).map((r, i) => (
                  <div key={i} className="border rounded px-2 py-1 mt-1 truncate">
                    {mapping.company ? r[headers.indexOf(mapping.company)] : r[0]}
                    {mapping.email && ` — ${r[headers.indexOf(mapping.email)]}`}
                  </div>
                ))}
              </div>
              <Button onClick={handleImport} disabled={importing} className="w-full">
                {importing ? <><Loader2 className="h-4 w-4 animate-spin mr-1" />Importeren...</> : `${rows.length} leads importeren`}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
