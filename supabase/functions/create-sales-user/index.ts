import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const APP_URL = "https://apextracker.be";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

/**
 * Maakt een verkopersaccount aan via een uitnodiging naar het eigen adres.
 * Er wordt geen wachtwoord gekozen, teruggegeven, gemaild of gelogd.
 */
serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const { data: { user } } = await supabaseAdmin.auth.getUser(authHeader.replace("Bearer ", ""));
    if (!user) return json({ error: "Unauthorized" }, 401);

    const { data: roles } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", user.id);
    if (!roles?.some((r: { role: string }) => r.role === "platform_admin")) return json({ error: "Forbidden" }, 403);

    const body = await req.json().catch(() => ({}));
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 200) : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "name and email required" }, 400);

    const { data: found } = await supabaseAdmin.rpc("admin_find_user_by_email", { _email: email });
    if (Array.isArray(found) ? found.length > 0 : !!found) {
      return json({ error: "Er bestaat al een account met dit e-mailadres.", code: "email_exists" }, 409);
    }

    const { data: invited, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${APP_URL}/crm/login`,
      data: { name },
    });
    if (inviteError || !invited?.user) {
      console.error("create-sales-user: invite failed");
      return json({ error: "Uitnodiging kon niet verstuurd worden." }, 400);
    }

    const userId = invited.user.id;
    const { error: roleErr } = await supabaseAdmin.from("user_roles").insert({ user_id: userId, role: "sales" });
    const { error: teamErr } = await supabaseAdmin.from("sales_team").insert({ user_id: userId, name, email });
    if (roleErr || teamErr) {
      console.error("create-sales-user: linking failed");
      await supabaseAdmin.auth.admin.deleteUser(userId);
      return json({ error: "Account kon niet gekoppeld worden." }, 500);
    }

    return json({ success: true, invited: true });
  } catch (_e) {
    console.error("create-sales-user: unexpected error");
    return json({ error: "Internal server error" }, 500);
  }
});
