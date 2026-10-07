import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const Schema = z.object({ email: z.string().email() });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: userData } = await userClient.auth.getUser();
    if (!userData.user) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: roleRows } = await admin.from("user_roles").select("role").eq("user_id", userData.user.id);
    if (!roleRows?.some((r: any) => r.role === "platform_admin")) {
      return new Response(JSON.stringify({ error: "forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) return new Response(JSON.stringify({ error: "invalid_input" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    // Look up by email via admin API
    // Opzoeken via RPC (geen gepagineerde listUsers — werkt ook boven 50/200 accounts)
    const { data: found } = await admin.rpc("admin_find_user_by_email", { _email: parsed.data.email });
    const foundId = (Array.isArray(found) ? found[0] : found)?.id as string | undefined;
    const target = foundId ? (await admin.auth.admin.getUserById(foundId)).data.user : null;

    let companyName: string | null = null;
    let companyId: string | null = null;
    if (target) {
      const { data: ur } = await admin.from("user_roles").select("company_id, companies(name)").eq("user_id", target.id).eq("role", "company_manager").limit(1).maybeSingle();
      companyId = (ur as any)?.company_id ?? null;
      companyName = (ur as any)?.companies?.name ?? null;
    }

    return new Response(JSON.stringify({
      exists: !!target,
      user_id: target?.id ?? null,
      confirmed: !!target?.email_confirmed_at,
      has_company: !!companyId,
      company_id: companyId,
      company_name: companyName,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
