import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Password validation regex
const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

// Schema for full registration (creates company + manager) - now with optional password
const fullRegistrationSchema = z.object({
  companyName: z.string().min(1, "Bedrijfsnaam is verplicht"),
  kboNumber: z.string().min(1, "KBO nummer is verplicht"),
  btwNumber: z.string().optional().nullable(),
  exploitatieNummer: z.string().optional().nullable(),
  contactName: z.string().min(1, "Naam is verplicht"),
  contactEmail: z.string().email("Ongeldig e-mailadres"),
  contactPhone: z.string().optional().nullable(),
  password: z.string().regex(passwordRegex, "Wachtwoord moet minimaal 8 tekens bevatten met hoofdletter, kleine letter en cijfer").optional(),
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
    console.log("📥 Received request body:", JSON.stringify(body, null, 2));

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

    // Check if this is a full registration (no companyId) or legacy call (with companyId)
    if (body.companyId) {
      // Legacy mode: company already exists — REQUIRE platform_admin
      console.log("📋 Legacy mode: using existing company ID");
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
      // Full registration mode: create company first
      console.log("🏢 Full registration mode: creating company atomically");
      const validationResult = fullRegistrationSchema.safeParse(body);
      if (!validationResult.success) {
        const errors = validationResult.error.errors.map(e => e.message).join(", ");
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

      // Clean KBO number
      const cleanKbo = data.kboNumber.replace(/\./g, "");

      // Create company using SECURITY DEFINER function
      console.log("🔐 Calling create_registration_company function...");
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

      if (companyError || !newCompanyId) {
        console.error("❌ Company creation failed:", companyError);
        return new Response(
          JSON.stringify({ error: `Fout bij aanmaken bedrijf: ${companyError?.message || 'Onbekende fout'}` }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      companyId = newCompanyId;
      console.log("✅ Company created with ID:", companyId);

      // Persist contact_name on companies (single source of truth) + optional exploitatie nummer
      const companyPatch: Record<string, unknown> = { contact_name: contactName };
      if (data.exploitatieNummer) {
        companyPatch.exploitatievergunning_nummer = data.exploitatieNummer;
      }
      await supabaseAdmin.from("companies").update(companyPatch).eq("id", companyId);

      // Also insert registration record for tracking
      console.log("📝 Inserting registration record...");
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
        console.warn("⚠️ Registration record insert failed (non-critical):", regError);
        // Continue anyway - the company was created successfully
      }
    }

    // Check if user already exists
    console.log("🔍 Checking for existing user...");
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
    const existingUser = existingUsers?.users?.find(u => u.email?.toLowerCase() === email.toLowerCase());
    
    if (existingUser) {
      // Check if they already have a company_manager role
      const { data: existingRole } = await supabaseAdmin
        .from("user_roles")
        .select("*")
        .eq("user_id", existingUser.id)
        .eq("role", "company_manager")
        .single();

      if (existingRole) {
        return new Response(
          JSON.stringify({ error: "Er bestaat al een manager account voor dit e-mailadres" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    let userId: string;

    if (existingUser) {
      // User exists but doesn't have manager role - add the role
      console.log("👤 User exists, adding manager role...");
      userId = existingUser.id;
    } else {
      // Create new auth user - with password if provided, otherwise email_confirm only
      console.log("👤 Creating new auth user...", password ? "with password" : "without password");
      
      const createUserOptions: {
        email: string;
        email_confirm: boolean;
        user_metadata: { full_name: string; company_name: string };
        password?: string;
      } = {
        email,
        email_confirm: true,
        user_metadata: {
          full_name: contactName,
          company_name: companyName,
        },
      };

      // Add password if provided
      if (password) {
        createUserOptions.password = password;
      }

      const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser(createUserOptions);

      if (createError) {
        console.error("❌ Error creating auth user:", createError);
        return new Response(
          JSON.stringify({ error: `Fout bij aanmaken gebruiker: ${createError.message}` }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      userId = newUser.user.id;
    }

    // Create user_roles record
    console.log("🔑 Creating user role...");
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .insert({
        user_id: userId,
        role: "company_manager",
        company_id: companyId,
      });

    if (roleError) {
      console.error("❌ Error creating user role:", roleError);
      // If we created a new user, we should clean up
      if (!existingUser) {
        await supabaseAdmin.auth.admin.deleteUser(userId);
      }
      return new Response(
        JSON.stringify({ error: `Fout bij toewijzen rol: ${roleError.message}` }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Only generate password reset link if no password was provided
    let resetLink: string | null = null;
    if (!password) {
      console.log("🔗 Generating password reset link...");
      const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
        type: 'recovery',
        email: email,
        options: {
          redirectTo: 'https://apextracker.be/reset-password',
        },
      });

      if (linkError) {
        console.warn("⚠️ Could not generate reset link:", linkError);
        // Non-fatal - continue without the link
      } else {
        resetLink = linkData?.properties?.action_link || null;
        console.log("✅ Reset link generated successfully");
      }
    } else {
      console.log("✅ Password provided, skipping reset link generation");
    }

    console.log(`✅ Manager user created successfully for ${email}, userId: ${userId}, companyId: ${companyId}`);

    // Send welcome email (non-blocking) when password was provided
    if (password) {
      console.log("📧 Sending welcome email...");
      try {
        const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
        const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
        
        await fetch(`${supabaseUrl}/functions/v1/send-manager-welcome-email`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${supabaseAnonKey}`,
          },
          body: JSON.stringify({
            email,
            contactName,
            companyName,
          }),
        });
        console.log("✅ Welcome email sent");
      } catch (emailError) {
        console.warn("⚠️ Could not send welcome email:", emailError);
        // Non-fatal - continue anyway
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        userId,
        companyId,
        resetLink,
        hasPassword: !!password,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("❌ Unexpected error:", error);
    return new Response(
      JSON.stringify({ error: "Er is een onverwachte fout opgetreden" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
