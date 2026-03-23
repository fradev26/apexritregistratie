import { supabase } from "@/integrations/supabase/client";

export type ActivityType = "status_change" | "note" | "call" | "email" | "demo" | "proposal";

export const PIPELINE_STATUSES = [
  { key: "cold_lead", label: "Cold leads" },
  { key: "warm_lead", label: "Warm leads" },
  { key: "no_answer", label: "Niet opgenomen" },
  { key: "not_interested", label: "Niet geïnteresseerd" },
  { key: "demo_scheduled", label: "Demo ingepland" },
  { key: "proposal_sent", label: "Offerte opgemaakt" },
  { key: "won", label: "Afgesloten" },
  { key: "lost", label: "Verloren" },
] as const;

export const LEAD_SOURCES = ["ChatLead", "WebLead", "ColdCall", "LinkedIn", "EmailLead", "Handmatig"] as const;

export const FOLLOW_UP_DAYS: Record<string, number> = {
  warm_lead: 2,
  no_answer: 1,
  demo_scheduled: 1,
  proposal_sent: 3,
  not_interested: 5,
};

export function getScoreLabel(score: number): { label: string; color: string } {
  if (score >= 70) return { label: "Hot", color: "text-red-600 bg-red-100" };
  if (score >= 40) return { label: "Warm", color: "text-orange-600 bg-orange-100" };
  return { label: "Cold", color: "text-muted-foreground bg-muted" };
}

export function getUrgencyColor(followUpDate: string | null): string {
  if (!followUpDate) return "";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const fDate = new Date(followUpDate);
  fDate.setHours(0, 0, 0, 0);
  if (fDate < today) return "text-destructive";
  if (fDate.getTime() === today.getTime()) return "text-orange-500";
  return "text-green-600";
}

export async function logActivity(
  leadId: string,
  activityType: ActivityType,
  description?: string,
  performedBy?: string
): Promise<void> {
  await supabase.from("lead_activities").insert({
    lead_id: leadId,
    activity_type: activityType,
    description,
    performed_by: performedBy || undefined,
  } as any);
}

export async function fetchAllRows<T>(
  table: string,
  select: string = "*",
  filters?: { column: string; value: any }[],
  orderBy?: { column: string; ascending?: boolean }
): Promise<T[]> {
  const pageSize = 1000;
  let allData: T[] = [];
  let from = 0;
  let hasMore = true;

  while (hasMore) {
    let query = (supabase.from(table as any) as any).select(select).range(from, from + pageSize - 1);
    if (filters) {
      for (const f of filters) {
        query = query.eq(f.column, f.value);
      }
    }
    if (orderBy) {
      query = query.order(orderBy.column, { ascending: orderBy.ascending ?? true });
    }
    const { data, error } = await query;
    if (error) throw error;
    allData = [...allData, ...(data || [])];
    hasMore = (data?.length || 0) === pageSize;
    from += pageSize;
  }

  return allData;
}

export function formatCount(n: number): string {
  return n >= 1000 ? "1000+" : String(n);
}

export function getSourceColor(source: string): string {
  const map: Record<string, string> = {
    ChatLead: "bg-blue-100 text-blue-700",
    WebLead: "bg-green-100 text-green-700",
    ColdCall: "bg-purple-100 text-purple-700",
    LinkedIn: "bg-sky-100 text-sky-700",
    EmailLead: "bg-amber-100 text-amber-700",
    Handmatig: "bg-muted text-muted-foreground",
  };
  return map[source] || "bg-muted text-muted-foreground";
}
