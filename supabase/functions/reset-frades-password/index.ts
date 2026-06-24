import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

interface ResetFradesRequest {
  email: string;
}

// Generate a secure random password
function generateSecurePassword(): string {
  const uppercase = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lowercase = 'abcdefghjkmnpqrstuvwxyz';
  const numbers = '23456789';
  const allChars = uppercase + lowercase + numbers;
  
  let password = '';
  
  // Ensure at least one of each type
  password += uppercase.charAt(Math.floor(Math.random() * uppercase.length));
  password += lowercase.charAt(Math.floor(Math.random() * lowercase.length));
  password += numbers.charAt(Math.floor(Math.random() * numbers.length));
  
  // Fill the rest
  for (let i = 0; i < 9; i++) {
    password += allChars.charAt(Math.floor(Math.random() * allChars.length));
  }
  
  // Shuffle the password
  return password.split('').sort(() => Math.random() - 0.5).join('');
}

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const resendApiKey = Deno.env.get('RESEND_API_KEY');

    // Create admin client
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    // ============= AUTH GUARD — platform_admin only =============
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    const token = authHeader.replace('Bearer ', '');
    const { data: userData } = await supabaseAdmin.auth.getUser(token);
    if (!userData?.user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    const { data: roleRow } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', userData.user.id)
      .eq('role', 'platform_admin')
      .maybeSingle();
    if (!roleRow) {
      return new Response(
        JSON.stringify({ error: 'Forbidden' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse request
    const { email }: ResetFradesRequest = await req.json();

    if (!email) {
      return new Response(
        JSON.stringify({ error: 'Email is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate email is @frades.be
    const emailLower = email.toLowerCase().trim();
    if (!emailLower.endsWith('@frades.be')) {
      return new Response(
        JSON.stringify({ error: 'This function only handles @frades.be emails' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Processing frades password reset for: ${emailLower}`);

    // Find the user by email using admin API
    const { data: { users }, error: listError } = await supabaseAdmin.auth.admin.listUsers();
    
    if (listError) {
      console.error('Error listing users:', listError);
      // Don't reveal error details for security
      return new Response(
        JSON.stringify({ success: true, message: 'If the email exists, new credentials have been sent to your employer.' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Find user with matching email
    const user = users.find(u => u.email?.toLowerCase() === emailLower);
    
    if (!user) {
      // For security, don't reveal if user exists or not
      console.log(`No user found for email: ${emailLower}`);
      return new Response(
        JSON.stringify({ success: true, message: 'If the email exists, new credentials have been sent to your employer.' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get driver info for the email
    const { data: driver } = await supabaseAdmin
      .from('drivers')
      .select('id, name, email')
      .eq('user_id', user.id)
      .single();

    const driverName = driver?.name || 'Onbekende chauffeur';

    // Generate new password
    const newPassword = generateSecurePassword();

    // Update user's password
    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
      user.id,
      { password: newPassword }
    );

    if (updateError) {
      console.error('Password update error:', updateError);
      return new Response(
        JSON.stringify({ success: false, message: 'Er is een fout opgetreden.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Send email to taxi@frades.be with the new credentials
    if (resendApiKey) {
      try {
        const emailResponse = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: 'APEX Tracker <noreply@apextracker.be>',
            to: ['taxi@frades.be'],
            subject: `APEX Tracker - Nieuw wachtwoord voor ${driverName}`,
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h1 style="color: #1a1a1a;">Wachtwoord Reset Aangevraagd</h1>
                <p>Beste Taxi Frades,</p>
                <p>Een chauffeur heeft een wachtwoord reset aangevraagd via de "Wachtwoord vergeten" functie.</p>
                
                <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
                  <p style="margin: 0;"><strong>Chauffeur:</strong> ${driverName}</p>
                  <p style="margin: 10px 0 0;"><strong>E-mail:</strong> ${emailLower}</p>
                  <p style="margin: 10px 0 0; font-size: 18px;"><strong>Nieuw wachtwoord:</strong> <code style="background: #fff; padding: 4px 8px; border-radius: 4px;">${newPassword}</code></p>
                </div>
                
                <p>De chauffeur kan inloggen via: <a href="https://apextracker.be/driver">https://apextracker.be/driver</a></p>
                
                <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
                
                <p style="color: #666; font-size: 12px;">
                  Dit is een automatisch gegenereerd bericht. Deel dit wachtwoord alleen met de betreffende chauffeur.
                </p>
                
                <p>Met vriendelijke groet,<br><strong>APEX Tracker</strong></p>
              </div>
            `,
          }),
        });

        if (!emailResponse.ok) {
          console.error('Email send failed:', await emailResponse.text());
        } else {
          console.log(`Password reset email sent to taxi@frades.be for ${emailLower}`);
        }
      } catch (emailError) {
        console.error('Email error:', emailError);
      }
    } else {
      console.warn('RESEND_API_KEY not configured, email not sent');
    }

    // Log the action
    await supabaseAdmin.from('admin_activity_log').insert({
      admin_user_id: user.id,
      action: 'frades_password_reset',
      entity_type: 'driver',
      entity_id: driver?.id || null,
      details: {
        driver_name: driverName,
        driver_email: emailLower,
        notification_sent_to: 'taxi@frades.be',
      }
    }).catch(err => console.error('Failed to log activity:', err));

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'If the email exists, new credentials have been sent to your employer.' 
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Unexpected error:', error);
    return new Response(
      JSON.stringify({ success: false, message: 'Er is een fout opgetreden.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
