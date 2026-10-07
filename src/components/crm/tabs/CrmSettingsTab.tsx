import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { UserPlus, Users, Copy, MessageCircle, Loader2, Tag, Plus, Trash2 } from "lucide-react";
import { fetchCategories, createCategory, deleteCategory, type LeadCategory } from "@/lib/crm-notes";

interface SalesMember {
  id: string;
  name: string;
  email: string;
  created_at: string;
}

export default function CrmSettingsTab() {
  const [team, setTeam] = useState<SalesMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [creating, setCreating] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [showWhatsApp, setShowWhatsApp] = useState(false);
  const [cats, setCats] = useState<LeadCategory[]>([]);
  const [newCatName, setNewCatName] = useState("");
  const [newCatColor, setNewCatColor] = useState("#6366f1");

  useEffect(() => {
    loadTeam();
    loadCats();
  }, []);

  const loadTeam = async () => {
    const { data } = await (supabase.from("sales_team") as any).select("*").order("created_at");
    setTeam(data || []);
    setLoading(false);
  };

  const loadCats = async () => {
    try { setCats(await fetchCategories()); } catch {}
  };

  const handleAddCat = async () => {
    if (!newCatName.trim()) return;
    try {
      await createCategory(newCatName.trim(), newCatColor);
      setNewCatName("");
      await loadCats();
      toast.success("Categorie toegevoegd");
    } catch (e: any) { toast.error(e.message); }
  };

  const handleDeleteCat = async (id: string) => {
    if (!confirm("Categorie verwijderen?")) return;
    try { await deleteCategory(id); await loadCats(); } catch (e: any) { toast.error(e.message); }
  };

  const handleCreate = async () => {
    if (!newName || !newEmail) {
      toast.error("Naam en e-mail zijn verplicht");
      return;
    }
    setCreating(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-sales-user", {
        body: { name: newName, email: newEmail },
      });
      if (error) throw error;
      if (data.error) throw new Error(data.error);
      setShowWhatsApp(true);
      toast.success("Verkoper aangemaakt");
      loadTeam();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setCreating(false);
    }
  };

  // Geen wachtwoord meer: de verkoper krijgt een uitnodiging op het eigen adres.
  const whatsAppMsg = `Hallo ${newName}! Je hebt toegang tot het Sales CRM.\n\nJe ontvangt een uitnodiging op ${newEmail} om zelf een wachtwoord in te stellen.\nDaarna log je in via: ${window.location.origin}/crm/login`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(whatsAppMsg);
    toast.success("Gekopieerd");
  };

  const openWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(whatsAppMsg)}`, "_blank");
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4" />
            Sales Team
          </CardTitle>
          <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) { setShowWhatsApp(false); setNewName(""); setNewEmail(""); } }}>
            <DialogTrigger asChild>
              <Button size="sm"><UserPlus className="h-4 w-4 mr-1" />Toevoegen</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Nieuwe verkoper</DialogTitle>
              </DialogHeader>
              {!showWhatsApp ? (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Naam</Label>
                    <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Naam" />
                  </div>
                  <div className="space-y-2">
                    <Label>E-mail</Label>
                    <Input value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="email@voorbeeld.be" type="email" />
                  </div>
                  <Button onClick={handleCreate} disabled={creating} className="w-full">
                    {creating ? <><Loader2 className="h-4 w-4 animate-spin mr-1" />Aanmaken...</> : "Account aanmaken"}
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">Account aangemaakt. Er is een uitnodiging verstuurd naar het e-mailadres; de verkoper kiest daar zelf een wachtwoord. Optioneel bericht:</p>
                  <div className="bg-muted p-3 rounded-md text-sm font-mono whitespace-pre-wrap">{whatsAppMsg}</div>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={copyToClipboard} className="flex-1">
                      <Copy className="h-4 w-4 mr-1" />Kopiëren
                    </Button>
                    <Button onClick={openWhatsApp} className="flex-1">
                      <MessageCircle className="h-4 w-4 mr-1" />WhatsApp
                    </Button>
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" />
          ) : team.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nog geen teamleden</p>
          ) : (
            <div className="space-y-2">
              {team.map((m) => (
                <div key={m.id} className="flex items-center justify-between border rounded-md px-3 py-2 text-sm">
                  <span className="font-medium">{m.name}</span>
                  <span className="text-muted-foreground">{m.email}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Tag className="h-4 w-4" />
            Lead-categorieën
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Input placeholder="Naam (bv. Antwerpen)" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} className="flex-1" />
            <input type="color" value={newCatColor} onChange={(e) => setNewCatColor(e.target.value)} className="h-10 w-12 rounded border cursor-pointer" />
            <Button onClick={handleAddCat} disabled={!newCatName.trim()}><Plus className="h-4 w-4" />Toevoegen</Button>
          </div>
          {cats.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nog geen categorieën</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {cats.map((c) => (
                <div key={c.id} className="flex items-center gap-1.5 border rounded-full pl-2 pr-1 py-0.5 text-sm" style={{ borderColor: c.color }}>
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: c.color }} />
                  {c.name}
                  <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => handleDeleteCat(c.id)}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
