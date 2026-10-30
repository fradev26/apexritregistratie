import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.38.4';
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const APP_URL = 'https://apextracker.be';

// ============= INPUT VALIDATION SCHEMA =============
// K2: geen wachtwoorden meer — nieuwe chauffeurs krijgen een uitnodigingslink
// (wachtwoord instellen) per mail naar hun eigen adres.

const createDriverUserSchema = z.object({
  driverId: z.string()
    .uuid("Driver ID must be a valid UUID"),
  email: z.string()
    .email("Invalid email address format")
    .max(255, "Email must be 255 characters or less")
    .transform(val => val.toLowerCase().trim()),
});

// ============= END VALIDATION SCHEMA =============

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Create Supabase admin client
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // ============= JWT VERIFICATION =============
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authorization required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify the JWT and get user claims
    const token = authHeader.replace('Bearer ', '');
    const { data: { user: callingUser }, error: authError } = await supabaseAdmin.auth.getUser(token);

    if (authError || !callingUser) {
      console.error('Auth error');
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if user is a company_manager or platform_admin (alle rolrijen, niet .single())
    const { data: roleRows, error: roleError } = await supabaseAdmin
      .from('user_roles')
      .select('role, company_id')
      .eq('user_id', callingUser.id);

    if (roleError || !roleRows || roleRows.length === 0) {
      console.error('Role check failed');
      return new Response(
        JSON.stringify({ error: 'Access denied. No role found.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const isManager = roleRows.some((r) => r.role === 'company_manager');
    const isAdmin = roleRows.some((r) => r.role === 'platform_admin');

    if (!isManager && !isAdmin) {
      return new Response(
        JSON.stringify({ error: 'Access denied. Only managers can create driver credentials.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    // ============= END JWT VERIFICATION =============

    const rawBody = await req.json();

    // Validate input using Zod schema
    const validationResult = createDriverUserSchema.safeParse(rawBody);

    if (!validationResult.success) {
      const errors = validationResult.error.errors.map(e => ({
        field: e.path.join('.'),
        message: e.message
      }));
      return new Response(
        JSON.stringify({
          error: 'Validation failed',
          details: errors
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { driverId, email } = validationResult.data;

    // Verify the driver exists and doesn't have a user_id
    const { data: driver, error: driverError } = await supabaseAdmin
      .from('drivers')
      .select('id, user_id, company_id')
      .eq('id', driverId)
      .single();

    if (driverError || !driver) {
      return new Response(
        JSON.stringify({ error: 'Driver not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ============= COMPANY AUTHORIZATION CHECK =============
    // Managers can only create credentials for drivers in their company
    if (isManager && !roleRows.some((r) => r.role === 'company_manager' && r.company_id === driver.company_id)) {
      return new Response(
        JSON.stringify({ error: 'Access denied. Driver does not belong to your company.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    // ============= END COMPANY AUTHORIZATION CHECK =============

    if (driver.user_id) {
      return new Response(
        JSON.stringify({ error: 'Driver already has login credentials' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Bestaande gebruiker opzoeken op e-mail via RPC (geen listUsers — > 50 gebruikers)
    const { data: existingResult } = await supabaseAdmin.rpc('admin_find_user_by_email', { _email: email });
    const existingUser = Array.isArray(existingResult) ? existingResult[0] : existingResult;

    if (existingUser?.id) {
      // Bestaande rollen van dit account
      const { data: existingRoles } = await supabaseAdmin
        .from('user_roles')
        .select('role, company_id')
        .eq('user_id', existingUser.id);

      // K2: nooit koppelen aan een platform_admin- of sales-account
      if (existingRoles?.some((r) => r.role === 'platform_admin' || r.role === 'sales')) {
        return new Response(
          JSON.stringify({
            error: 'Dit e-mailadres behoort tot een intern account en kan niet als chauffeur gekoppeld worden.',
            code: 'email_reserved',
          }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Email exists - check if this user is already linked to another driver
      const { data: linkedDriver } = await supabaseAdmin
        .from('drivers')
        .select('id, name')
        .eq('user_id', existingUser.id)
        .maybeSingle();

      if (linkedDriver) {
        return new Response(
          JSON.stringify({
            error: 'email_linked_to_other_driver',
            code: 'email_linked',
            details: `This email is already linked to driver: ${linkedDriver.name}`
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Check if existing user is a manager — cross-company guard
      const managerRole = existingRoles?.find((r) => r.role === 'company_manager');
      const isManagerOfOtherCompany = managerRole && managerRole.company_id !== driver.company_id;

      if (isManagerOfOtherCompany) {
        return new Response(
          JSON.stringify({
            error: 'email_belongs_to_other_company_manager',
            code: 'cross_company_conflict',
            details: 'Dit e-mailadres is reeds gekoppeld aan een manager van een ander bedrijf. Gebruik een ander e-mailadres.'
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // K2: NOOIT het wachtwoord van een bestaand account overschrijven.
      // Bestaand account wordt gekoppeld zonder wachtwoordwijziging.
      const isExistingManager = !!managerRole;

      // Link driver to existing user
      const { error: linkError } = await supabaseAdmin
        .from('drivers')
        .update({ user_id: existingUser.id })
        .eq('id', driverId);

      if (linkError) {
        console.error('Link error');
        return new Response(
          JSON.stringify({ error: 'Failed to link existing user to driver' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Add driver role if not present
      const hasDriverRole = existingRoles?.some((r) => r.role === 'driver');
      if (!hasDriverRole) {
        await supabaseAdmin
          .from('user_roles')
          .insert({
            user_id: existingUser.id,
            role: 'driver',
            company_id: driver.company_id,
          });
      }

      return new Response(
        JSON.stringify({
          success: true,
          userId: existingUser.id,
          linked: true,
          passwordKept: true,
          addedRoleToManager: isExistingManager,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Nieuwe gebruiker: uitnodiging per mail naar het eigen adres
    // (geen email_confirm: true, geen wachtwoord in mails of responses).
    const { data: invited, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${APP_URL}/driver`,
    });

    if (inviteError || !invited?.user) {
      console.error('Invite error');
      let errorMessage = inviteError?.message ?? 'Invite failed';
      let errorCode = 'unknown';
      if (inviteError && (inviteError.message.includes('already been registered') || (inviteError as any).code === 'email_exists')) {
        errorMessage = 'email_already_exists';
        errorCode = 'email_exists';
      }
      return new Response(
        JSON.stringify({ error: errorMessage, code: errorCode }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = invited.user.id;

    // Update driver with user_id
    const { error: updateError } = await supabaseAdmin
      .from('drivers')
      .update({ user_id: userId })
      .eq('id', driverId);

    if (updateError) {
      console.error('Update error');
      // Try to clean up the created user
      await supabaseAdmin.auth.admin.deleteUser(userId);
      return new Response(
        JSON.stringify({ error: 'Failed to link user to driver' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Add driver role to user_roles
    const { error: insertRoleError } = await supabaseAdmin
      .from('user_roles')
      .insert({
        user_id: userId,
        role: 'driver',
        company_id: driver.company_id,
      });

    if (insertRoleError) {
      console.error('Role insert error');
      // Non-critical, continue anyway
    }

    return new Response(
      JSON.stringify({ success: true, userId, invited: true }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Unexpected error');
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
