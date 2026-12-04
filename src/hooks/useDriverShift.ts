/**
 * Dienst (shift) van de chauffeur met kilometerstand bij begin en einde
 * (art. 34 Besluit exploitatievoorwaarden IBP — dienststaat).
 * Schrijven loopt alleen via de RPC's driver_start_shift / driver_end_shift.
 */
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface OpenShift {
  id: string;
  started_at: string;
  start_odometer_km: number;
}

export interface ShiftResult {
  ok: boolean;
  reason?: "ODOMETER_BELOW_LAST" | "ODOMETER_BELOW_START" | "ERROR";
  /** Referentiestand bij een te lage kilometerstand. */
  referenceKm?: number;
}

type Position = { latitude: number; longitude: number } | null | undefined;

export function useDriverShift(driverId?: string, enabled = true) {
  const [openShift, setOpenShift] = useState<OpenShift | null>(null);
  const [loading, setLoading] = useState(enabled);

  const refresh = useCallback(async () => {
    if (!enabled || !driverId) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from("driver_shifts")
      .select("id, started_at, start_odometer_km")
      .eq("driver_id", driverId)
      .is("ended_at", null)
      .maybeSingle();
    setOpenShift(data ?? null);
    setLoading(false);
  }, [driverId, enabled]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const call = useCallback(
    async (fn: "driver_start_shift" | "driver_end_shift", odometerKm: number, pos: Position): Promise<ShiftResult> => {
      const { data, error } = await supabase.rpc(fn, {
        _odometer_km: odometerKm,
        ...(pos ? { _lat: pos.latitude, _lng: pos.longitude } : {}),
      });
      if (error) {
        console.error(`[useDriverShift] ${fn} failed`, error);
        return { ok: false, reason: "ERROR" };
      }
      const res = (data ?? {}) as Record<string, unknown>;
      if (res.error === "ODOMETER_BELOW_LAST") return { ok: false, reason: "ODOMETER_BELOW_LAST", referenceKm: Number(res.last_odometer_km) };
      if (res.error === "ODOMETER_BELOW_START") return { ok: false, reason: "ODOMETER_BELOW_START", referenceKm: Number(res.start_odometer_km) };
      await refresh();
      return { ok: true };
    },
    [refresh],
  );

  const startShift = useCallback((km: number, pos: Position) => call("driver_start_shift", km, pos), [call]);
  const endShift = useCallback((km: number, pos: Position) => call("driver_end_shift", km, pos), [call]);

  return { openShift, loading, startShift, endShift, refresh };
}
