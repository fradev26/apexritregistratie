import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const APP_URL = "https://apextracker.be";

// Neutrale foutmelding — onthult niet of een e-mailadres al bestaat.
const NEUTRAL_REGISTRATION_ERROR =
  "Registratie kon niet worden voltooid. Als dit e-mailadres al een account heeft, probeer dan in te loggen of neem contact op met support.";

const WEAK_PASSWORD_ERROR =
  "Kies een ander wachtwoord: dit wachtwoord komt voor in een gekend datalek of is te makkelijk te raden.";

/**
 * Tells APEX (admin mailbox) that a public registration failed, so a hot lead can be
 * called back. Internal service-role call; never includes the password. The mail
 * function de-duplicates per e-mail address per hour.
 */
async function notifyFailedRegistration(
  reason: string,
  d: { companyName?: unknown; email?: unknown; phone?: unknown; kbo?: unknown },
): Promise<void> {
  const str = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 200) : "");
  // A request without e-mail address and company name cannot come from the public form
  // (client-side validation requires both): it is a bot/probe with nobody to call back.
  // Log it, but do not raise a "call within the hour" alarm.
  if (!str(d.email) && !str(d.companyName)) {
    console.warn(`Failed registration without contact details ignored for mail (reason: ${reason})`);
    return;
  }
  try {
    await fetch(`${Deno.env.get("SUPABASE_URL") ?? ""}/functions/v1/send-registration-notification`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""}`,
      },
      body: JSON.stringify({
        failed: true,
        reason,
        companyName: str(d.companyName),
        contactEmail: str(d.email),
        contactPhone: str(d.phone) || null,
        kboNumber: str(d.kbo),
      }),
    });
  } catch {
    console.warn("Failed-registration notice not sent (non-critical)");
  }
}

/**
 * Tells APEX (admin mailbox) about a successful public registration. Sent server-side
 * only after the account exists, so the mail always carries validated data and the
 * mail function never has to accept calls from the browser. Never includes the password.
 */
async function notifyNewRegistration(d: {
  companyName: string; kboNumber: string; btwNumber?: string | null;
  contactName: string; contactEmail: string; contactPhone?: string | null;
}): Promise<void> {
  try {
    await fetch(`${Deno.env.get("SUPABASE_URL") ?? ""}/functions/v1/send-registration-notification`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""}`,
      },
      body: JSON.stringify({
        companyName: d.companyName,
        kboNumber: d.kboNumber,
        btwNumber: d.btwNumber || undefined,
        contactName: d.contactName,
        contactEmail: d.contactEmail,
        contactPhone: d.contactPhone || undefined,
      }),
    });
  } catch {
    console.warn("New-registration notice not sent (non-critical)");
  }
}

// Password validation regex
const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

// Schema for full registration (creates company + manager) - now with optional password
const fullRegistrationSchema = z.object({
  attribution: z.object({
    gclid: z.string().max(255).optional(), source: z.string().max(255).optional(),
    medium: z.string().max(255).optional(), campaign: z.string().max(255).optional(),
  }).optional().nullable(),
  plan: z.enum(['starter', 'team', 'professional', 'enterprise']).optional(),
  billingCycle: z.enum(['monthly', 'yearly']).optional(),
  companyName: z.string().min(1, "Bedrijfsnaam is verplicht"),
  kboNumber: z.string().transform(value => value.trim().replace(/^BE\s*/i, "").replace(/[.\s]/g, "")).pipe(z.string().regex(/^\d{10}$/, "KBO nummer moet 10 cijfers bevatten")),
  btwNumber: z.string().optional().nullable(),
  exploitatieNummer: z.string().optional().nullable(),
  contactName: z.string().min(1, "Naam is verplicht"),
  contactEmail: z.string().email("Ongeldig e-mailadres"),
  contactPhone: z.string().optional().nullable(),
  password: z.string().regex(passwordRegex, "Wachtwoord moet minimaal 8 tekens bevatten met hoofdletter, kleine letter en cijfer"),
});

// Legacy schema for backwards compatibility (when companyId is provided)
const legacySchema = z.object({
  companyId: z.string().uuid("Ongeldig company ID formaat"),
  email: z.string().email("Ongeldig e-mailadres"),
  contactName: z.string().min(1, "Naam is verplicht"),
  companyName: z.string().min(1, "Bedrijfsnaam is verplicht"),
});

serve(async (req: Request): Promise<Response> => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();

    // Create Supabase admin client
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    let companyId: string;
    let email: string;
    let contactName: string;
    let companyName: string;
    let password: string | undefined;
    let companyKbo = "";

    // Check if this is a full registration (no companyId) or legacy call (with companyId)
    if (body.companyId) {
      // Legacy mode: company already exists — REQUIRE platform_admin
      const authHeader = req.headers.get("Authorization");
      if (!authHeader?.startsWith("Bearer ")) {
        return new Response(
          JSON.stringify({ error: "Unauthorized" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const token = authHeader.replace("Bearer ", "");
      const { data: userData } = await supabaseAdmin.auth.getUser(token);
      if (!userData?.user) {
        return new Response(
          JSON.stringify({ error: "Unauthorized" }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const { data: adminRow } = await supabaseAdmin
        .from("user_roles")
        .select("role")
        .eq("user_id", userData.user.id)
        .eq("role", "platform_admin")
        .maybeSingle();
      if (!adminRow) {
        return new Response(
          JSON.stringify({ error: "Forbidden: legacy attach mode requires platform_admin" }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const validationResult = legacySchema.safeParse(body);
      if (!validationResult.success) {
        const errors = validationResult.error.errors.map(e => e.message).join(", ");
        return new Response(
          JSON.stringify({ error: `Validatiefout: ${errors}` }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      companyId = validationResult.data.companyId;
      email = validationResult.data.email;
      contactName = validationResult.data.contactName;
      companyName = validationResult.data.companyName;
    } else {
      // Full registration mode: PUBLIC — apply DB-level rate limit
      const { data: rateOk } = await supabaseAdmin.rpc('check_registration_rate_limit');
      if (rateOk === false) {
        return new Response(
          JSON.stringify({ error: "Te veel registraties op korte tijd. Probeer later opnieuw." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      // Full registration mode
      const validationResult = fullRegistrationSchema.safeParse(body);
      if (!validationResult.success) {
        const errors = validationResult.error.errors.map(e => e.message).join(", ");
        await notifyFailedRegistration("validation", {
          companyName: body?.companyName, email: body?.contactEmail, phone: body?.contactPhone, kbo: body?.kboNumber,
        });
        return new Response(
          JSON.stringify({ error: `Validatiefout: ${errors}` }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const data = validationResult.data;
      email = data.contactEmail;
      contactName = data.contactName;
      companyName = data.companyName;
      password = data.password;

      // K1: opzoeken op e-mail via RPC (geen listUsers). Bestaat het account al,
      // dan NEUTRAAL weigeren: geen rol, geen bedrijf, geen link, geen aanmaak.
      const { data: existing } = await supabaseAdmin.rpc('admin_find_user_by_email', { _email: email });
      const existingUser = Array.isArray(existing) ? existing[0] : existing;
      if (existingUser?.id) {
        console.log("Registration blocked: email already registered (no details returned)");
        await notifyFailedRegistration("email_exists", {
          companyName: data.companyName, email, phone: data.contactPhone, kbo: data.kboNumber,
        });
        return new Response(
          JSON.stringify({ error: NEUTRAL_REGISTRATION_ERROR, code: "registration_blocked" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Clean KBO number
      const cleanKbo = data.kboNumber;
      companyKbo = cleanKbo;

      // Create company using SECURITY DEFINER function
      const { data: newCompanyId, error: companyError } = await supabaseAdmin.rpc(
        'create_registration_company',
        {
          p_name: companyName,
          p_kbo_number: cleanKbo,
          p_btw_number: data.btwNumber || '',
          p_contact_email: email,
          p_contact_phone: data.contactPhone || '',
        }
      );

      if (companyError?.message?.includes("kbo_already_registered")) {
        await notifyFailedRegistration("kbo_already_registered", {
          companyName: data.companyName, email, phone: data.contactPhone, kbo: cleanKbo,
        });
        return new Response(
          JSON.stringify({
            error: "Dit KBO-nummer is al geregistreerd. Neem contact op met ons supportteam als dit uw bedrijf is.",
            code: "kbo_already_registered",
          }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (companyError || !newCompanyId) {
        console.error("Company creation failed");
        return new Response(
          JSON.stringify({ error: "Fout bij aanmaken bedrijf" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      companyId = newCompanyId;

      // Persist contact_name on companies (single source of truth) + optional exploitatie nummer
      const companyPatch: Record<string, unknown> = {
        contact_name: contactName,
      };
      if (data.exploitatieNummer) {
        companyPatch.exploitatievergunning_nummer = data.exploitatieNummer;
      }
      if (data.plan) {
        const { data: plans, error: plansError } = await supabaseAdmin.from('pricing_plans').select('id, name, min_vehicles').eq('is_active', true);
        const selected = plans?.find(p => p.name.toLowerCase().replace(/^apex\s+/, '') === data.plan);
        if (plansError || !selected) {
          await supabaseAdmin.from('companies').delete().eq('id', companyId);
          return new Response(JSON.stringify({ error: 'plan_unavailable' }), { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
        }
        companyPatch.selected_plan_id = selected.id;
        companyPatch.estimated_vehicles = selected.min_vehicles;
        companyPatch.billing_cycle = data.billingCycle ?? 'monthly';
      }
      const { error: patchError } = await supabaseAdmin.from("companies").update(companyPatch).eq("id", companyId);
      if (patchError) {
        await supabaseAdmin.from('companies').delete().eq('id', companyId);
        return new Response(JSON.stringify({ error: 'registration_failed' }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }

      // Attribution is best-effort and only belongs to public full registration.
      try {
        const { error: attributionError } = await supabaseAdmin
          .from("company_signup_attribution")
          .insert({
            company_id: companyId,
            signup_source: data.attribution?.source ?? null,
            signup_medium: data.attribution?.medium ?? null,
            signup_campaign: data.attribution?.campaign ?? null,
            signup_gclid: data.attribution?.gclid ?? null,
            signup_at: new Date().toISOString(),
          });
        if (attributionError) console.error("Signup attribution insert failed (non-critical)");
      } catch {
        console.error("Signup attribution insert failed (non-critical)");
      }

      // Also insert registration record for tracking
      const { error: regError } = await supabaseAdmin
        .from("company_registrations")
        .insert({
          company_name: companyName,
          kbo_number: cleanKbo,
          btw_number: data.btwNumber || null,
          contact_name: contactName,
          contact_email: email,
          contact_phone: data.contactPhone || null,
          status: 'auto_approved',
        });

      if (regError) {
        console.warn("Registration record insert failed (non-critical)");
        // Continue anyway - the company was created successfully
      }
    }

    // Bestaande gebruiker opzoeken via RPC op e-mail (geen listUsers — > 50 gebruikers)
    const { data: existingResult } = await supabaseAdmin.rpc('admin_find_user_by_email', { _email: email });
    const existingUser = Array.isArray(existingResult) ? existingResult[0] : existingResult;

    if (body.companyId && existingUser?.id) {
      // Legacy/admin-modus: bestaat er al een manager-account voor dit e-mailadres?
      const { data: existingRole } = await supabaseAdmin
        .from("user_roles")
        .select("id")
        .eq("user_id", existingUser.id)
        .eq("role", "company_manager")
        .maybeSingle();

      if (existingRole) {
        return new Response(
          JSON.stringify({ error: "Er bestaat al een manager account voor dit e-mailadres" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    let userId: string;

    if (existingUser?.id && body.companyId) {
      // Legacy-modus: gebruiker bestaat, rol wordt toegevoegd (geen wachtwoordwijziging)
      userId = existingUser.id;
    } else {
      // Nieuwe gebruiker — publieke registratie: account meteen bevestigd zodat de
      // klant onmiddellijk kan inloggen (eigenaarsbeslissing). Bestaande e-mailadressen
      // werden hierboven al neutraal geweigerd; geen link of wachtwoord in het antwoord.
      if (!password) {
        return new Response(
          JSON.stringify({ error: NEUTRAL_REGISTRATION_ERROR, code: "registration_blocked" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: contactName, company_name: companyName },
      });
      if (createError || !created?.user) {
        // Only the error code is logged and mailed — never the password.
        const authCode = (createError as { code?: string } | null)?.code ?? "unknown";
        const isWeak = authCode === "weak_password" || /weak|pwned|breach/i.test(createError?.message ?? "");
        console.error(`Auth user creation failed: ${authCode}`);
        // Bedrijf terugdraaien zodat het KBO-nummer niet vergrendeld blijft
        await supabaseAdmin.from("company_registrations").delete().eq("contact_email", email).eq("kbo_number", companyKbo);
        await supabaseAdmin.from("company_signup_attribution").delete().eq("company_id", companyId);
        await supabaseAdmin.from("companies").delete().eq("id", companyId);
        await notifyFailedRegistration(`auth_create_failed:${authCode}`, {
          companyName, email, phone: body?.contactPhone, kbo: companyKbo,
        });
        return new Response(
          JSON.stringify(
            isWeak
              ? { error: WEAK_PASSWORD_ERROR, code: "weak_password" }
              : { error: NEUTRAL_REGISTRATION_ERROR, code: "registration_blocked" },
          ),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const createdUserId: string = created.user.id;
      userId = createdUserId;
    }

    // Create user_roles record
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .insert({
        user_id: userId,
        role: "company_manager",
        company_id: companyId,
      });

    if (roleError) {
      console.error("Error creating user role");
      // If we created a new user, we should clean up
      if (!existingUser?.id) {
        await supabaseAdmin.auth.admin.deleteUser(userId);
      }
      return new Response(
        JSON.stringify({ error: "Fout bij toewijzen rol" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Legacy-modus zonder wachtwoord: stuur de uitnodigingsmail intern
    // (server genereert de link zelf en mailt die naar het adres; niets in het antwoord).
    if (body.companyId && existingUser?.id) {
      try {
        await supabaseAdmin.functions.invoke("send-manager-credentials-email", {
          body: { email, contactName, companyName },
        });
      } catch (emailErr) {
        console.warn("Could not send credentials email (non-critical)");
      }
    }

    // Public self-registration succeeded: notify the admin mailbox (server-side only).
    if (password && !body.companyId) {
      await notifyNewRegistration({
        companyName,
        kboNumber: companyKbo,
        btwNumber: typeof body?.btwNumber === "string" ? body.btwNumber : null,
        contactName,
        contactEmail: email,
        contactPhone: typeof body?.contactPhone === "string" ? body.contactPhone : null,
      });
    }

    // Send welcome email (non-blocking) when password was provided
    if (password) {
      try {
        const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
        const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
        // interne aanroep met service role (mailfuncties zijn service-role-only)
        await fetch(`${supabaseUrl}/functions/v1/send-manager-welcome-email`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? supabaseAnonKey}`,
          },
          body: JSON.stringify({
            email,
            contactName,
            companyName,
          }),
        });
      } catch (emailError) {
        console.warn("Could not send welcome email (non-critical)");
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        userId,
        companyId,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Unexpected error in create-manager-user");
    return new Response(
      JSON.stringify({ error: "Er is een onverwachte fout opgetreden" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
