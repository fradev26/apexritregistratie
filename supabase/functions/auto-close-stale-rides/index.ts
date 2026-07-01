// Auto-close stale rides — server-side cron endpoint.
// Selects rides stuck in `started`/`arrived` beyond the timeout / abandoned
// thresholds, claims them atomically via a conditional UPDATE, and closes them
// through the same Chiron aankomst flow used by the normal completion path.
//
// Idempotent on multiple levels:
//   1. Claim-UPDATE only matches when auto_close_reason IS NULL and the ride
//      is still in an active state — a concurrent manual STOP wins.
//   2. Chiron audit cache (chiron_api_calls) short-circuits duplicate MOW POSTs.
//   3. UNIQUE (ride_id, reason) on ride_auto_close_audit blocks duplicate rows.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { safeDecrypt } from "../_shared/crypto.ts";
import { formatKboNumber } from "../_shared/kbo.ts";
import {
  buildAankomstPayload,
  parseChironResponse,
  validateChironPayload,
} from "../_shared/chiron-payload.ts";
import {
  getChironAccessToken,
  postToChiron,
  type ChironOAuthCredentials,
} from "../_shared/chiron-oauth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const TIMEOUT_HOURS = Number(Deno.env.get("AUTO_CLOSE_TIMEOUT_HOURS") ?? "24");
const ABANDONED_HOURS = Number(Deno.env.get("AUTO_CLOSE_ABANDONED_HOURS") ?? "2");
const MIN_ACTIVE_MINUTES = Number(Deno.env.get("AUTO_CLOSE_MIN_ACTIVE_MIN") ?? "30");
const RETRY_WINDOW_HOURS = 6;
const BATCH_LIMIT = 100;

type Reason = "auto_completed_timeout" | "auto_completed_abandoned";

interface Candidate {
  id: string;
  ritnummer: string;
  company_id: string;
  start_time: string | null;
  start_lat: number | null;
  start_lng: number | null;
  last_gps_lat: number | null;
  last_gps_lng: number | null;
  last_gps_at: string | null;
  accumulated_km: number | null;
  afstand_km: number | null;
  kostprijs_eur: number | null;
  contractnummer: string | null;
  contractant: string | null;
  subregistratie: string | null;
  reason: Reason;
  drivers: { bestuurderspasnummer: string | null } | null;
  vehicles: { nummerplaat: string | null } | null;
}

async function getCompanyCredentials(
  supabase: ReturnType<typeof createClient>,
  companyId: string,
  encryptionKey: string | undefined,
): Promise<ChironOAuthCredentials | null> {
  for (const env of ["production", "test"] as const) {
    const { data } = await supabase
      .from("company_api_credentials")
      .select("client_id, client_secret, environment, auth_method, jwt_kid, jwt_private_key")
      .eq("company_id", companyId)
      .eq("provider", "chiron")
      .eq("is_active", true)
      .eq("environment", env)
      .maybeSingle();
    if (!data?.client_id) continue;

    let secret = (data as any).client_secret as string | null;
    if (encryptionKey && secret) secret = (await safeDecrypt(secret, encryptionKey)) || secret;
    let pkey = (data as any).jwt_private_key as string | null;
    if (encryptionKey && pkey) pkey = (await safeDecrypt(pkey, encryptionKey)) || pkey;

    return {
      client_id: (data as any).client_id,
      client_secret: secret,
      environment: (data as any).environment,
      auth_method: (data as any).auth_method ?? "client_credentials",
      jwt_kid: (data as any).jwt_kid,
      jwt_private_key: pkey,
    };
  }
  return null;
}

async function claim(
  supabase: ReturnType<typeof createClient>,
  rideId: string,
  reason: Reason,
): Promise<boolean> {
  // Idempotent claim: only newly-set auto_close_reason wins. If the ride was
  // manually completed in the meantime, ride_status != started/arrived and 0
  // rows update.
  const { data, error } = await supabase
    .from("rides")
    .update({
      auto_close_reason: reason,
      auto_closed_at: new Date().toISOString(),
      chiron_retry_until: new Date(Date.now() + RETRY_WINDOW_HOURS * 3600_000).toISOString(),
    })
    .eq("id", rideId)
    .is("auto_close_reason", null)
    .in("ride_status", ["started", "arrived"])
    .select("id")
    .maybeSingle();
  if (error) {
    console.error("[auto-close] claim failed", rideId, error.message);
    return false;
  }
  return !!data;
}

async function processRide(
  supabase: ReturnType<typeof createClient>,
  encryptionKey: string | undefined,
  c: Candidate,
): Promise<"closed" | "chiron_failed" | "skipped"> {
  // 1) Chiron idempotency cache — if aankomst already succeeded, treat as done.
  const { data: prior } = await supabase
    .from("chiron_api_calls")
    .select("id")
    .eq("company_id", c.company_id)
    .eq("ritnummer", c.ritnummer)
    .eq("direction", "aankomst")
    .eq("success", true)
    .limit(1)
    .maybeSingle();

  const { data: company } = await supabase
    .from("companies")
    .select("name, kbo_number")
    .eq("id", c.company_id)
    .maybeSingle();

  const kbo = formatKboNumber(company?.kbo_number ?? "") || (company?.kbo_number ?? "");
  const bedrijfsnaam = company?.name || "Onbekend Taxibedrijf";
  const nummerplaat = c.vehicles?.nummerplaat ?? "";
  const bestuurderspasnummer = c.drivers?.bestuurderspasnummer ?? "";

  const now = new Date();
  const endLat = c.last_gps_lat ?? c.start_lat ?? 0;
  const endLng = c.last_gps_lng ?? c.start_lng ?? 0;
  const accumulated = c.accumulated_km != null ? Number(c.accumulated_km) : null;
  const afstandKm = accumulated ?? (c.afstand_km != null ? Number(c.afstand_km) : 0);
  const kostprijsEur = c.kostprijs_eur != null ? Number(c.kostprijs_eur) : 0;

  let chironSuccess = false;
  let chironError: string | null = null;
  let payload: unknown = null;

  if (prior) {
    console.log("[auto-close] Chiron idempotent hit", c.ritnummer);
    chironSuccess = true;
  } else if (!kbo || !nummerplaat || !bestuurderspasnummer || !c.start_time) {
    chironError = "Ontbrekende basisgegevens (KBO/nummerplaat/pasnummer/vertrektijd)";
  } else {
    const credentials = await getCompanyCredentials(supabase, c.company_id, encryptionKey);
    if (!credentials) {
      chironError = "Geen actieve Chiron-credentials gevonden";
    } else {
      try {
        payload = buildAankomstPayload({
          ritnummer: c.ritnummer,
          kboNummer: kbo,
          bedrijfsnaam,
          nummerplaat,
          bestuurderspasnummer,
          vertrektijdstip: c.start_time,
          vertrekLat: c.start_lat ?? endLat,
          vertrekLng: c.start_lng ?? endLng,
          aankomsttijdstip: now.toISOString(),
          aankomstLat: endLat,
          aankomstLng: endLng,
          afstandKm,
          kostprijsEur,
          contractnummer: c.contractnummer,
          contractant: c.contractant,
          subregistratie: c.subregistratie,
        });

        const validation = validateChironPayload(payload as any);
        if (!validation.valid) {
          chironError = "Payload-validatie faalde: " + validation.errors.join("; ");
        } else {
          const accessToken = await getChironAccessToken(credentials, c.company_id);
          const { httpStatus, bodyText } = await postToChiron(
            payload,
            accessToken,
            credentials.environment,
          );
          const parsed = parseChironResponse(httpStatus, bodyText);

          // Best-effort audit log (mirror chiron-proxy behaviour).
          try {
            let parsedBody: unknown = bodyText;
            try { parsedBody = JSON.parse(bodyText); } catch { /* keep text */ }
            await supabase.from("chiron_api_calls").insert({
              company_id: c.company_id,
              ritnummer: c.ritnummer,
              direction: "aankomst",
              http_status: httpStatus,
              request_payload: payload as any,
              response_body: typeof parsedBody === "string" ? { raw: parsedBody } : (parsedBody as any),
              error_codes: parsed.errorCodes ?? null,
              success: parsed.success,
              environment: credentials.environment,
            });
          } catch (logErr) {
            console.error("[auto-close] chiron_api_calls log failed", logErr);
          }

          chironSuccess = parsed.success;
          if (!parsed.success) chironError = parsed.errorMessage ?? `HTTP ${httpStatus}`;
        }
      } catch (err) {
        chironError = err instanceof Error ? err.message : "Onbekende fout bij Chiron-call";
      }
    }
  }

  // 2) Persist final state — mirrors useRideActions.complete when Chiron succeeded.
  const reasonLabel = c.reason === "auto_completed_timeout" ? "timeout" : "abandoned";
  const notePrefix = `[auto-close: ${reasonLabel}]`;
  if (chironSuccess) {
    const { error: updErr } = await supabase
      .from("rides")
      .update({
        ride_status: "completed",
        chiron_status: "aankomst",
        end_time: now.toISOString(),
        completed_at: now.toISOString(),
        end_lat: endLat,
        end_lng: endLng,
        afstand_km: afstandKm > 0 ? afstandKm : null,
        manager_note: notePrefix + " Automatisch afgesloten door systeem.",
        is_error: false,
        chiron_retry_until: null,
      })
      .eq("id", c.id);
    if (updErr) console.error("[auto-close] ride update failed", c.id, updErr.message);
  } else {
    // Chiron faalde: markeer als fout maar behoud auto_close_reason zodat
    // re-tries binnen het retry-venster hetzelfde pad volgen.
    const { error: updErr } = await supabase
      .from("rides")
      .update({
        is_error: true,
        manager_note: `${notePrefix} Chiron-afsluiting mislukt: ${chironError ?? "onbekend"}`,
      })
      .eq("id", c.id);
    if (updErr) console.error("[auto-close] ride error-mark failed", c.id, updErr.message);
  }

  // 3) Append audit row (idempotent via UNIQUE).
  const { error: auditErr } = await supabase
    .from("ride_auto_close_audit")
    .insert({
      ride_id: c.id,
      company_id: c.company_id,
      ritnummer: c.ritnummer,
      reason: c.reason,
      closed_at: now.toISOString(),
      chiron_success: chironSuccess,
      chiron_error: chironError,
      end_lat: endLat || null,
      end_lng: endLng || null,
      accumulated_km: accumulated,
      original_start_time: c.start_time,
      payload: (payload ?? null) as any,
    });
  if (auditErr && !auditErr.message?.includes("duplicate key")) {
    console.error("[auto-close] audit insert failed", c.id, auditErr.message);
  }

  return chironSuccess ? "closed" : "chiron_failed";
}

async function fetchCandidates(
  supabase: ReturnType<typeof createClient>,
): Promise<Candidate[]> {
  const nowIso = new Date().toISOString();
  const timeoutBefore = new Date(Date.now() - TIMEOUT_HOURS * 3600_000).toISOString();
  const abandonedBefore = new Date(Date.now() - ABANDONED_HOURS * 3600_000).toISOString();
  const minActiveBefore = new Date(Date.now() - MIN_ACTIVE_MINUTES * 60_000).toISOString();
  const RIDE_SELECT = `
    id, ritnummer, company_id, start_time, start_lat, start_lng,
    last_gps_lat, last_gps_lng, last_gps_at,
    accumulated_km, afstand_km, kostprijs_eur,
    contractnummer, contractant, subregistratie,
    ride_status, auto_close_reason, chiron_status, is_error, chiron_retry_until,
    drivers:driver_id ( bestuurderspasnummer ),
    vehicles:vehicle_id ( nummerplaat )
  `;

  // Fresh candidates (auto_close_reason IS NULL) — timeout OR abandoned.
  const { data: fresh, error: freshErr } = await supabase
    .from("rides")
    .select(RIDE_SELECT)
    .is("auto_close_reason", null)
    .in("ride_status", ["started", "arrived"])
    .lt("start_time", minActiveBefore)
    .order("start_time", { ascending: true })
    .limit(BATCH_LIMIT);
  if (freshErr) throw freshErr;

  const out: Candidate[] = [];
  for (const r of (fresh ?? []) as any[]) {
    const startTime = r.start_time as string | null;
    if (!startTime) continue;
    const lastActivity = (r.last_gps_at as string | null) ?? startTime;
    if (startTime < timeoutBefore) {
      out.push({ ...(r as Candidate), reason: "auto_completed_timeout" });
    } else if (lastActivity < abandonedBefore) {
      out.push({ ...(r as Candidate), reason: "auto_completed_abandoned" });
    }
  }

  // Retry candidates: previously claimed but Chiron never confirmed, still
  // within retry window and not manually resolved.
  const { data: retry, error: retryErr } = await supabase
    .from("rides")
    .select(RIDE_SELECT)
    .not("auto_close_reason", "is", null)
    .neq("chiron_status", "aankomst")
    .gt("chiron_retry_until", nowIso)
    .order("auto_closed_at", { ascending: true })
    .limit(BATCH_LIMIT);
  if (retryErr) throw retryErr;
  for (const r of (retry ?? []) as any[]) {
    out.push({ ...(r as Candidate), reason: r.auto_close_reason as Reason });
  }
  return out;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  // The endpoint is idempotent and only performs auto-close on stale rides
  // that match strict criteria. Extra defense in depth: require the anon
  // apikey header (pg_cron sends it) to reject drive-by callers.
  const apikey = req.headers.get("apikey") ?? req.headers.get("x-supabase-anon-key");
  if (!apikey) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const encryptionKey = Deno.env.get("CREDENTIALS_ENCRYPTION_KEY");
  const supabase = createClient(supabaseUrl, serviceKey);

  const summary = {
    processed: 0,
    timeout_closed: 0,
    abandoned_closed: 0,
    chiron_failed: 0,
    skipped: 0,
    retries: 0,
  };

  try {
    const candidates = await fetchCandidates(supabase);
    console.log(`[auto-close] ${candidates.length} candidate(s) selected`);

    for (const c of candidates) {
      const alreadyClaimed = !!(c as any).auto_close_reason;
      const claimed = alreadyClaimed ? true : await claim(supabase, c.id, c.reason);
      if (!claimed) {
        summary.skipped += 1;
        continue;
      }
      if (alreadyClaimed) summary.retries += 1;

      const outcome = await processRide(supabase, encryptionKey, c);
      summary.processed += 1;
      if (outcome === "closed") {
        if (c.reason === "auto_completed_timeout") summary.timeout_closed += 1;
        else summary.abandoned_closed += 1;
      } else if (outcome === "chiron_failed") {
        summary.chiron_failed += 1;
      }
    }

    return new Response(JSON.stringify({ ok: true, ...summary }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[auto-close] fatal error", err);
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : "Unknown error",
        summary,
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
