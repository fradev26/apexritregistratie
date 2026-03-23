import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows, formatCount, getScoreLabel, getUrgencyColor } from "@/lib/crm-utils";
import { Flame, ThermometerSun, CalendarCheck, Trophy, Percent, DollarSign, Clock, Sparkles, Users, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { nl } from "date-fns/locale";
import { toast } from "sonner";

interface Lead {
  id: string;
  company: string;
  score: number;
  status: string;
  pipeline_value: number;
  follow_up_date: string | null;
  created_at: string;
  source: string;
  contact_name: string | null;
  assigned_to: string | null;
}

interface Tip {
  priority: string;
  title: string;
  description: string;
  action_type: string;
}

export default function CrmDashboardTab() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [tips, setTips] = useState<Tip[]>([]);
  const [loadingTips, setLoadingTips] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLeads();
  }, []);

  const loadLeads = async () => {
    try {
      const data = await fetchAllRows<Lead>("pipeline_leads", "*");
      setLeads(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadTips = async () => {
    setLoadingTips(true);
    try {
      const { data, error } = await supabase.functions.invoke("sales-assistant");
      if (error) throw error;
      setTips(data?.tips || []);
    } catch (e: any) {
      toast.error(e.message || "Kon tips niet laden");
    } finally {
      setLoadingTips(false);
    }
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = today.toISOString().split("T")[0];

  const newToday = leads.filter((l) => l.created_at.startsWith(todayStr)).length;
  const warmLeads = leads.filter((l) => l.score >= 40 && l.score < 70 && l.status !== "won" && l.status !== "lost").length;
  const hotLeads = leads.filter((l) => l.score >= 70 && l.status !== "won" && l.status !== "lost").length;
  const demosScheduled = leads.filter((l) => l.status === "demo_scheduled").length;
  const wonLeads = leads.filter((l) => l.status === "won").length;
  const totalNonLost = leads.filter((l) => l.status !== "lost").length;
  const conversionPct = totalNonLost > 0 ? Math.round((wonLeads / totalNonLost) * 100) : 0;
  const pipelineValue = leads.filter((l) => l.status !== "won" && l.status !== "lost").reduce((s, l) => s + Number(l.pipeline_value), 0);
  const overdueFollowUps = leads.filter((l) => l.follow_up_date && l.follow_up_date <= todayStr && l.status !== "won" && l.status !== "lost");

  const kpis = [
    { label: "Nieuw vandaag", value: formatCount(newToday), icon: Sparkles, color: "text-primary" },
    { label: "Warm leads", value: formatCount(warmLeads), icon: ThermometerSun, color: "text-orange-500" },
    { label: "Hot leads", value: formatCount(hotLeads), icon: Flame, color: "text-red-500" },
    { label: "Demo's gepland", value: formatCount(demosScheduled), icon: CalendarCheck, color: "text-blue-500" },
    { label: "Klanten (won)", value: formatCount(wonLeads), icon: Trophy, color: "text-green-500" },
    { label: "Conversie %", value: `${conversionPct}%`, icon: Percent, color: "text-purple-500" },
    { label: "Pipeline waarde", value: `€${pipelineValue.toLocaleString("nl-NL")}`, icon: DollarSign, color: "text-emerald-500" },
    { label: "Follow-ups", value: formatCount(overdueFollowUps.length), icon: Clock, color: "text-destructive" },
  ];

  // Conversion by source
  const sourceStats = leads.reduce((acc, l) => {
    if (!acc[l.source]) acc[l.source] = { total: 0, won: 0 };
    acc[l.source].total++;
    if (l.status === "won") acc[l.source].won++;
    return acc;
  }, {} as Record<string, { total: number; won: number }>);

  if (loading) {
    return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {kpis.map((kpi) => (
          <Card key={kpi.label}>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-1">
                <kpi.icon className={`h-4 w-4 ${kpi.color}`} />
                <span className="text-xs text-muted-foreground">{kpi.label}</span>
              </div>
              <p className="text-2xl font-bold">{kpi.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {/* Follow-up Widget */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="h-4 w-4 text-destructive" />
              Urgente follow-ups
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 max-h-64 overflow-y-auto">
            {overdueFollowUps.length === 0 ? (
              <p className="text-sm text-muted-foreground">Geen urgente follow-ups 🎉</p>
            ) : (
              overdueFollowUps
                .sort((a, b) => (a.follow_up_date! > b.follow_up_date! ? 1 : -1))
                .slice(0, 10)
                .map((l) => (
                  <div key={l.id} className="flex items-center justify-between text-sm border rounded-md px-3 py-2">
                    <div>
                      <span className="font-medium">{l.company}</span>
                      {l.contact_name && <span className="text-muted-foreground ml-1">— {l.contact_name}</span>}
                    </div>
                    <span className={getUrgencyColor(l.follow_up_date)}>
                      {l.follow_up_date ? format(new Date(l.follow_up_date), "d MMM", { locale: nl }) : ""}
                    </span>
                  </div>
                ))
            )}
          </CardContent>
        </Card>

        {/* AI Sales Assistant */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              AI Sales Assistent
            </CardTitle>
          </CardHeader>
          <CardContent>
            {tips.length === 0 ? (
              <div className="text-center py-4">
                <Button onClick={loadTips} disabled={loadingTips} variant="outline" size="sm">
                  {loadingTips ? <><Loader2 className="h-4 w-4 animate-spin mr-1" />Analyseren...</> : "Tips genereren"}
                </Button>
              </div>
            ) : (
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {tips.map((tip, i) => (
                  <div key={i} className="border rounded-md p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant={tip.priority === "high" ? "destructive" : "secondary"} className="text-xs">
                        {tip.priority}
                      </Badge>
                      <span className="font-medium text-sm">{tip.title}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{tip.description}</p>
                  </div>
                ))}
                <Button onClick={loadTips} disabled={loadingTips} variant="ghost" size="sm" className="w-full">
                  Vernieuwen
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Conversion by Source */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Percent className="h-4 w-4 text-purple-500" />
              Conversie per bron
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {Object.entries(sourceStats).map(([source, stats]) => (
              <div key={source} className="flex items-center justify-between text-sm">
                <span>{source}</span>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">{stats.won}/{stats.total}</span>
                  <span className="font-medium">{stats.total > 0 ? Math.round((stats.won / stats.total) * 100) : 0}%</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Sales Leaderboard */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4 text-amber-500" />
              Sales Leaderboard
            </CardTitle>
          </CardHeader>
          <CardContent>
            <SalesLeaderboard leads={leads} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function SalesLeaderboard({ leads }: { leads: Lead[] }) {
  const scores: Record<string, number> = {};
  for (const l of leads) {
    if (!l.assigned_to) continue;
    if (!scores[l.assigned_to]) scores[l.assigned_to] = 0;
    if (l.status === "won") scores[l.assigned_to] += 40;
    if (l.status === "demo_scheduled") scores[l.assigned_to] += 20;
    if (l.follow_up_date) scores[l.assigned_to] += 5;
    scores[l.assigned_to] += 10; // per lead
  }

  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);

  const getLevel = (s: number) => {
    if (s >= 350) return "Elite Closer";
    if (s >= 200) return "Closer";
    if (s >= 100) return "Performer";
    return "Beginner";
  };

  if (sorted.length === 0) {
    return <p className="text-sm text-muted-foreground">Nog geen verkopers actief</p>;
  }

  return (
    <div className="space-y-2">
      {sorted.slice(0, 5).map(([name, score], i) => (
        <div key={name} className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <span className="font-bold text-muted-foreground w-4">{i + 1}</span>
            <span className="font-medium">{name}</span>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">{getLevel(score)}</Badge>
            <span className="font-bold">{score}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
