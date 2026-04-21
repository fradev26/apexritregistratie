import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { fetchLeadNotes, createNote, updateNote, deleteNote, type LeadNote } from "@/lib/crm-notes";
import { toast } from "sonner";
import { Loader2, Pencil, Trash2, Save, X, Plus } from "lucide-react";
import { format } from "date-fns";
import { nl } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  leadId: string;
}

export default function LeadNoteEditor({ leadId }: Props) {
  const [notes, setNotes] = useState<LeadNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [newNote, setNewNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [userId, setUserId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchLeadNotes(leadId);
      setNotes(data);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    supabase.auth.getUser().then((r) => setUserId(r.data.user?.id || null));
    load();
  }, [leadId]);

  const handleAdd = async () => {
    if (!newNote.trim()) return;
    setSaving(true);
    try {
      await createNote(leadId, newNote.trim());
      setNewNote("");
      await load();
      toast.success("Notitie toegevoegd");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (id: string) => {
    try {
      await updateNote(id, editText);
      setEditingId(null);
      await load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Notitie verwijderen?")) return;
    try {
      await deleteNote(id);
      await load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Textarea
          placeholder="Nieuwe notitie..."
          value={newNote}
          onChange={(e) => setNewNote(e.target.value)}
          rows={3}
        />
        <Button size="sm" onClick={handleAdd} disabled={saving || !newNote.trim()}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Notitie opslaan
        </Button>
      </div>

      <div className="space-y-2">
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        ) : notes.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nog geen notities.</p>
        ) : (
          notes.map((n) => (
            <div key={n.id} className="border rounded-md p-2 bg-card">
              {editingId === n.id ? (
                <div className="space-y-2">
                  <Textarea value={editText} onChange={(e) => setEditText(e.target.value)} rows={3} />
                  <div className="flex gap-1">
                    <Button size="sm" onClick={() => handleSaveEdit(n.id)}><Save className="h-3 w-3 mr-1" />Opslaan</Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}><X className="h-3 w-3" /></Button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-sm whitespace-pre-wrap">{n.note}</p>
                  <div className="flex items-center justify-between mt-1.5">
                    <span className="text-[10px] text-muted-foreground">
                      {format(new Date(n.created_at), "d MMM yyyy HH:mm", { locale: nl })}
                    </span>
                    {n.created_by === userId && (
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => { setEditingId(n.id); setEditText(n.note); }}>
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => handleDelete(n.id)}>
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
