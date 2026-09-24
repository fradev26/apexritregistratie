import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";
import { safeDecrypt, CredentialDecryptError } from "../_shared/crypto.ts";
import { formatKboNumber } from "../_shared/kbo.ts";
import {
  buildVertrekPayload,
  buildAankomstPayload,
  validateChironPayload,
  parseChironResponse,
  serializeChironPayload,
} from "../_shared/chiron-payload.ts";
import {
  sendChironMessage,
  ChironHttpError,
  type ChironOAuthCredentials,
} from "../_shared/chiron-oauth.ts";
import { CHIRON_HTTP_MESSAGES } from "../_shared/chiron-error-codes.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// ============= INPUT SCHEMA (van driver app) =============
// De client stuurt ENKEL rit-identificatie, status, tijdstip en GPS (+ afstand/prijs/
// betaalwijze/contract bij aankomst). Nummerplaat, bestuurderspasnummer, KBO en
// bedrijfsnaam worden server-side opgehaald; eventueel meegestuurde velden worden
// door zod gestript en genegeerd.

const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);

const baseSchema = z.object({
  rideId: z.string().uuid().optional(),
  ritnummer: z.string().min(1).max(50).regex(/^[A-Z0-9\-_]+$/i),
  companyId: z.string().uuid().optional(),
});

const vertrekSchema = baseSchema.extend({
  status: z.literal('vertrek'),
  vertrektijdstip: z.string().min(1),
  vertrekpuntLengtegraad: lng,
  vertrekpuntBreedtegraad: lat,
});

const aankomstSchema = baseSchema.extend({
  status: z.literal('aankomst'),
  aankomsttijdstip: z.string().min(1),
  aankomstpuntLengtegraad: lng,
  aankomstpuntBreedtegraad: lat,
  afstandKm: z.number().min(0).optional(),
  kostprijsEur: z.number().min(0).optional(),
  betaalwijze: z.string().max(20).optional(),
  contractnummer: z.string().max(50).optional(),
  contractant: z.string().max(255).optional(),
  // Offline-replay fallback wanneer de rides-rij (nog) niet bestaat
  vertrektijdstip: z.string().min(1).optional(),
  vertrekpuntLengtegraad: lng.optional(),
  vertrekpuntBreedtegraad: lat.optional(),
});

const requestSchema = z.discriminatedUnion('status', [vertrekSchema, aankomstSchema]);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}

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

  // Echte ritten gaan UITSLUITEND via actieve productie-credentials van het bedrijf.
  const row: any = prod;
  if (!row?.client_id) return null;

  let secret = row.client_secret;
  if (encryptionKey && secret) secret = await safeDecrypt(secret, encryptionKey);

  let pkey = row.jwt_private_key as string | null;
  if (encryptionKey && pkey) pkey = await safeDecrypt(pkey, encryptionKey);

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
      return json({
        error: 'Validation failed',
        details: parsed.error.errors.map((e) => ({ field: e.path.join('.'), message: e.message })),
      }, 400);
    }
    const input = parsed.data;

    // ============= SERVER-SIDE RESOLUTIE =============
    const [{ data: callerDriver }, { data: roleRows }] = await Promise.all([
      supabase.from('drivers').select('id, company_id, bestuurderspasnummer').eq('user_id', userId).maybeSingle(),
      supabase.from('user_roles').select('role, company_id').eq('user_id', userId),
    ]);

    const rideCols = 'id, company_id, driver_id, vehicle_id, start_time, start_lat, start_lng, afstand_km, kostprijs_eur, price_eur, contractnummer, contractant, subregistratie';
    let ride: any = null;
    if (input.rideId) {
      const { data } = await supabase.from('rides').select(rideCols).eq('id', input.rideId).maybeSingle();
      ride = data;
    }
    const companyId: string | null = ride?.company_id ?? input.companyId ?? callerDriver?.company_id ?? null;
    if (!ride && companyId) {
      const { data } = await supabase.from('rides').select(rideCols)
        .eq('company_id', companyId).eq('ritnummer', input.ritnummer).maybeSingle();
      ride = data;
    }
    if (!companyId) {
      return json({ error: 'Bedrijf onbekend', code: 'NO_PRODUCTION_CONNECTION', message: 'Geen bedrijf gekoppeld aan deze gebruiker.' });
    }

    const isAdmin = (roleRows ?? []).some((r: { role: string }) => r.role === 'platform_admin');
    const isManager = (roleRows ?? []).some(
      (r: { role: string; company_id: string | null }) => r.role === 'company_manager' && r.company_id === companyId,
    );
    const isDriver = callerDriver?.company_id === companyId;
    if (!isAdmin && !isManager && !isDriver) return json({ error: 'Forbidden: not a member of this company' }, 403);

    const { data: company } = await supabase
      .from('companies')
      .select('name, kbo_number, exploitatievergunning_nummer, payment_status, requires_payment_method')
      .eq('id', companyId)
      .maybeSingle();

    // Payment gate (ongewijzigd): blokkeer rit-START bij onbetaalde factuur.
    if (input.status === 'vertrek' && company?.requires_payment_method !== false) {
      const ps = company?.payment_status;
      if (ps === 'past_due' || ps === 'failed') {
        return json({
          error: 'Abonnement gepauzeerd wegens onbetaalde factuur',
          code: 'PAYMENT_OVERDUE',
          message: 'Uw laatste factuur is niet betaald. Werk uw betaalmethode bij om ritten te kunnen starten.',
        }, 402);
      }
    }
    // Vergunnings-gate (ongewijzigd): enkel bij vertrek.
    if (input.status === 'vertrek') {
      const ev = company?.exploitatievergunning_nummer;
      if (!ev || String(ev).trim() === '') {
        return json({
          error: 'Exploitatievergunningsnummer ontbreekt',
          code: 'MISSING_EXPLOITATIE',
          message: 'Voeg eerst je exploitatievergunningsnummer toe in Bedrijf-instellingen om ritten te kunnen uitvoeren.',
        }, 422);
      }
    }

    const credentials: ChironOAuthCredentials | null = await getCompanyCredentials(supabase, companyId, encryptionKey);
    const cacheKey = companyId;
    if (!credentials) {
      return json({
        error: 'Geen productiekoppeling met Chiron',
        code: 'NO_PRODUCTION_CONNECTION',
        message: 'Uw bedrijf heeft geen actieve Chiron-productiekoppeling. Ritten kunnen pas starten na een geslaagde testfase.',
      });
    }

    // Voertuig: rides.vehicle_id, anders actieve toewijzing van de chauffeur
    const driverId: string | null = ride?.driver_id ?? callerDriver?.id ?? null;
    let vehicleId: string | null = ride?.vehicle_id ?? null;
    if (!vehicleId && driverId) {
      const { data: asg } = await supabase.from('assignments').select('vehicle_id')
        .eq('driver_id', driverId).eq('is_active', true).maybeSingle();
      vehicleId = asg?.vehicle_id ?? null;
    }
    const [{ data: vehicle }, { data: driver }] = await Promise.all([
      vehicleId
        ? supabase.from('vehicles').select('nummerplaat').eq('id', vehicleId).eq('company_id', companyId).maybeSingle()
        : Promise.resolve({ data: null }),
      driverId
        ? supabase.from('drivers').select('bestuurderspasnummer').eq('id', driverId).eq('company_id', companyId).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const common = {
      ritnummer: input.ritnummer,
      kboNummer: formatKboNumber(company?.kbo_number ?? '') || '',
      bedrijfsnaam: company?.name ?? '',
      nummerplaat: (vehicle as any)?.nummerplaat ?? '',
      bestuurderspasnummer: (driver as any)?.bestuurderspasnummer ?? '',
    };
    const num = (v: unknown) => (v == null ? null : Number(v));

    let payload;
    try {
      if (input.status === 'vertrek') {
        payload = buildVertrekPayload({
          ...common,
          vertrektijdstip: input.vertrektijdstip,
          vertrekLat: input.vertrekpuntBreedtegraad,
          vertrekLng: input.vertrekpuntLengtegraad,
          kostprijsEur: num(ride?.price_eur) ?? num(ride?.kostprijs_eur),
          contractnummer: ride?.contractnummer,
          contractant: ride?.contractant,
          subregistratie: ride?.subregistratie,
        });
      } else {
        const vertrektijdstip = (ride?.start_time as string | undefined) ?? input.vertrektijdstip;
        const vertrekLat = ride?.start_lat ?? input.vertrekpuntBreedtegraad;
        const vertrekLng = ride?.start_lng ?? input.vertrekpuntLengtegraad;
        if (!vertrektijdstip || vertrekLat == null || vertrekLng == null) {
          return json({
            error: 'Vertrekgegevens niet gevonden',
            code: 'DEPARTURE_DATA_MISSING',
            message: 'De vertrekgegevens voor deze rit konden niet worden opgehaald.',
          });
        }
        const afstandKm = input.afstandKm ?? num(ride?.afstand_km);
        const kostprijsEur = input.kostprijsEur ?? num(ride?.kostprijs_eur) ?? num(ride?.price_eur);
        if (afstandKm == null || kostprijsEur == null) {
          return json({
            error: 'Afstand of kostprijs ontbreekt',
            code: 'DISTANCE_OR_PRICE_MISSING',
            message: 'Vul afstand en kostprijs in voordat de rit naar Chiron verstuurd wordt.',
          });
        }
        const clientContract = !!(input.contractnummer || input.contractant);
        payload = buildAankomstPayload({
          ...common,
          vertrektijdstip,
          vertrekLat,
          vertrekLng,
          aankomsttijdstip: input.aankomsttijdstip,
          aankomstLat: input.aankomstpuntBreedtegraad,
          aankomstLng: input.aankomstpuntLengtegraad,
          afstandKm,
          kostprijsEur,
          contractnummer: clientContract ? input.contractnummer : ride?.contractnummer,
          contractant: clientContract ? input.contractant : ride?.contractant,
          subregistratie: clientContract ? null : ride?.subregistratie,
        });
      }
    } catch (buildErr) {
      return json({
        error: buildErr instanceof Error ? buildErr.message : 'Ongeldige ritgegevens',
        code: 'LOCAL_VALIDATION',
        permanent: false,
      });
    }

    // ============= IDEMPOTENCY CHECK =============
    // Als er al een succesvolle call bestaat voor (company_id, ritnummer, direction),
    // retourneer cached success zonder Chiron opnieuw te bellen.
    if (companyId) {
      const { data: prior } = await supabase
        .from('chiron_api_calls')
        .select('response_body, http_status, created_at')
        .eq('company_id', companyId)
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
              : {}),
            success: true,
            state: 'sent',
            idempotent: true,
            originallyProcessedAt: prior.created_at,
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
        );
      }
    }

    // Pre-submit validation — lokaal geweigerd = niets verzonden
    const validation = validateChironPayload(payload);
    if (!validation.valid) {
      return json({
        error: validation.errors.join(' | '),
        code: 'LOCAL_VALIDATION',
        details: validation.issues,
        permanent: false,
      });
    }

    // Send — altijd HTTP 200 terug naar de client met {success, state, ...} zodat de
    // details niet verloren gaan (supabase.functions.invoke verliest de body bij non-2xx).
    const serialized = serializeChironPayload(payload);
    let httpStatus: number;
    let bodyText: string;
    try {
      ({ httpStatus, bodyText } = await sendChironMessage(credentials, cacheKey, serialized));
    } catch (err) {
      if (!(err instanceof ChironHttpError)) throw err;
      const state = err.kind === 'config' ? 'failed_config' : err.kind === 'bug' ? 'failed_bug' : 'failed_transient';
      console.error('[chiron-proxy] HTTP error:', { kind: err.kind, stage: err.stage, httpStatus: err.httpStatus });
      try {
        await supabase.from('chiron_api_calls').insert({
          company_id: companyId,
          ritnummer: input.ritnummer,
          direction: input.status,
          http_status: err.httpStatus ?? 0,
          request_payload: payload as any,
          response_body: { error_kind: err.kind, stage: err.stage, detail: err.detail.slice(0, 500) } as any,
          error_codes: [`HTTP_${err.kind.toUpperCase()}`],
          success: false,
          environment: credentials.environment,
        });
      } catch (logErr) {
        console.error('[chiron-proxy] Audit log failed (non-fatal):', logErr);
      }
      return json({
        success: false,
        state,
        code: `CHIRON_HTTP_${err.kind.toUpperCase()}`,
        error: CHIRON_HTTP_MESSAGES[err.kind],
        errorCodes: [],
        errors: [],
        // Tijdelijke fouten: chauffeur/worker mag opnieuw proberen. Config/bug: niet blind herhalen.
        retryable: err.kind === 'transient',
        permanent: false,
      });
    }
    const result = parseChironResponse(httpStatus, bodyText);

    console.log('[chiron-proxy] Response:', {
      httpStatus,
      state: result.state,
      codes: result.allCodes,
    });

    // Audit log — best-effort, never block the response on log failure
    try {
      let parsedResponse: unknown = bodyText;
      try { parsedResponse = JSON.parse(bodyText); } catch { /* keep text */ }
      await supabase.from('chiron_api_calls').insert({
        company_id: companyId,
        ritnummer: input.ritnummer,
        direction: input.status,
        http_status: httpStatus,
        request_payload: payload as any,
        response_body: typeof parsedResponse === 'string' ? { raw: parsedResponse } : parsedResponse as any,
        error_codes: result.allCodes.length ? result.allCodes : null,
        success: result.success,
        environment: credentials.environment,
      });
    } catch (logErr) {
      console.error('[chiron-proxy] Audit log failed (non-fatal):', logErr);
    }

    const errors = [...result.hardErrors, ...result.warnings].map((e) => ({
      code: e.code,
      type: e.type,
      category: e.category,
      message: e.explanation,
      chironMessage: e.message,
    }));

    // Taak voor de manager: rit markeren zodra Chiron iets anders dan "verzonden" meldt,
    // of bij Syntax-waarschuwingen (verzonden, maar melding).
    if (result.state !== 'sent') {
      const label = result.success ? 'Chiron-waarschuwing' : 'Chiron: corrigeren nodig';
      const detail = errors.map((e) => (e.code ? `${e.code} ${e.message}` : e.message)).join('; ');
      await supabase
        .from('rides')
        .update({
          is_error: !result.success,
          manager_note: `${label} (${input.status}): ${detail || 'onbekende fout'}`,
        })
        .eq('ritnummer', input.ritnummer)
        .eq('company_id', companyId);
    }

    return json({
      success: result.success,
      state: result.state,
      errorCodes: result.errorCodes,
      errors,
      notices: result.notices.map((n) => ({ code: n.code, message: n.explanation })),
      permanent: result.hasPermanentError,
      error: result.success ? undefined : (result.errorMessage ?? 'Chiron heeft het bericht niet aanvaard'),
      httpStatus,
    });
  } catch (error) {
    console.error('[chiron-proxy] Error:', error instanceof Error ? error.message : 'unknown');
    return json({
      success: false,
      state: 'failed_transient',
      code: 'INTERNAL_ERROR',
      error: error instanceof CredentialDecryptError
        ? 'De opgeslagen Chiron-sleutels kunnen niet ontsleuteld worden. Sla de API-gegevens opnieuw op.'
        : 'Interne fout bij het versturen naar Chiron.',
      retryable: !(error instanceof CredentialDecryptError),
      permanent: false,
    }, 200);
  }
});
