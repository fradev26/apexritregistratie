import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { logActivity } from "@/lib/crm-utils";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import type { PipelineLead } from "../tabs/CrmPipelineTab";

interface Props {
  lead: PipelineLead;
  onClose: () => void;
  onSaved: () => void;
}

export default function QuickNoteDialog({ lead, onClose, onSaved }: Props) {
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!note.trim()) { toast.error("Notitie mag niet leeg zijn"); return; }
    setSaving(true);
    try {
      const timestamp = new Date().toLocaleString("nl-NL");
      const existingNotes = lead.notes || "";
      const newNotes = `[${timestamp}] ${note}\n${existingNotes}`;

      const { error } = await (supabase.from("pipeline_leads") as any)
        .update({ notes: newNotes })
        .eq("id", lead.id);
      if (error) throw error;

      await logActivity(lead.id, "note", note);
      toast.success("Notitie toegevoegd");
      onSaved();
      onClose();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Notitie — {lead.company}</DialogTitle>
        </DialogHeader>
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} placeholder="Schrijf een notitie..." autoFocus />
        <Button onClick={handleSave} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Opslaan"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
