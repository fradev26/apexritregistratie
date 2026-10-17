import { supabase } from "@/integrations/supabase/client";

export const LOCAL_TRIP_KEY = "apex_active_trip";

export function localActiveTripHint(): boolean {
  try {
    return !!localStorage.getItem(LOCAL_TRIP_KEY);
  } catch {
    return false;
  }
}

/**
 * Does this user have a ride with ride_status started/arrived?
 * DB is the source of truth. Returns null when the user is not a driver
 * (callers decide the fallback). Throws on query errors.
 */
export async function fetchHasActiveTrip(userId: string): Promise<boolean | null> {
  const { data: driverRows, error: dErr } = await supabase
    .from("drivers")
    .select("id")
    .eq("user_id", userId);
  if (dErr) throw dErr;
  const driverIds = (driverRows ?? []).map((d) => d.id);
  if (driverIds.length === 0) return null;
  const { data: activeRides, error } = await supabase
    .from("rides")
    .select("id")
    .in("driver_id", driverIds)
    .in("ride_status", ["started", "arrived"])
    .limit(1);
  if (error) throw error;
  return (activeRides ?? []).length > 0;
}

/** Safe variant: on any doubt (error / not a driver) fall back to the local hint. */
export async function hasActiveTripSafe(userId: string): Promise<boolean> {
  try {
    const res = await fetchHasActiveTrip(userId);
    return res ?? localActiveTripHint();
  } catch {
    return localActiveTripHint() || true; // err on the safe side: never lock/timeout
  }
}
