import { supabase } from "@/integrations/supabase/client";

export type CallBlockStatus = "prep" | "active" | "completed";

export interface CallResult {
  outcome: "reached" | "no_answer" | "not_interested" | "demo_booked" | "callback";
  note?: string;
  recorded_at: string;
}

export interface CallBlockSession {
  id: string;
  created_by: string;
  scheduled_date: string;
  lead_ids: string[];
  prep_notes: Record<string, { note: string; day: string }>;
  call_results: Record<string, CallResult>;
  status: CallBlockStatus;
  current_index: number;
  created_at: string;
  updated_at: string;
}

export async function createSession(payload: {
  lead_ids: string[];
  scheduled_date?: string;
}): Promise<CallBlockSession> {
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error("Not authenticated");
  const { data, error } = await (supabase.from("call_block_sessions") as any)
    .insert({
      created_by: userId,
      lead_ids: payload.lead_ids,
      scheduled_date: payload.scheduled_date || new Date().toISOString().split("T")[0],
      status: "prep",
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateSession(id: string, patch: Partial<CallBlockSession>): Promise<void> {
  const { error } = await (supabase.from("call_block_sessions") as any).update(patch).eq("id", id);
  if (error) throw error;
}

export async function fetchUserSessions(): Promise<CallBlockSession[]> {
  const { data, error } = await (supabase.from("call_block_sessions") as any)
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function fetchSession(id: string): Promise<CallBlockSession | null> {
  const { data, error } = await (supabase.from("call_block_sessions") as any)
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function deleteSession(id: string): Promise<void> {
  const { error } = await (supabase.from("call_block_sessions") as any).delete().eq("id", id);
  if (error) throw error;
}

// Debounce util
export function debounce<T extends (...args: any[]) => any>(fn: T, ms: number): (...args: Parameters<T>) => void {
  let t: any;
  return (...args: Parameters<T>) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}
