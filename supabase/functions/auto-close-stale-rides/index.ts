// Auto-close stale rides — cron endpoint (x-cron-secret).
// Verstuurt NOOIT een aankomst naar Chiron. Per kandidaat zet de RPC auto_complete_ride
// enkel een taak "rit zonder aankomst" (deadline vertrek + 5 dagen); de rit blijft open
// zodat de chauffeur of manager hem met echte gegevens afrondt. De manager krijgt een
// mail via monitor-api-health (chiron-notify), de chauffeur een push 'ride_open'.
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { requireCronSecret } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const BATCH_LIMIT = 100;

import { classifyStale } from "./classify.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  // deno-lint-ignore no-explicit-any
  const denied = await requireCronSecret(req, db as any, corsHeaders);
  if (denied) return denied;

  const summary = { processed: 0, manager_tasks: 0, skipped: 0 };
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

      // Nooit een aankomst naar Chiron: enkel een taak voor de manager.
      summary.manager_tasks++;
      const chironSuccess = false;
      const chironError = "Taak voor manager: rit zonder aankomst";
      if (out?.push_job_id) {
        await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/send-driver-push`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}` },
          body: JSON.stringify({ job_id: out.push_job_id }),
        }).then((r) => r.body?.cancel()).catch(() => {});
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
