import { useEffect, useState, useCallback } from "react";
import { DragDropContext, Droppable, Draggable, DropResult } from "@hello-pangea/dnd";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows, PIPELINE_STATUSES, FOLLOW_UP_DAYS, logActivity, getScoreLabel, getUrgencyColor, getSourceColor, LEAD_SOURCES } from "@/lib/crm-utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Phone, Mail, Globe, Calendar, StickyNote, ChevronDown, ChevronUp, Loader2, Upload, Search, Filter } from "lucide-react";
import { format, addDays } from "date-fns";
import { nl } from "date-fns/locale";
import LeadFormDialog from "../dialogs/LeadFormDialog";
import QuickNoteDialog from "../dialogs/QuickNoteDialog";
import DemoScheduleDialog from "../dialogs/DemoScheduleDialog";
import CsvImportDialog from "../dialogs/CsvImportDialog";

export interface PipelineLead {
  id: string;
  company: string;
  contact_name: string | null;
  street: string | null;
  house_number: string | null;
  postcode: string | null;
  city: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  source: string;
  status: string;
  score: number;
  pipeline_value: number;
  follow_up_date: string | null;
  demo_date: string | null;
  demo_location: string | null;
  last_contact_date: string | null;
  notes: string | null;
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
}

export default function CrmPipelineTab() {
  const [leads, setLeads] = useState<PipelineLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [showLost, setShowLost] = useState(false);
  const [editLead, setEditLead] = useState<PipelineLead | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [noteLead, setNoteLead] = useState<PipelineLead | null>(null);
  const [demoLead, setDemoLead] = useState<PipelineLead | null>(null);
  const [showImport, setShowImport] = useState(false);

  // Filters
  const [filterSource, setFilterSource] = useState<string>("");
  const [filterScore, setFilterScore] = useState<string>("");
  const [filterCity, setFilterCity] = useState<string>("");
  const [filterFollowUp, setFilterFollowUp] = useState<string>("");
  const [filterWebsite, setFilterWebsite] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");

  const loadLeads = useCallback(async () => {
    try {
      const data = await fetchAllRows<PipelineLead>("pipeline_leads", "*", undefined, { column: "created_at", ascending: false });
      setLeads(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadLeads(); }, [loadLeads]);

  const filteredLeads = leads.filter((l) => {
    if (searchQuery && !l.company.toLowerCase().includes(searchQuery.toLowerCase()) && !l.contact_name?.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (filterSource && l.source !== filterSource) return false;
    if (filterScore === "hot" && l.score < 70) return false;
    if (filterScore === "warm" && (l.score < 40 || l.score >= 70)) return false;
    if (filterScore === "cold" && l.score >= 40) return false;
    if (filterCity && l.city !== filterCity) return false;
    if (filterWebsite === "no" && l.website) return false;
    if (filterWebsite === "yes" && !l.website) return false;
    const today = new Date().toISOString().split("T")[0];
    if (filterFollowUp === "overdue" && (!l.follow_up_date || l.follow_up_date >= today)) return false;
    if (filterFollowUp === "today" && l.follow_up_date !== today) return false;
    if (filterFollowUp === "planned" && (!l.follow_up_date || l.follow_up_date <= today)) return false;
    if (filterFollowUp === "none" && l.follow_up_date) return false;
    return true;
  });

  const sortLeads = (arr: PipelineLead[]) => {
    return [...arr].sort((a, b) => {
      if (filterWebsite === "no") {
        if (!a.website && b.website) return -1;
        if (a.website && !b.website) return 1;
      }
      if (b.score !== a.score) return b.score - a.score;
      if (a.follow_up_date && b.follow_up_date) return a.follow_up_date.localeCompare(b.follow_up_date);
      if (a.follow_up_date) return -1;
      if (b.follow_up_date) return 1;
      return b.created_at.localeCompare(a.created_at);
    });
  };

  const handleDragEnd = async (result: DropResult) => {
    if (!result.destination) return;
    const leadId = result.draggableId;
    const newStatus = result.destination.droppableId;
    const lead = leads.find((l) => l.id === leadId);
    if (!lead || lead.status === newStatus) return;

    // If dragging to demo_scheduled, open dialog
    if (newStatus === "demo_scheduled") {
      setDemoLead({ ...lead, status: newStatus });
      return;
    }

    await updateLeadStatus(lead, newStatus);
  };

  const updateLeadStatus = async (lead: PipelineLead, newStatus: string, extraFields?: Record<string, any>) => {
    const followUpDays = FOLLOW_UP_DAYS[newStatus];
    const updates: any = { status: newStatus, ...extraFields };
    if (followUpDays) {
      updates.follow_up_date = format(addDays(new Date(), followUpDays), "yyyy-MM-dd");
    }

    const { error } = await (supabase.from("pipeline_leads") as any).update(updates).eq("id", lead.id);
    if (error) {
      toast.error("Fout bij verplaatsen");
      return;
    }

    await logActivity(lead.id, "status_change", `Status gewijzigd van ${lead.status} naar ${newStatus}`);
    toast.success(`${lead.company} verplaatst naar ${PIPELINE_STATUSES.find((s) => s.key === newStatus)?.label}`);
    loadLeads();
  };

  const cities = [...new Set(leads.map((l) => l.city).filter(Boolean))] as string[];

  const mainStatuses = PIPELINE_STATUSES.filter((s) => s.key !== "lost");
  const lostStatus = PIPELINE_STATUSES.find((s) => s.key === "lost")!;

  if (loading) {
    return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => setShowCreate(true)}><Plus className="h-4 w-4 mr-1" />Nieuwe lead</Button>
        <Button size="sm" variant="outline" onClick={() => setShowImport(true)}><Upload className="h-4 w-4 mr-1" />CSV Import</Button>
        <div className="flex-1" />
        <div className="relative">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Zoeken..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-8 w-48 h-9" />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <Filter className="h-4 w-4 text-muted-foreground" />
        <Select value={filterSource} onValueChange={setFilterSource}>
          <SelectTrigger className="w-32 h-8 text-xs"><SelectValue placeholder="Bron" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alle bronnen</SelectItem>
            {LEAD_SOURCES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterScore} onValueChange={setFilterScore}>
          <SelectTrigger className="w-28 h-8 text-xs"><SelectValue placeholder="Score" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alle scores</SelectItem>
            <SelectItem value="hot">Hot (70+)</SelectItem>
            <SelectItem value="warm">Warm (40-69)</SelectItem>
            <SelectItem value="cold">Cold (&lt;40)</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterCity} onValueChange={setFilterCity}>
          <SelectTrigger className="w-32 h-8 text-xs"><SelectValue placeholder="Stad" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alle steden</SelectItem>
            {cities.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterFollowUp} onValueChange={setFilterFollowUp}>
          <SelectTrigger className="w-32 h-8 text-xs"><SelectValue placeholder="Follow-up" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alle</SelectItem>
            <SelectItem value="overdue">Overdue</SelectItem>
            <SelectItem value="today">Vandaag</SelectItem>
            <SelectItem value="planned">Gepland</SelectItem>
            <SelectItem value="none">Geen</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterWebsite} onValueChange={setFilterWebsite}>
          <SelectTrigger className="w-32 h-8 text-xs"><SelectValue placeholder="Website" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alle</SelectItem>
            <SelectItem value="no">Geen website</SelectItem>
            <SelectItem value="yes">Heeft website</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Kanban */}
      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="flex gap-3 overflow-x-auto pb-4">
          {mainStatuses.map((col) => {
            const colLeads = sortLeads(filteredLeads.filter((l) => l.status === col.key));
            const avgScore = colLeads.length > 0 ? Math.round(colLeads.reduce((s, l) => s + l.score, 0) / colLeads.length) : 0;
            const totalValue = colLeads.reduce((s, l) => s + Number(l.pipeline_value), 0);

            return (
              <Droppable key={col.key} droppableId={col.key}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`min-w-[240px] w-[240px] flex-shrink-0 rounded-lg p-2 ${snapshot.isDraggingOver ? "bg-primary/5" : "bg-muted/30"}`}
                  >
                    <div className="mb-2 px-1">
                      <div className="flex items-center justify-between">
                        <h3 className="font-medium text-sm">{col.label}</h3>
                        <Badge variant="secondary" className="text-xs">{colLeads.length}</Badge>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                        <span>Gem. {avgScore}</span>
                        <span>€{totalValue.toLocaleString("nl-NL")}</span>
                      </div>
                    </div>
                    <div className="space-y-2 min-h-[100px]">
                      {colLeads.map((lead, index) => (
                        <Draggable key={lead.id} draggableId={lead.id} index={index}>
                          {(provided) => (
                            <div ref={provided.innerRef} {...provided.draggableProps} {...provided.dragHandleProps}>
                              <PipelineCard lead={lead} onEdit={() => setEditLead(lead)} onNote={() => setNoteLead(lead)} />
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  </div>
                )}
              </Droppable>
            );
          })}

          {/* Lost column - collapsible */}
          <div className="min-w-[240px] w-[240px] flex-shrink-0">
            <Button variant="ghost" size="sm" onClick={() => setShowLost(!showLost)} className="w-full justify-between mb-2">
              <span className="flex items-center gap-1">
                {lostStatus.label}
                <Badge variant="secondary" className="text-xs">{filteredLeads.filter((l) => l.status === "lost").length}</Badge>
              </span>
              {showLost ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </Button>
            {showLost && (
              <Droppable droppableId="lost">
                {(provided, snapshot) => (
                  <div ref={provided.innerRef} {...provided.droppableProps} className={`rounded-lg p-2 ${snapshot.isDraggingOver ? "bg-destructive/5" : "bg-muted/20"}`}>
                    <div className="space-y-2 min-h-[60px]">
                      {sortLeads(filteredLeads.filter((l) => l.status === "lost")).map((lead, index) => (
                        <Draggable key={lead.id} draggableId={lead.id} index={index}>
                          {(provided) => (
                            <div ref={provided.innerRef} {...provided.draggableProps} {...provided.dragHandleProps}>
                              <PipelineCard lead={lead} onEdit={() => setEditLead(lead)} onNote={() => setNoteLead(lead)} />
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  </div>
                )}
              </Droppable>
            )}
          </div>
        </div>
      </DragDropContext>

      {/* Dialogs */}
      {showCreate && <LeadFormDialog onClose={() => setShowCreate(false)} onSaved={loadLeads} />}
      {editLead && <LeadFormDialog lead={editLead} onClose={() => setEditLead(null)} onSaved={loadLeads} />}
      {noteLead && <QuickNoteDialog lead={noteLead} onClose={() => setNoteLead(null)} onSaved={loadLeads} />}
      {demoLead && (
        <DemoScheduleDialog
          lead={demoLead}
          onClose={() => setDemoLead(null)}
          onScheduled={async (demoDate, demoLocation) => {
            await updateLeadStatus(demoLead, "demo_scheduled", { demo_date: demoDate, demo_location: demoLocation });
            setDemoLead(null);
          }}
        />
      )}
      {showImport && <CsvImportDialog onClose={() => setShowImport(false)} onImported={loadLeads} />}
    </div>
  );
}

function PipelineCard({ lead, onEdit, onNote }: { lead: PipelineLead; onEdit: () => void; onNote: () => void }) {
  const scoreInfo = getScoreLabel(lead.score);
  const today = new Date().toISOString().split("T")[0];
  const isOverdue = lead.follow_up_date && lead.follow_up_date < today;
  const isToday = lead.follow_up_date === today;

  return (
    <Card className="cursor-pointer hover:shadow-md transition-shadow group" onClick={onEdit}>
      <CardContent className="p-3 space-y-1.5">
        <div className="flex items-center gap-1.5">
          {isOverdue && <span className="w-2 h-2 rounded-full bg-destructive flex-shrink-0" />}
          {isToday && <span className="w-2 h-2 rounded-full bg-orange-500 flex-shrink-0" />}
          {!isOverdue && !isToday && lead.follow_up_date && <span className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" />}
          <span className="font-medium text-sm truncate">{lead.company}</span>
        </div>
        {lead.contact_name && <p className="text-xs text-muted-foreground truncate">{lead.contact_name}</p>}
        {(lead.street || lead.city) && (
          <p className="text-xs text-muted-foreground truncate">
            {[lead.street, lead.house_number].filter(Boolean).join(" ")}
            {lead.street && lead.city && ", "}
            {[lead.postcode, lead.city].filter(Boolean).join(" ")}
          </p>
        )}
        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge className={`text-[10px] px-1.5 py-0 ${scoreInfo.color}`}>{scoreInfo.label} {lead.score}</Badge>
          {lead.pipeline_value > 0 && <span className="text-[10px] text-muted-foreground">€{Number(lead.pipeline_value).toLocaleString("nl-NL")}</span>}
        </div>
        {lead.follow_up_date && (
          <p className={`text-[10px] ${getUrgencyColor(lead.follow_up_date)}`}>
            Follow-up: {format(new Date(lead.follow_up_date), "d MMM", { locale: nl })}
          </p>
        )}
        <div className="flex items-center gap-1 flex-wrap">
          <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${getSourceColor(lead.source)}`}>{lead.source}</Badge>
          {!lead.website && <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Geen Website</Badge>}
        </div>
        {/* Quick actions on hover */}
        <div className="hidden group-hover:flex items-center gap-1 pt-1 border-t">
          {lead.phone && (
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); window.open(`tel:${lead.phone}`); }}>
              <Phone className="h-3 w-3" />
            </Button>
          )}
          {lead.email && (
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); window.open(`mailto:${lead.email}`); }}>
              <Mail className="h-3 w-3" />
            </Button>
          )}
          {lead.website && (
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); window.open(lead.website!.startsWith("http") ? lead.website! : `https://${lead.website}`, "_blank"); }}>
              <Globe className="h-3 w-3" />
            </Button>
          )}
          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); onNote(); }}>
            <StickyNote className="h-3 w-3" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
