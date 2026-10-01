import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireUser, getRoles } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// K4: login als manager van het bedrijf (of platform_admin) verplicht.
// De ontvanger wordt server-side uit drivers/auth.users gehaald; er wordt
// een wachtwoord-herstelmail (recovery) naar dat adres zelf gestuurd.
// Er wordt geen link of ontvanger uit de request overgenomen.

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  const auth = await requireUser(req, admin, corsHeaders);
  if (auth instanceof Response) return auth;

  try {
    const body = await req.json().catch(() => ({}));
    const driverId = typeof body?.driverId === "string" ? body.driverId : null;
    if (!driverId) return json(400, { success: false, error: "driverId is verplicht" });

    const { data: driver } = await admin
      .from("drivers")
      .select("id, company_id, user_id")
      .eq("id", driverId)
      .maybeSingle();
    if (!driver) return json(404, { success: false, error: "Chauffeur niet gevonden" });

    const roles = await getRoles(admin, auth.userId);
    const allowed = roles.some(
      (r) => r.role === "platform_admin" || (r.role === "company_manager" && r.company_id === driver.company_id),
    );
    if (!allowed) return json(403, { success: false, error: "Forbidden" });

    if (!driver.user_id) return json(400, { success: false, error: "Chauffeur heeft nog geen login" });

    const { data: authRes } = await admin.auth.admin.getUserById(driver.user_id);
    const email = authRes?.user?.email;
    if (!email) return json(400, { success: false, error: "Geen e-mailadres gevonden" });

    // Herstelmail via de auth-mailflow naar het adres zelf (link komt nooit in het antwoord)
    const anon = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_ANON_KEY") ?? "");
    const { error: resetErr } = await anon.auth.resetPasswordForEmail(email, {
      redirectTo: "https://apextracker.be/reset-password?return=/driver",
    });
    if (resetErr) {
      console.error("[RESEND-DRIVER-CREDENTIALS] recovery mail failed");
      return json(500, { success: false, error: "Mail kon niet verstuurd worden" });
    }

    return json(200, { success: true });
  } catch {
    console.error("[RESEND-DRIVER-CREDENTIALS] unexpected error");
    return json(500, { success: false, error: "Interne fout" });
  }
});
