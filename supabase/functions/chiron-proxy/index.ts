import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";
import { safeDecrypt } from "../_shared/crypto.ts";
import { formatKboNumber } from "../_shared/kbo.ts";
import {
  buildVertrekPayload,
  buildAankomstPayload,
  validateChironPayload,
  parseChironResponse,
} from "../_shared/chiron-payload.ts";
import {
  getChironAccessToken,
  postToChiron,
  type ChironOAuthCredentials,
} from "../_shared/chiron-oauth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// ============= INPUT SCHEMA (van driver app) =============

const baseSchema = z.object({
  status: z.enum(['vertrek', 'aankomst']),
  ritnummer: z.string().min(1).max(50).regex(/^[A-Z0-9\-_]+$/i),
  nummerplaatVoertuig: z.string().min(1).max(15),
  bestuurderspasnummer: z.string().min(1).max(20),
  kboNummerExploitant: z
    .string()
    .min(1)
    .transform((v) => formatKboNumber(v) || v)
    .refine((v) => /^\d{10}$/.test(v), 'KBO-nummer moet 10 cijfers zijn'),
  companyId: z.string().uuid().optional(),
});

const vertrekSchema = baseSchema.extend({
  status: z.literal('vertrek'),
  vertrektijdstip: z.string().min(1),
  vertrekpuntLengtegraad: z.number().min(-180).max(180),
  vertrekpuntBreedtegraad: z.number().min(-90).max(90),
});

const aankomstSchema = baseSchema.extend({
  status: z.literal('aankomst'),
  aankomsttijdstip: z.string().min(1),
  aankomstpuntLengtegraad: z.number().min(-180).max(180),
  aankomstpuntBreedtegraad: z.number().min(-90).max(90),
  // Optional completion fields — when supplied (e.g. offline-sync replay),
  // we use them directly instead of relying solely on the rides DB row.
  afstandKm: z.number().min(0).optional(),
  kostprijsEur: z.number().min(0).optional(),
  contractnummer: z.string().max(50).optional(),
  contractant: z.string().max(255).optional(),
  subregistratie: z.string().max(50).optional(),
  // Optional vertrek-data fallback for offline-sync where the DB row may not exist
  vertrektijdstip: z.string().min(1).optional(),
  vertrekpuntLengtegraad: z.number().min(-180).max(180).optional(),
  vertrekpuntBreedtegraad: z.number().min(-90).max(90).optional(),
});

const requestSchema = z.discriminatedUnion('status', [vertrekSchema, aankomstSchema]);

// ============= CREDENTIAL FETCH =============

async function getCompanyCredentials(
  supabase: ReturnType<typeof createClient>,
  companyId: string,
  encryptionKey: string | undefined,
): Promise<ChironOAuthCredentials | null> {
  // Prefer production
  const { data: prod } = await supabase
    .from('company_api_credentials')
    .select('client_id, client_secret, environment, auth_method, jwt_kid, jwt_private_key')
    .eq('company_id', companyId)
    .eq('provider', 'chiron')
    .eq('is_active', true)
    .eq('environment', 'production')
    .maybeSingle();

  let row: any = prod;
  if (!row) {
    const { data: test } = await supabase
      .from('company_api_credentials')
      .select('client_id, client_secret, environment, auth_method, jwt_kid, jwt_private_key')
      .eq('company_id', companyId)
      .eq('provider', 'chiron')
      .eq('is_active', true)
      .eq('environment', 'test')
      .maybeSingle();
    row = test;
  }
  if (!row?.client_id) return null;

  let secret = row.client_secret;
  if (encryptionKey && secret) secret = (await safeDecrypt(secret, encryptionKey)) || secret;

  let pkey = row.jwt_private_key as string | null;
  if (encryptionKey && pkey) pkey = (await safeDecrypt(pkey, encryptionKey)) || pkey;

  return {
    client_id: row.client_id,
    client_secret: secret,
    environment: row.environment,
    auth_method: row.auth_method ?? 'client_credentials',
    jwt_kid: row.jwt_kid,
    jwt_private_key: pkey,
  };
}

// ============= MAIN =============

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    // ============= AUTH GUARD =============
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const encryptionKey = Deno.env.get('CREDENTIALS_ENCRYPTION_KEY');

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.replace('Bearer ', '');
    const { data: userData, error: userErr } = await userClient.auth.getUser(token);
    if (userErr || !userData?.user) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }
    const userId = userData.user.id;
    const supabase = createClient(supabaseUrl, serviceKey);

    const raw = await req.json();
    const parsed = requestSchema.safeParse(raw);
    if (!parsed.success) {
      return new Response(
        JSON.stringify({
          error: 'Validation failed',
          details: parsed.error.errors.map((e) => ({ field: e.path.join('.'), message: e.message })),
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }
    const input = parsed.data;

    // Verify caller belongs to the target company (driver or manager) or is platform_admin
    if (input.companyId) {
      const [{ data: driverRow }, { data: roleRows }] = await Promise.all([
        supabase.from('drivers').select('company_id').eq('user_id', userId).maybeSingle(),
        supabase.from('user_roles').select('role, company_id').eq('user_id', userId),
      ]);
      const isAdmin = (roleRows ?? []).some((r: { role: string }) => r.role === 'platform_admin');
      const isManagerOfCompany = (roleRows ?? []).some(
        (r: { role: string; company_id: string | null }) =>
          r.role === 'company_manager' && r.company_id === input.companyId,
      );
      const isDriverOfCompany = driverRow?.company_id === input.companyId;
      if (!isAdmin && !isManagerOfCompany && !isDriverOfCompany) {
        return new Response(
          JSON.stringify({ error: 'Forbidden: not a member of this company' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
    }

    // Resolve company info + credentials
    let companyName = 'Onbekend Taxibedrijf';
    let credentials: ChironOAuthCredentials | null = null;
    let cacheKey = 'global';

    if (input.companyId) {
      const { data: company } = await supabase
        .from('companies')
        .select('name, exploitatievergunning_nummer, payment_status, requires_payment_method')
        .eq('id', input.companyId)
        .maybeSingle();
      if (company?.name) companyName = company.name;

      // Payment gate: block ride START when payment is past_due/failed (skip for grandfathered/manual-billing accounts).
      if (input.status === 'vertrek' && company?.requires_payment_method !== false) {
        const ps = company?.payment_status;
        if (ps === 'past_due' || ps === 'failed') {
          return new Response(
            JSON.stringify({
              error: 'Abonnement gepauzeerd wegens onbetaalde factuur',
              code: 'PAYMENT_OVERDUE',
              message:
                'Uw laatste factuur is niet betaald. Werk uw betaalmethode bij om ritten te kunnen starten.',
            }),
            { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
          );
        }
      }


      // Gate: block ride START (vertrek) when exploitatievergunning is missing.
      // Allow aankomst so in-flight rides can always be closed.
      if (input.status === 'vertrek') {
        const ev = company?.exploitatievergunning_nummer;
        if (!ev || String(ev).trim() === '') {
          return new Response(
            JSON.stringify({
              error: 'Exploitatievergunningsnummer ontbreekt',
              code: 'MISSING_EXPLOITATIE',
              message:
                'Voeg eerst je exploitatievergunningsnummer toe in Bedrijf-instellingen om ritten te kunnen uitvoeren.',
            }),
            { status: 422, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
          );
        }
      }

      credentials = await getCompanyCredentials(supabase, input.companyId, encryptionKey);
      if (credentials) cacheKey = input.companyId;
    }

    if (!credentials) {
      const cid = Deno.env.get('CHIRON_CLIENT_ID');
      const cs = Deno.env.get('CHIRON_CLIENT_SECRET');
      if (!cid || !cs) {
        return new Response(
          JSON.stringify({
            error: 'API-koppeling niet ingesteld',
            code: 'NO_API_CONNECTION',
            message: 'Uw bedrijf heeft nog geen Chiron API-koppeling geconfigureerd.',
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
      credentials = {
        client_id: cid,
        client_secret: cs,
        environment: 'test',
        auth_method: 'client_credentials',
      };
    }

    // Build payload
    let payload;
    if (input.status === 'vertrek') {
      payload = buildVertrekPayload({
        ritnummer: input.ritnummer,
        kboNummer: input.kboNummerExploitant,
        bedrijfsnaam: companyName,
        nummerplaat: input.nummerplaatVoertuig,
        bestuurderspasnummer: input.bestuurderspasnummer,
        vertrektijdstip: input.vertrektijdstip,
        vertrekLat: input.vertrekpuntBreedtegraad,
        vertrekLng: input.vertrekpuntLengtegraad,
      });
    } else {
      // Fetch ride from DB if available; payload-supplied values take precedence so
      // offline-sync replays still work when the row is missing.
      let dbRide: any = null;
      if (input.companyId) {
        const { data } = await supabase
          .from('rides')
          .select('start_time, start_lat, start_lng, afstand_km, kostprijs_eur, contractnummer, contractant, subregistratie')
          .eq('ritnummer', input.ritnummer)
          .eq('company_id', input.companyId)
          .maybeSingle();
        dbRide = data;
      }

      const inputAny = input as any;
      const vertrektijdstip = (dbRide?.start_time as string | undefined) ?? inputAny.vertrektijdstip;
      const vertrekLat = dbRide?.start_lat ?? inputAny.vertrekpuntBreedtegraad;
      const vertrekLng = dbRide?.start_lng ?? inputAny.vertrekpuntLengtegraad;

      if (!vertrektijdstip || vertrekLat == null || vertrekLng == null) {
        return new Response(
          JSON.stringify({
            error: 'Vertrekgegevens niet gevonden',
            code: 'DEPARTURE_DATA_MISSING',
            message: 'De vertrekgegevens voor deze rit konden niet worden opgehaald.',
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }

      const afstandKm = inputAny.afstandKm ?? (dbRide?.afstand_km != null ? Number(dbRide.afstand_km) : null);
      const kostprijsEur = inputAny.kostprijsEur ?? (dbRide?.kostprijs_eur != null ? Number(dbRide.kostprijs_eur) : null);

      if (afstandKm == null || kostprijsEur == null) {
        return new Response(
          JSON.stringify({
            error: 'Afstand of kostprijs ontbreekt',
            code: 'DISTANCE_OR_PRICE_MISSING',
            message: 'Vul afstand en kostprijs in voordat de rit naar Chiron verstuurd wordt.',
          }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }

      payload = buildAankomstPayload({
        ritnummer: input.ritnummer,
        kboNummer: input.kboNummerExploitant,
        bedrijfsnaam: companyName,
        nummerplaat: input.nummerplaatVoertuig,
        bestuurderspasnummer: input.bestuurderspasnummer,
        vertrektijdstip,
        vertrekLat,
        vertrekLng,
        aankomsttijdstip: input.aankomsttijdstip,
        aankomstLat: input.aankomstpuntBreedtegraad,
        aankomstLng: input.aankomstpuntLengtegraad,
        afstandKm: Number(afstandKm),
        kostprijsEur: Number(kostprijsEur),
        contractnummer: inputAny.contractnummer ?? dbRide?.contractnummer,
        contractant: inputAny.contractant ?? dbRide?.contractant,
        subregistratie: inputAny.subregistratie ?? dbRide?.subregistratie,
      });
    }

    // ============= IDEMPOTENCY CHECK =============
    // Als er al een succesvolle call bestaat voor (company_id, ritnummer, direction),
    // retourneer cached success zonder Chiron opnieuw te bellen.
    if (input.companyId) {
      const { data: prior } = await supabase
        .from('chiron_api_calls')
        .select('response_body, http_status, created_at')
        .eq('company_id', input.companyId)
        .eq('ritnummer', input.ritnummer)
        .eq('direction', input.status)
        .eq('success', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (prior) {
        console.log('[chiron-proxy] Idempotent hit:', {
          ritnummer: input.ritnummer,
          direction: input.status,
          originalAt: prior.created_at,
        });
        return new Response(
          JSON.stringify({
            ...(typeof prior.response_body === 'object' && prior.response_body !== null
              ? prior.response_body
              : { success: true }),
            idempotent: true,
            originallyProcessedAt: prior.created_at,
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
    }

    // Pre-submit validation
    const validation = validateChironPayload(payload);
    if (!validation.valid) {
      console.error('[chiron-proxy] Pre-submit validation failed:', validation.errors);
      return new Response(
        JSON.stringify({
          error: 'Chiron payload validation failed',
          details: validation.errors,
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Send
    const accessToken = await getChironAccessToken(credentials, cacheKey);
    const { httpStatus, bodyText } = await postToChiron(payload, accessToken, credentials.environment);
    const result = parseChironResponse(httpStatus, bodyText);

    console.log('[chiron-proxy] Response:', {
      httpStatus,
      success: result.success,
      hardErrors: result.errorCodes,
      notices: result.notices.map((n) => n.code),
      permanent: result.hasPermanentError,
    });

    // Audit log — best-effort, never block the response on log failure
    try {
      let parsedResponse: unknown = bodyText;
      try { parsedResponse = JSON.parse(bodyText); } catch { /* keep text */ }
      await supabase.from('chiron_api_calls').insert({
        company_id: input.companyId ?? null,
        ritnummer: input.ritnummer,
        direction: input.status,
        http_status: httpStatus,
        request_payload: payload as any,
        response_body: typeof parsedResponse === 'string' ? { raw: parsedResponse } : parsedResponse as any,
        error_codes: result.errorCodes ?? null,
        // Log als success zodra Chiron de rit heeft geaccepteerd (ook wanneer er
        // enkel Update-notices in fouten[] staan).  Zo werkt de idempotency-cache
        // en zien we niet elke retry als "failure" in de dashboards.
        success: result.success,
        environment: credentials.environment,
      });
    } catch (logErr) {
      console.error('[chiron-proxy] Audit log failed (non-fatal):', logErr);
    }

    if (!result.success) {
      // Mark ride as error op de DB.  Client krijgt permanent-flag mee zodat de
      // rit lokaal kan worden afgesloten zonder retry-lus.
      if (input.companyId) {
        await supabase
          .from('rides')
          .update({
            is_error: true,
            manager_note: `Chiron afgewezen: ${result.errorMessage ?? 'onbekende fout'}`,
          })
          .eq('ritnummer', input.ritnummer)
          .eq('company_id', input.companyId);
      }
      return new Response(
        JSON.stringify({
          error: result.errorMessage ?? 'Chiron API afwijzing',
          errorCodes: result.errorCodes,
          permanent: result.hasPermanentError,
          hardErrors: result.hardErrors,
          notices: result.notices,
          httpStatus,
          chironResponse: result.rawResponse,
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Success (mogelijk met Update-notices).  Notices meegeven voor observability.
    return new Response(
      JSON.stringify({
        ...(typeof result.rawResponse === 'object' && result.rawResponse !== null
          ? result.rawResponse
          : { success: true }),
        notices: result.notices,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    console.error('[chiron-proxy] Error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
