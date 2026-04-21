import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { fetchUserSessions, fetchSession, deleteSession, type CallBlockSession } from "@/lib/crm-call-blocks";
import NewBlockSheet from "./NewBlockSheet";
import BulkPlanningSheet from "./BulkPlanningSheet";
import CallBlockPrep from "./CallBlockPrep";
import CallBlockSessionView from "./CallBlockSession";
import CallBlockSummary from "./CallBlockSummary";
import { Plus, PhoneCall, Loader2, Trash2, ArrowLeft, CalendarDays } from "lucide-react";
import { format } from "date-fns";
import { nl } from "date-fns/locale";
import { toast } from "sonner";

export default function CallBlock() {
  const [sessions, setSessions] = useState<CallBlockSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [showBulk, setShowBulk] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [active, setActive] = useState<CallBlockSession | null>(null);

  const loadSessions = async () => {
    setLoading(true);
    try {
      const data = await fetchUserSessions();
      setSessions(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadSessions(); }, []);

  const openSession = async (id: string) => {
    const s = await fetchSession(id);
    if (!s) {
      toast.error("Sessie niet gevonden");
      return;
    }
    setActive(s);
    setActiveId(id);
  };

  const refresh = async () => {
    if (activeId) {
      const s = await fetchSession(activeId);
      setActive(s);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Sessie verwijderen?")) return;
    try {
      await deleteSession(id);
      await loadSessions();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  // Active session view
  if (active && activeId) {
    return (
      <div className="space-y-3">
        <Button variant="ghost" size="sm" onClick={() => { setActive(null); setActiveId(null); loadSessions(); }}>
          <ArrowLeft className="h-4 w-4" />Terug naar overzicht
        </Button>
        {active.status === "prep" && <CallBlockPrep session={active} onStart={refresh} />}
        {active.status === "active" && <CallBlockSessionView session={active} onComplete={refresh} />}
        {active.status === "completed" && <CallBlockSummary session={active} onClose={() => { setActive(null); setActiveId(null); loadSessions(); }} />}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2"><PhoneCall className="h-5 w-5" />Belblokken</h2>
          <p className="text-xs text-muted-foreground">Gestructureerde belrondes voor sales</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setShowBulk(true)}><CalendarDays className="h-4 w-4" />Bulk planning</Button>
          <Button onClick={() => setShowNew(true)}><Plus className="h-4 w-4" />Nieuw belblok</Button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
      ) : sessions.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <PhoneCall className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground">Nog geen belblokken aangemaakt.</p>
            <Button className="mt-3" onClick={() => setShowNew(true)}><Plus className="h-4 w-4" />Maak je eerste belblok</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {sessions.map((s) => {
            const completed = Object.keys(s.call_results || {}).length;
            return (
              <Card key={s.id} className="hover:shadow-sm transition-shadow">
                <CardContent className="p-3 flex items-center justify-between gap-3">
                  <button onClick={() => openSession(s.id)} className="flex-1 text-left min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">
                        Belblok {format(new Date(s.scheduled_date), "d MMM yyyy", { locale: nl })}
                      </span>
                      <Badge variant={s.status === "completed" ? "outline" : s.status === "active" ? "default" : "secondary"}>
                        {s.status === "prep" ? "Voorbereiding" : s.status === "active" ? "Actief" : "Voltooid"}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {s.lead_ids.length} leads · {completed} afgehandeld
                    </p>
                  </button>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(s.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <NewBlockSheet
        open={showNew}
        onClose={() => setShowNew(false)}
        onCreated={(id) => { setShowNew(false); loadSessions(); openSession(id); }}
      />
      <BulkPlanningSheet
        open={showBulk}
        onClose={() => setShowBulk(false)}
        onCreated={() => { loadSessions(); }}
      />
    </div>
  );
}
