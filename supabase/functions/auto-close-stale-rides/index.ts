// Auto-close stale rides — cron endpoint (x-cron-secret).
// Fase 4: verstuurt NIET meer rechtstreeks naar Chiron. Per kandidaat roept het de
// RPC auto_complete_ride aan (service role):
//   - prijs, afstand en eindpunt bekend → rit afgerond + aankomst in chiron_outbox
//     (zelfde pad als complete_ride), daarna één realtime verzendpoging.
//   - iets ontbreekt → rit blijft open, manager krijgt de taak "rit zonder aankomst"
//     met deadline vertrektijdstip + 5 dagen. Nooit fictieve prijs of 0,0-coördinaten.
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { requireCronSecret } from "../_shared/auth.ts";
import { claimAndProcess } from "../_shared/chiron-outbox.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const TIMEOUT_HOURS = Number(Deno.env.get("AUTO_CLOSE_TIMEOUT_HOURS") ?? "24");
const ABANDONED_HOURS = Number(Deno.env.get("AUTO_CLOSE_ABANDONED_HOURS") ?? "2");
const MIN_ACTIVE_MINUTES = Number(Deno.env.get("AUTO_CLOSE_MIN_ACTIVE_MIN") ?? "30");
const BATCH_LIMIT = 100;

export type Reason = "auto_completed_timeout" | "auto_completed_abandoned";

/** Puur: bepaal de reden (of null) voor een actieve rit. */
export function classifyStale(
  r: { start_time: string | null; last_gps_at: string | null },
  now: number,
): Reason | null {
  if (!r.start_time) return null;
  const start = new Date(r.start_time).getTime();
  if (start > now - MIN_ACTIVE_MINUTES * 60_000) return null;
  if (start < now - TIMEOUT_HOURS * 3600_000) return "auto_completed_timeout";
  const last = new Date(r.last_gps_at ?? r.start_time).getTime();
  if (last < now - ABANDONED_HOURS * 3600_000) return "auto_completed_abandoned";
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  // deno-lint-ignore no-explicit-any
  const denied = await requireCronSecret(req, db as any, corsHeaders);
  if (denied) return denied;

  const summary = { processed: 0, queued: 0, manager_tasks: 0, skipped: 0 };
  try {
    const { data, error } = await db.from("rides")
      .select("id, ritnummer, company_id, start_time, last_gps_at, last_gps_lat, last_gps_lng, accumulated_km")
      .is("auto_close_reason", null)
      .in("ride_status", ["started", "arrived"])
      .order("start_time", { ascending: true })
      .limit(BATCH_LIMIT);
    if (error) throw error;
    const now = Date.now();

    for (const r of data ?? []) {
      const reason = classifyStale(r, now);
      if (!reason) continue;
      const { data: res, error: rpcErr } = await db.rpc("auto_complete_ride", { _ride_id: r.id, _reason: reason });
      if (rpcErr) {
        console.error("[auto-close] rpc failed", rpcErr.message);
        continue;
      }
      // deno-lint-ignore no-explicit-any
      const out = res as any;
      if (out?.result === "skipped") { summary.skipped++; continue; }
      summary.processed++;

      let chironSuccess = false;
      let chironError: string | null = null;
      if (out?.result === "queued") {
        summary.queued++;
        if (out.outbox_id && !out.duplicate) {
          const [p] = await claimAndProcess(db, Deno.env.get("CREDENTIALS_ENCRYPTION_KEY"), { id: out.outbox_id, limit: 1 })
            .catch(() => []);
          chironSuccess = !!p?.success;
          chironError = p && !p.success ? p.error ?? p.state : null;
        }
      } else {
        summary.manager_tasks++;
        chironError = `Taak voor manager: ${(out?.missing ?? []).join(", ")}`;
      }

      const { error: auditErr } = await db.from("ride_auto_close_audit").insert({
        ride_id: r.id, company_id: r.company_id, ritnummer: r.ritnummer, reason,
        closed_at: new Date().toISOString(), chiron_success: chironSuccess, chiron_error: chironError,
        end_lat: r.last_gps_lat, end_lng: r.last_gps_lng, accumulated_km: r.accumulated_km,
        original_start_time: r.start_time, payload: null,
      });
      if (auditErr && !auditErr.message?.includes("duplicate key")) {
        console.error("[auto-close] audit insert failed", auditErr.message);
      }
    }
    return new Response(JSON.stringify({ ok: true, ...summary }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[auto-close] fatal", err instanceof Error ? err.message : "unknown");
    return new Response(JSON.stringify({ ok: false, error: "auto-close failed", summary }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
