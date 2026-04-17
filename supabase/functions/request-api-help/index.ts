import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.0';
import { z } from 'https://esm.sh/zod@3.23.8';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const BodySchema = z.object({
  reason: z.string().trim().max(2000).optional(),
  contact_phone: z.string().trim().max(50).optional(),
  preferred_contact_method: z.enum(['email', 'phone']).default('email'),
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const user = userData.user;

    const body = await req.json();
    const parsed = BodySchema.safeParse(body);
    if (!parsed.success) {
      return new Response(
        JSON.stringify({ error: parsed.error.flatten().fieldErrors }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const admin = createClient(supabaseUrl, serviceKey);

    // Get company info via user_roles
    const { data: roleRow } = await admin
      .from('user_roles')
      .select('company_id')
      .eq('user_id', user.id)
      .maybeSingle();

    const companyId = roleRow?.company_id;
    if (!companyId) {
      return new Response(JSON.stringify({ error: 'No company found for user' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check for existing active request
    const { data: existing } = await admin
      .from('api_setup_requests')
      .select('id, status')
      .eq('company_id', companyId)
      .in('status', ['pending', 'in_progress'])
      .maybeSingle();

    if (existing) {
      return new Response(
        JSON.stringify({ error: 'active_request_exists', request: existing }),
        { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: company } = await admin
      .from('companies')
      .select('name, contact_email, contact_phone, kbo_number')
      .eq('id', companyId)
      .maybeSingle();

    const { data: inserted, error: insertErr } = await admin
      .from('api_setup_requests')
      .insert({
        company_id: companyId,
        requested_by: user.id,
        reason: parsed.data.reason || null,
        contact_phone: parsed.data.contact_phone || company?.contact_phone || null,
        preferred_contact_method: parsed.data.preferred_contact_method,
      })
      .select()
      .single();

    if (insertErr) throw insertErr;

    // Notify admin via transactional email queue (best-effort)
    const adminEmail = Deno.env.get('ADMIN_NOTIFICATION_EMAIL');
    if (adminEmail) {
      try {
        await admin.functions.invoke('send-transactional-email', {
          body: {
            to: adminEmail,
            subject: `[APEX] API-hulp aangevraagd door ${company?.name ?? 'onbekend bedrijf'}`,
            html: `
              <h2>Nieuwe API-hulpaanvraag</h2>
              <p><strong>Bedrijf:</strong> ${company?.name ?? '-'} (KBO ${company?.kbo_number ?? '-'})</p>
              <p><strong>Contact:</strong> ${company?.contact_email ?? '-'}</p>
              <p><strong>Telefoon:</strong> ${parsed.data.contact_phone || company?.contact_phone || '-'}</p>
              <p><strong>Voorkeur:</strong> ${parsed.data.preferred_contact_method}</p>
              <p><strong>Reden:</strong><br/>${(parsed.data.reason || '(geen toelichting)').replace(/\n/g, '<br/>')}</p>
              <p>Open admin dashboard om dit verzoek te behandelen.</p>
            `,
          },
        });
      } catch (e) {
        console.error('admin notify failed', e);
      }
    }

    // Confirmation to customer (best-effort)
    if (company?.contact_email) {
      try {
        await admin.functions.invoke('send-transactional-email', {
          body: {
            to: company.contact_email,
            subject: 'Uw API-hulpaanvraag is ontvangen',
            html: `
              <h2>Bedankt — wij nemen contact op</h2>
              <p>Wij hebben uw aanvraag voor hulp bij de Chiron API-koppeling goed ontvangen.</p>
              <p>Een medewerker neemt binnen 1 werkdag contact met u op via ${parsed.data.preferred_contact_method === 'phone' ? 'telefoon' : 'e-mail'}.</p>
              <p>U hoeft verder niets te doen.</p>
            `,
          },
        });
      } catch (e) {
        console.error('customer confirm failed', e);
      }
    }

    return new Response(JSON.stringify({ success: true, request: inserted }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('request-api-help error', err);
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
