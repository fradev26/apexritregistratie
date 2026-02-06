import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

interface UpdatePasswordRequest {
  driverId: string;
  newPassword: string;
  sendEmail?: boolean;
}

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    // Create admin client for user management
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    // Get authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authorization required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify the JWT and get user claims
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    
    if (authError || !user) {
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
      .eq('user_id', user.id)
      .single();

    const isManager = userRole?.role === 'company_manager';
    const isAdmin = userRole?.role === 'platform_admin';

    if (roleError || !userRole || (!isManager && !isAdmin)) {
      console.error('Role check failed:', roleError, userRole);
      return new Response(
        JSON.stringify({ error: 'Access denied. Only managers can change driver passwords.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const managerCompanyId = userRole.company_id;

    // Parse request body
    const { driverId, newPassword, sendEmail = false }: UpdatePasswordRequest = await req.json();

    // Validate input
    if (!driverId || !newPassword) {
      return new Response(
        JSON.stringify({ error: 'driverId and newPassword are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate password strength
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
    if (!passwordRegex.test(newPassword)) {
      return new Response(
        JSON.stringify({ error: 'Password must be at least 8 characters with uppercase, lowercase, and digit' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get driver and verify they belong to manager's company
    const { data: driver, error: driverError } = await supabaseAdmin
      .from('drivers')
      .select('id, name, email, user_id, company_id')
      .eq('id', driverId)
      .single();

    if (driverError || !driver) {
      console.error('Driver not found:', driverError);
      return new Response(
        JSON.stringify({ error: 'Driver not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify driver belongs to manager's company (platform admins can access all)
    if (!isAdmin && driver.company_id !== managerCompanyId) {
      return new Response(
        JSON.stringify({ error: 'Access denied. Driver does not belong to your company.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if driver has a user_id (has login credentials)
    if (!driver.user_id) {
      return new Response(
        JSON.stringify({ error: 'Driver does not have login credentials yet. Use Generate Credentials instead.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Update the password using admin API
    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
      driver.user_id,
      { password: newPassword }
    );

    if (updateError) {
      console.error('Password update error:', updateError);
      
      // Check for specific error types
      let errorMessage = 'Failed to update password';
      let errorCode = 'unknown';
      
      // Handle weak password errors (including HaveIBeenPwned)
      const errorAny = updateError as any;
      if (errorAny.code === 'weak_password' || errorAny.message?.includes('weak')) {
        if (errorAny.reasons?.includes('pwned') || errorAny.message?.includes('pwned')) {
          errorMessage = 'password_compromised';
          errorCode = 'pwned';
        } else {
          errorMessage = 'password_too_weak';
          errorCode = 'weak';
        }
      }
      
      return new Response(
        JSON.stringify({ error: errorMessage, code: errorCode }),
        { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Log the action
    await supabaseAdmin.from('admin_activity_log').insert({
      admin_user_id: user.id,
      action: 'update_driver_password',
      entity_type: 'driver',
      entity_id: driverId,
      details: {
        driver_name: driver.name,
        driver_email: driver.email,
        email_sent: sendEmail,
      }
    });

    // Optionally send email with new credentials
    let emailSent = false;
    if (sendEmail) {
      try {
        const resendApiKey = Deno.env.get('RESEND_API_KEY');
        if (resendApiKey) {
          const emailResponse = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${resendApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: 'APEX Tracker <noreply@apextracker.be>',
              to: [driver.email],
              subject: 'APEX Tracker - Uw nieuwe wachtwoord',
              html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                  <h1 style="color: #1a1a1a;">Nieuw Wachtwoord</h1>
                  <p>Beste ${driver.name},</p>
                  <p>Uw wachtwoord voor APEX Tracker is gewijzigd door uw manager.</p>
                  <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
                    <p style="margin: 0;"><strong>E-mail:</strong> ${driver.email}</p>
                    <p style="margin: 10px 0 0;"><strong>Nieuw wachtwoord:</strong> ${newPassword}</p>
                  </div>
                  <p>U kunt inloggen via: <a href="https://apextracker.be/driver">https://apextracker.be/driver</a></p>
                  <p>Met vriendelijke groet,<br>APEX Tracker</p>
                </div>
              `,
            }),
          });

          emailSent = emailResponse.ok;
          if (!emailSent) {
            console.error('Email send failed:', await emailResponse.text());
          }
        }
      } catch (emailError) {
        console.error('Email error:', emailError);
      }
    }

    console.log(`Password updated for driver ${driver.email} by manager ${user.email}`);

    return new Response(
      JSON.stringify({ 
        success: true,
        emailSent,
        message: 'Password updated successfully'
      }),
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
