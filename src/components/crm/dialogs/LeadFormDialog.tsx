import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { PIPELINE_STATUSES, LEAD_SOURCES, logActivity } from "@/lib/crm-utils";
import { toast } from "sonner";
import { Trash2, Loader2, Clock, Phone, Mail, Calendar, FileText, StickyNote } from "lucide-react";
import { format } from "date-fns";
import { nl } from "date-fns/locale";
import type { PipelineLead } from "../tabs/CrmPipelineTab";

interface Props {
  lead?: PipelineLead;
  onClose: () => void;
  onSaved: () => void;
}

interface Activity {
  id: string;
  activity_type: string;
  description: string | null;
  created_at: string;
}

export default function LeadFormDialog({ lead, onClose, onSaved }: Props) {
  const isEdit = !!lead;
  const [form, setForm] = useState({
    company: lead?.company || "",
    contact_name: lead?.contact_name || "",
    street: lead?.street || "",
    house_number: lead?.house_number || "",
    postcode: lead?.postcode || "",
    city: lead?.city || "",
    email: lead?.email || "",
    phone: lead?.phone || "",
    website: lead?.website || "",
    source: lead?.source || "Handmatig",
    status: lead?.status || "cold_lead",
    score: lead?.score || 0,
    pipeline_value: lead?.pipeline_value || 0,
    follow_up_date: lead?.follow_up_date || "",
    demo_date: lead?.demo_date?.split("T")[0] || "",
    assigned_to: lead?.assigned_to || "",
    notes: lead?.notes || "",
  });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [salesTeam, setSalesTeam] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    if (isEdit) {
      (supabase.from("lead_activities") as any)
        .select("*")
        .eq("lead_id", lead.id)
        .order("created_at", { ascending: false })
        .limit(50)
        .then(({ data }: any) => setActivities(data || []));
    }
    (supabase.from("sales_team") as any).select("id, name").then(({ data }: any) => setSalesTeam(data || []));
  }, [isEdit, lead?.id]);

  const handleSave = async () => {
    if (!form.company) { toast.error("Bedrijfsnaam is verplicht"); return; }
    setSaving(true);
    try {
      const payload: any = {
        company: form.company,
        contact_name: form.contact_name || null,
        street: form.street || null,
        house_number: form.house_number || null,
        postcode: form.postcode || null,
        city: form.city || null,
        email: form.email || null,
        phone: form.phone || null,
        website: form.website || null,
        source: form.source,
        status: form.status,
        score: Number(form.score),
        pipeline_value: Number(form.pipeline_value),
        follow_up_date: form.follow_up_date || null,
        demo_date: form.demo_date ? new Date(form.demo_date).toISOString() : null,
        assigned_to: form.assigned_to || null,
        notes: form.notes || null,
      };

      if (isEdit) {
        const { error } = await (supabase.from("pipeline_leads") as any).update(payload).eq("id", lead.id);
        if (error) throw error;
        if (form.status !== lead.status) {
          await logActivity(lead.id, "status_change", `Status: ${lead.status} → ${form.status}`);
        }
        toast.success("Lead bijgewerkt");
      } else {
        const { data, error } = await (supabase.from("pipeline_leads") as any).insert(payload).select("id").single();
        if (error) throw error;
        await logActivity(data.id, "note", "Lead aangemaakt");
        toast.success("Lead aangemaakt");
      }
      onSaved();
      onClose();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!lead) return;
    if (!confirm("Weet je zeker dat je deze lead wilt verwijderen?")) return;
    setDeleting(true);
    try {
      const { error } = await (supabase.from("pipeline_leads") as any).delete().eq("id", lead.id);
      if (error) throw error;
      toast.success("Lead verwijderd");
      onSaved();
      onClose();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setDeleting(false);
    }
  };

  const activityIcon = (type: string) => {
    const map: Record<string, typeof Clock> = { status_change: Clock, note: StickyNote, call: Phone, email: Mail, demo: Calendar, proposal: FileText };
    const Icon = map[type] || Clock;
    return <Icon className="h-3 w-3" />;
  };

  const set = (key: string, value: any) => setForm((p) => ({ ...p, [key]: value }));

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Lead bewerken" : "Nieuwe lead"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label>Bedrijf *</Label><Input value={form.company} onChange={(e) => set("company", e.target.value)} /></div>
            <div className="space-y-1"><Label>Contactnaam</Label><Input value={form.contact_name} onChange={(e) => set("contact_name", e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1"><Label>Straat</Label><Input value={form.street} onChange={(e) => set("street", e.target.value)} /></div>
            <div className="space-y-1"><Label>Nr</Label><Input value={form.house_number} onChange={(e) => set("house_number", e.target.value)} /></div>
            <div className="space-y-1"><Label>Postcode</Label><Input value={form.postcode} onChange={(e) => set("postcode", e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label>Stad</Label><Input value={form.city} onChange={(e) => set("city", e.target.value)} /></div>
            <div className="space-y-1"><Label>Website</Label><Input value={form.website} onChange={(e) => set("website", e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label>E-mail</Label><Input value={form.email} onChange={(e) => set("email", e.target.value)} type="email" /></div>
            <div className="space-y-1"><Label>Telefoon</Label><Input value={form.phone} onChange={(e) => set("phone", e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Bron</Label>
              <Select value={form.source} onValueChange={(v) => set("source", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{LEAD_SOURCES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {isEdit && (
              <div className="space-y-1">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => set("status", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{PIPELINE_STATUSES.map((s) => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            )}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1"><Label>Score</Label><Input type="number" min={0} max={100} value={form.score} onChange={(e) => set("score", e.target.value)} /></div>
            <div className="space-y-1"><Label>Waarde (€)</Label><Input type="number" min={0} value={form.pipeline_value} onChange={(e) => set("pipeline_value", e.target.value)} /></div>
            <div className="space-y-1"><Label>Follow-up</Label><Input type="date" value={form.follow_up_date} onChange={(e) => set("follow_up_date", e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label>Demo datum</Label><Input type="date" value={form.demo_date} onChange={(e) => set("demo_date", e.target.value)} /></div>
            <div className="space-y-1">
              <Label>Toegewezen aan</Label>
              <Select value={form.assigned_to} onValueChange={(v) => set("assigned_to", v)}>
                <SelectTrigger><SelectValue placeholder="Selecteer..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Niemand</SelectItem>
                  {salesTeam.map((m) => <SelectItem key={m.id} value={m.name}>{m.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1"><Label>Notities</Label><Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={3} /></div>

          <div className="flex gap-2 pt-2">
            <Button onClick={handleSave} disabled={saving} className="flex-1">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : isEdit ? "Opslaan" : "Aanmaken"}
            </Button>
            {isEdit && (
              <Button variant="destructive" onClick={handleDelete} disabled={deleting} size="icon">
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>

          {/* Activity Timeline */}
          {isEdit && activities.length > 0 && (
            <div className="border-t pt-3 mt-2">
              <h4 className="font-medium text-sm mb-2">Activiteiten</h4>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {activities.map((a) => (
                  <div key={a.id} className="flex items-start gap-2 text-xs">
                    <span className="mt-0.5 text-muted-foreground">{activityIcon(a.activity_type)}</span>
                    <div className="flex-1">
                      <span className="text-muted-foreground">{format(new Date(a.created_at), "d MMM HH:mm", { locale: nl })}</span>
                      {a.description && <span className="ml-1">{a.description}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
