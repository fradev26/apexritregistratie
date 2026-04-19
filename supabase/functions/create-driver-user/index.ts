import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.38.4';
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ============= INPUT VALIDATION SCHEMA =============

const createDriverUserSchema = z.object({
  driverId: z.string()
    .uuid("Driver ID must be a valid UUID"),
  email: z.string()
    .email("Invalid email address format")
    .max(255, "Email must be 255 characters or less")
    .transform(val => val.toLowerCase().trim()),
  password: z.string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password must be 72 characters or less") // bcrypt limit
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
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
      console.error('Auth error:', authError);
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if user is a company_manager or platform_admin
    const { data: userRole, error: roleError } = await supabaseAdmin
      .from('user_roles')
      .select('role, company_id')
      .eq('user_id', callingUser.id)
      .single();

    if (roleError || !userRole) {
      console.error('Role check failed:', roleError);
      return new Response(
        JSON.stringify({ error: 'Access denied. No role found.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const isManager = userRole.role === 'company_manager';
    const isAdmin = userRole.role === 'platform_admin';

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
      console.error('Validation errors:', errors);
      return new Response(
        JSON.stringify({ 
          error: 'Validation failed',
          details: errors
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { driverId, email, password } = validationResult.data;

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
    if (isManager && driver.company_id !== userRole.company_id) {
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

    // Prevent linking a driver account to an existing company_manager (avoids dual-role conflicts)
    const { data: managerRoleConflict } = await supabaseAdmin
      .from('user_roles')
      .select('user_id, role, company_id')
      .eq('role', 'company_manager');

    if (managerRoleConflict && managerRoleConflict.length > 0) {
      // Check if the email being used belongs to a manager
      const { data: existingUsersForCheck } = await supabaseAdmin.auth.admin.listUsers();
      const matchingUser = existingUsersForCheck?.users.find(
        u => u.email?.toLowerCase() === email.toLowerCase()
      );
      if (matchingUser && managerRoleConflict.some(r => r.user_id === matchingUser.id)) {
        return new Response(
          JSON.stringify({
            error: 'email_belongs_to_manager',
            code: 'manager_email_conflict',
            details: 'Dit e-mailadres is al gekoppeld aan een manager-account. Gebruik een ander e-mailadres voor de chauffeur.'
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Check if email already exists in auth.users
    const { data: existingUsers, error: listError } = await supabaseAdmin.auth.admin.listUsers();
    
    if (!listError && existingUsers) {
      const existingUser = existingUsers.users.find(u => u.email?.toLowerCase() === email.toLowerCase());
      
      if (existingUser) {
        // Email exists - check if this user is already linked to another driver
        const { data: linkedDriver } = await supabaseAdmin
          .from('drivers')
          .select('id, name')
          .eq('user_id', existingUser.id)
          .single();
        
        if (linkedDriver) {
          // User is already linked to another driver
          return new Response(
            JSON.stringify({ 
              error: 'email_linked_to_other_driver',
              code: 'email_linked',
              details: `This email is already linked to driver: ${linkedDriver.name}`
            }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        
        // User exists but not linked to any driver - link them now
        console.log('Existing auth user found, linking to driver:', existingUser.id);
        
        // Update the user's password
        const { error: updatePwError } = await supabaseAdmin.auth.admin.updateUserById(
          existingUser.id,
          { password }
        );
        
        if (updatePwError) {
          console.error('Password update error:', updatePwError);
          return new Response(
            JSON.stringify({ error: 'Failed to update password for existing user', code: 'password_update_failed' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        
        // Link driver to existing user
        const { error: linkError } = await supabaseAdmin
          .from('drivers')
          .update({ user_id: existingUser.id })
          .eq('id', driverId);
        
        if (linkError) {
          console.error('Link error:', linkError);
          return new Response(
            JSON.stringify({ error: 'Failed to link existing user to driver' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        
        // Check if user already has driver role
        const { data: existingRole } = await supabaseAdmin
          .from('user_roles')
          .select('id')
          .eq('user_id', existingUser.id)
          .eq('role', 'driver')
          .single();
        
        if (!existingRole) {
          // Add driver role
          await supabaseAdmin
            .from('user_roles')
            .insert({
              user_id: existingUser.id,
              role: 'driver',
              company_id: driver.company_id,
            });
        }
        
        return new Response(
          JSON.stringify({ success: true, userId: existingUser.id, linked: true }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Create new auth user
    const { data: authData, error: createAuthError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (createAuthError) {
      console.error('Auth error:', createAuthError);
      
      // Handle specific error codes with user-friendly messages
      let errorMessage = createAuthError.message;
      let errorCode = 'unknown';
      
      if ((createAuthError as any).code === 'email_exists' || createAuthError.message.includes('already been registered')) {
        errorMessage = 'email_already_exists';
        errorCode = 'email_exists';
      } else if (
        createAuthError.message.includes('pwned') || 
        createAuthError.message.includes('leaked') ||
        createAuthError.message.includes('data breach') ||
        (createAuthError as any).code === 'weak_password'
      ) {
        errorMessage = 'password_compromised';
        errorCode = 'pwned';
      } else if (createAuthError.message.includes('weak') || (createAuthError as any).code === 'weak_password') {
        errorMessage = 'password_weak';
        errorCode = 'weak';
      }
      
      return new Response(
        JSON.stringify({ error: errorMessage, code: errorCode }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = authData.user.id;

    // Update driver with user_id
    const { error: updateError } = await supabaseAdmin
      .from('drivers')
      .update({ user_id: userId })
      .eq('id', driverId);

    if (updateError) {
      console.error('Update error:', updateError);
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
      console.error('Role insert error:', insertRoleError);
      // Non-critical, continue anyway
    }

    return new Response(
      JSON.stringify({ success: true, userId }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
