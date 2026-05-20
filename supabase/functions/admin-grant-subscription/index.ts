import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const Schema = z.object({
  user: z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("existing"), userId: z.string().uuid() }),
    z.object({ mode: z.literal("new"), email: z.string().email(), name: z.string().min(1), phone: z.string().optional().nullable() }),
  ]),
  company: z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("existing"), companyId: z.string().uuid() }),
    z.object({ mode: z.literal("new"), name: z.string().min(1), kboNumber: z.string().min(1), btwNumber: z.string().optional().nullable() }),
  ]),
  subscription: z.object({
    planId: z.string().uuid(),
    vehicleCount: z.number().int().min(1),
    startsAt: z.string().optional().nullable(),
    endsAt: z.string().optional().nullable(),
    reason: z.string().optional().nullable(),
  }),
  replaceExisting: z.boolean().optional().default(false),
  sendEmail: z.boolean().optional().default(true),
});

function err(code: string, status = 400, extra: Record<string, unknown> = {}) {
  return new Response(JSON.stringify({ error: code, ...extra }), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return err("unauthorized", 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const siteUrl = "https://apextracker.be";

    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: userData } = await userClient.auth.getUser();
    if (!userData.user) return err("unauthorized", 401);

    const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: roleRows } = await admin.from("user_roles").select("role").eq("user_id", userData.user.id);
    if (!roleRows?.some((r: any) => r.role === "platform_admin")) return err("forbidden", 403);

    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) return err("invalid_input", 400, { details: parsed.error.flatten() });
    const { user, company, subscription, replaceExisting, sendEmail } = parsed.data;

    // -- 1. Resolve / create user
    let userId: string;
    let userEmail: string;
    let userName: string;

    if (user.mode === "existing") {
      const { data: existing, error: e1 } = await admin.auth.admin.getUserById(user.userId);
      if (e1 || !existing.user) return err("user_not_found", 404);
      userId = existing.user.id;
      userEmail = existing.user.email!;
      userName = (existing.user.user_metadata?.name as string) || userEmail;
    } else {
      // Check email uniqueness
      const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
      if (list?.users.some((u) => u.email?.toLowerCase() === user.email.toLowerCase())) {
        return err("email_exists", 409);
      }
      const { data: created, error: e2 } = await admin.auth.admin.createUser({
        email: user.email,
        email_confirm: false,
        user_metadata: { name: user.name, phone: user.phone ?? null },
      });
      if (e2 || !created.user) return err("user_create_failed", 500, { detail: e2?.message });
      userId = created.user.id;
      userEmail = user.email;
      userName = user.name;
    }

    // -- 2. Resolve / create company
    let companyId: string;
    let companyName: string;
    if (company.mode === "existing") {
      const { data: c, error: e3 } = await admin.from("companies").select("id, name").eq("id", company.companyId).maybeSingle();
      if (e3 || !c) return err("company_not_found", 404);
      companyId = c.id;
      companyName = c.name;
    } else {
      const { data: created, error: e4 } = await admin
        .from("companies")
        .insert({
          name: company.name,
          kbo_number: company.kboNumber,
          btw_number: company.btwNumber || null,
          contact_email: userEmail,
          status: "active",
          admin_verification_status: "verified",
        })
        .select("id, name")
        .single();
      if (e4 || !created) return err("company_create_failed", 500, { detail: e4?.message });
      companyId = created.id;
      companyName = created.name;
    }

    // -- 3. Grant manual subscription (RPC also upserts user_roles + enforces conflicts)
    const { data: grantData, error: grantErr } = await admin.rpc("admin_grant_manual_subscription", {
      _company_id: companyId,
      _user_id: userId,
      _plan_id: subscription.planId,
      _vehicle_count: subscription.vehicleCount,
      _starts_at: subscription.startsAt ?? null,
      _ends_at: subscription.endsAt ?? null,
      _reason: subscription.reason ?? null,
      _replace_existing: replaceExisting,
      _admin_id: userData.user.id,
    });

    if (grantErr) {
      const msg = grantErr.message || "";
      if (msg.includes("stripe_active")) return err("stripe_active", 409);
      if (msg.includes("manual_active")) return err("manual_active", 409);
      if (msg.includes("plan_inactive")) return err("plan_inactive", 400);
      if (msg.includes("forbidden")) return err("forbidden", 403);
      return err("grant_failed", 500, { detail: msg });
    }

    // -- 4. Send recovery email (best effort)
    let emailSent = false;
    let emailError: string | null = null;
    if (sendEmail) {
      try {
        const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
          type: "recovery",
          email: userEmail,
          options: { redirectTo: `${siteUrl}/reset-password` },
        });
        if (linkErr) throw linkErr;
        const resetLink = linkData.properties?.action_link;

        const { error: sendErr } = await admin.functions.invoke("send-manager-credentials-email", {
          body: { email: userEmail, contactName: userName, companyName, resetLink },
        });
        if (sendErr) throw sendErr;
        emailSent = true;
      } catch (e) {
        emailError = e instanceof Error ? e.message : String(e);
      }
    }

    // Audit log
    await admin.from("admin_activity_log").insert({
      admin_user_id: userData.user.id,
      action: "manual_subscription_granted",
      entity_type: "company",
      entity_id: companyId,
      details: { user_id: userId, ...grantData, email_sent: emailSent },
    });

    return new Response(JSON.stringify({
      ok: true,
      user_id: userId,
      company_id: companyId,
      email_sent: emailSent,
      email_error: emailError,
      subscription: grantData,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return err("internal", 500, { detail: String(e) });
  }
});
