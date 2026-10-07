import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const APP_URL = 'https://apextracker.be';
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

/**
 * Stuurt de chauffeur een herstellink naar het eigen e-mailadres.
 * De manager kiest of ziet geen wachtwoord meer; er wordt niets gemaild,
 * teruggegeven of gelogd dat een wachtwoord bevat.
 */
serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    );

    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Authorization required' }, 401);
    const { data: { user } } = await supabaseAdmin.auth.getUser(authHeader.replace('Bearer ', ''));
    if (!user) return json({ error: 'Invalid token' }, 401);

    // L6: alle rollen ophalen (een gebruiker kan manager én chauffeur zijn)
    const { data: roles } = await supabaseAdmin
      .from('user_roles')
      .select('role, company_id')
      .eq('user_id', user.id);
    const isAdmin = !!roles?.some((r) => r.role === 'platform_admin');
    const managerCompanyIds = new Set(
      (roles ?? []).filter((r) => r.role === 'company_manager' && r.company_id).map((r) => r.company_id as string),
    );
    if (!isAdmin && managerCompanyIds.size === 0) {
      return json({ error: 'Access denied. Only managers can reset driver passwords.' }, 403);
    }

    const { driverId } = await req.json().catch(() => ({}));
    if (!driverId || typeof driverId !== 'string') return json({ error: 'driverId is required' }, 400);

    const { data: driver } = await supabaseAdmin
      .from('drivers')
      .select('id, email, user_id, company_id')
      .eq('id', driverId)
      .maybeSingle();
    if (!driver) return json({ error: 'Driver not found' }, 404);
    if (!isAdmin && !managerCompanyIds.has(driver.company_id)) {
      return json({ error: 'Access denied. Driver does not belong to your company.' }, 403);
    }
    if (!driver.user_id || !driver.email) {
      return json({ error: 'Driver does not have login credentials yet. Use Generate Credentials instead.' }, 400);
    }

    const { error: resetError } = await supabaseAdmin.auth.resetPasswordForEmail(driver.email, {
      redirectTo: `${APP_URL}/reset-password`,
    });
    if (resetError) {
      console.error('update-driver-password: reset link failed');
      return json({ error: 'Herstellink kon niet verstuurd worden.' }, 502);
    }

    await supabaseAdmin.from('admin_activity_log').insert({
      admin_user_id: user.id,
      action: 'send_driver_password_reset_link',
      entity_type: 'driver',
      entity_id: driverId,
      details: {},
    });

    return json({ success: true, emailSent: true });
  } catch (_error) {
    console.error('update-driver-password: unexpected error');
    return json({ error: 'Internal server error' }, 500);
  }
});
