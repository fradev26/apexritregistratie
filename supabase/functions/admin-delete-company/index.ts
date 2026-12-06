import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Een login blijft staan zolang een van deze tabellen er nog naar verwijst.
const KEEP_LOGIN_IF_IN: [table: string, column: string][] = [
  ["user_roles", "user_id"],
  ["drivers", "user_id"],
  ["sales_team", "user_id"],
  ["site_settings", "updated_by"],
  ["call_block_sessions", "created_by"],
];

/**
 * Verwijdert een bedrijf (chauffeurs, voertuigen en rollen volgen via cascade) en
 * daarna de logins die nergens anders aan gekoppeld zijn, zodat een terugkerende
 * klant zich opnieuw kan registreren met hetzelfde e-mailadres.
 * Alleen voor platform_admin.
 */
serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const { data: { user } } = await admin.auth.getUser(authHeader.replace("Bearer ", ""));
    if (!user) return json({ error: "Unauthorized" }, 401);

    const { data: callerRoles } = await admin.from("user_roles").select("role").eq("user_id", user.id);
    if (!callerRoles?.some((r: { role: string }) => r.role === "platform_admin")) return json({ error: "Forbidden" }, 403);

    const body = await req.json().catch(() => ({}));
    const companyId = typeof body.companyId === "string" ? body.companyId : "";
    if (!UUID.test(companyId)) return json({ error: "companyId required" }, 400);

    // Eerst de logins verzamelen: na het verwijderen is de koppeling weg.
    const [roles, drivers] = await Promise.all([
      admin.from("user_roles").select("user_id").eq("company_id", companyId),
      admin.from("drivers").select("user_id").eq("company_id", companyId),
    ]);
    if (roles.error || drivers.error) {
      console.error("admin-delete-company: login lookup failed");
      return json({ error: "Logins konden niet opgehaald worden." }, 500);
    }
    const userIds = new Set<string>();
    for (const row of [...roles.data, ...drivers.data]) {
      if (row.user_id && row.user_id !== user.id) userIds.add(row.user_id);
    }

    const { error: companyError } = await admin.from("companies").delete().eq("id", companyId);
    if (companyError) {
      console.error(`admin-delete-company: company delete failed: ${companyError.code}`);
      return json({ error: "Bedrijf kon niet verwijderd worden." }, 500);
    }

    let deletedLogins = 0;
    let failedLogins = 0;
    for (const userId of userIds) {
      const checks = await Promise.all(KEEP_LOGIN_IF_IN.map(([table, column]) =>
        admin.from(table).select(column).eq(column, userId).limit(1)
      ));
      // Bij twijfel (fout in een controle) nooit verwijderen.
      if (checks.some((c) => c.error)) { failedLogins++; continue; }
      if (checks.some((c) => (c.data?.length ?? 0) > 0)) continue;

      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) {
        console.error("admin-delete-company: login delete failed");
        failedLogins++;
      } else {
        deletedLogins++;
      }
    }

    return json({ ok: true, deletedLogins, failedLogins });
  } catch (_e) {
    console.error("admin-delete-company: unexpected error");
    return json({ error: "Internal server error" }, 500);
  }
});
