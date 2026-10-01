const TIMEOUT_HOURS = Number(Deno.env.get("AUTO_CLOSE_TIMEOUT_HOURS") ?? "24");
const ABANDONED_HOURS = Number(Deno.env.get("AUTO_CLOSE_ABANDONED_HOURS") ?? "2");
const MIN_ACTIVE_MINUTES = Number(Deno.env.get("AUTO_CLOSE_MIN_ACTIVE_MIN") ?? "30");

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

