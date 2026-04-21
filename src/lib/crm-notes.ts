import { supabase } from "@/integrations/supabase/client";

export interface LeadNote {
  id: string;
  lead_id: string;
  created_by: string | null;
  note: string;
  created_at: string;
  updated_at: string;
  author_name?: string;
}

export interface LeadCategory {
  id: string;
  name: string;
  color: string;
  created_at: string;
}

export async function fetchLeadNotes(leadId: string): Promise<LeadNote[]> {
  const { data, error } = await (supabase.from("lead_notes") as any)
    .select("*")
    .eq("lead_id", leadId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function fetchNotesForLeads(leadIds: string[]): Promise<Record<string, LeadNote[]>> {
  if (leadIds.length === 0) return {};
  const { data, error } = await (supabase.from("lead_notes") as any)
    .select("*")
    .in("lead_id", leadIds)
    .order("created_at", { ascending: false });
  if (error) throw error;
  const map: Record<string, LeadNote[]> = {};
  (data || []).forEach((n: LeadNote) => {
    if (!map[n.lead_id]) map[n.lead_id] = [];
    map[n.lead_id].push(n);
  });
  return map;
}

export async function createNote(leadId: string, note: string): Promise<LeadNote> {
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error("Not authenticated");
  const { data, error } = await (supabase.from("lead_notes") as any)
    .insert({ lead_id: leadId, note, created_by: userId })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateNote(id: string, note: string): Promise<void> {
  const { error } = await (supabase.from("lead_notes") as any).update({ note }).eq("id", id);
  if (error) throw error;
}

export async function deleteNote(id: string): Promise<void> {
  const { error } = await (supabase.from("lead_notes") as any).delete().eq("id", id);
  if (error) throw error;
}

export async function fetchCategories(): Promise<LeadCategory[]> {
  const { data, error } = await (supabase.from("lead_categories") as any)
    .select("*")
    .order("name");
  if (error) throw error;
  return data || [];
}

export async function createCategory(name: string, color: string): Promise<LeadCategory> {
  const { data, error } = await (supabase.from("lead_categories") as any)
    .insert({ name, color })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteCategory(id: string): Promise<void> {
  const { error } = await (supabase.from("lead_categories") as any).delete().eq("id", id);
  if (error) throw error;
}

export async function fetchAssignmentsForLeads(leadIds: string[]): Promise<Record<string, string[]>> {
  if (leadIds.length === 0) return {};

  const map: Record<string, string[]> = {};
  const chunkSize = 200;

  for (let i = 0; i < leadIds.length; i += chunkSize) {
    const chunk = leadIds.slice(i, i + chunkSize);
    const { data, error } = await (supabase.from("lead_category_assignments") as any)
      .select("lead_id, category_id")
      .in("lead_id", chunk);

    if (error) throw error;

    (data || []).forEach((row: any) => {
      if (!map[row.lead_id]) map[row.lead_id] = [];
      map[row.lead_id].push(row.category_id);
    });
  }

  return map;
}

export async function assignCategory(leadId: string, categoryId: string): Promise<void> {
  const { error } = await (supabase.from("lead_category_assignments") as any)
    .insert({ lead_id: leadId, category_id: categoryId });
  if (error && !String(error.message).includes("duplicate")) throw error;
}

export async function updateLeadDetails(leadId: string, patch: Record<string, any>): Promise<any> {
  if (!patch || Object.keys(patch).length === 0) return null;
  const { data, error } = await (supabase.from("pipeline_leads") as any)
    .update(patch)
    .eq("id", leadId)
    .select()
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function removeCategory(leadId: string, categoryId: string): Promise<void> {
  const { error } = await (supabase.from("lead_category_assignments") as any)
    .delete()
    .eq("lead_id", leadId)
    .eq("category_id", categoryId);
  if (error) throw error;
}
