import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const Schema = z.object({ userId: z.string().uuid(), companyId: z.string().uuid().optional() });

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

    const { data: target } = await admin.auth.admin.getUserById(parsed.data.userId);
    if (!target.user?.email) return new Response(JSON.stringify({ error: "user_not_found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    let companyName = "Uw bedrijf";
    if (parsed.data.companyId) {
      const { data: c } = await admin.from("companies").select("name").eq("id", parsed.data.companyId).maybeSingle();
      if (c?.name) companyName = c.name;
    }

    const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
      type: "recovery",
      email: target.user.email,
      options: { redirectTo: "https://apextracker.be/reset-password" },
    });
    if (linkErr) return new Response(JSON.stringify({ error: "link_failed", detail: linkErr.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const { error: sendErr } = await admin.functions.invoke("send-manager-credentials-email", {
      body: {
        email: target.user.email,
        contactName: (target.user.user_metadata?.name as string) || target.user.email,
        companyName,
        resetLink: linkData.properties?.action_link,
      },
    });
    if (sendErr) return new Response(JSON.stringify({ error: "email_failed", detail: sendErr.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: "internal", detail: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
