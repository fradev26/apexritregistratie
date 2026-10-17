/**
 * GPS-tracking + persistente snapshot voor een lopende (started) rit.
 *
 * - Init: laadt bestaand accumulated_km + last_gps uit de DB (hervatten na
 *   sessie-timeout, browser sluiten of logout).
 * - Live: startLocationWatch (web: watchPosition, native: achtergrond-GPS),
 *   filters/Haversine uit lib/tripDistance.
 * - Persist: web → elke 30s via interval + bij tab verbergen.
 *   native → vanuit de locatie-callback (gethrottled 30s) + bij App pause/resume,
 *   want timers lopen niet betrouwbaar in de iOS-achtergrond.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { startLocationWatch } from "@/lib/location";
import { evaluateFix, type TrackedPosition } from "@/lib/tripDistance";
import { isNative } from "@/lib/native";

const SNAPSHOT_INTERVAL_MS = 30_000;

interface Options {
  rideId: string | null;
  enabled: boolean;
  initialAccumulatedKm?: number | null;
  initialLastGps?: { lat: number | null; lng: number | null } | null;
}

export function useActiveTripTracking({
  rideId,
  enabled,
  initialAccumulatedKm,
  initialLastGps,
}: Options) {
  const [cumulativeKm, setCumulativeKm] = useState<number>(initialAccumulatedKm ?? 0);
  const cumulativeMetersRef = useRef<number>((initialAccumulatedKm ?? 0) * 1000);
  const lastPositionRef = useRef<TrackedPosition | null>(
    initialLastGps?.lat != null && initialLastGps?.lng != null
      ? { latitude: initialLastGps.lat, longitude: initialLastGps.lng, timestamp: Date.now() }
      : null,
  );
  const dirtyRef = useRef(false);
  const lastFlushRef = useRef<number>(Date.now());

  const flushSnapshot = useCallback(async () => {
    if (!rideId || !dirtyRef.current) return;
    const last = lastPositionRef.current;
    const km = cumulativeMetersRef.current / 1000;
    dirtyRef.current = false;
    lastFlushRef.current = Date.now();
    try {
      const { error } = await supabase
        .from("rides")
        .update({
          accumulated_km: Number(km.toFixed(3)),
          accumulated_km_updated_at: new Date().toISOString(),
          last_gps_lat: last?.latitude ?? null,
          last_gps_lng: last?.longitude ?? null,
          last_gps_at: last ? new Date(last.timestamp).toISOString() : null,
        })
        .eq("id", rideId);
      if (error) throw error;
    } catch (err) {
      dirtyRef.current = true;
      console.warn("[useActiveTripTracking] snapshot flush failed", err);
    }
  }, [rideId]);

  useEffect(() => {
    if (!enabled || !rideId) return;
    const native = isNative();

    cumulativeMetersRef.current = (initialAccumulatedKm ?? 0) * 1000;
    setCumulativeKm(initialAccumulatedKm ?? 0);

    const stopWatch = startLocationWatch(
      (fix) => {
        const next: TrackedPosition = { latitude: fix.lat, longitude: fix.lng, timestamp: fix.timestamp };
        const res = evaluateFix(lastPositionRef.current, next, fix.accuracy);
        if (res.kind === "rejected") return;
        if (res.kind === "segment") {
          cumulativeMetersRef.current += res.meters;
          setCumulativeKm(cumulativeMetersRef.current / 1000);
        }
        lastPositionRef.current = res.position;
        dirtyRef.current = true;
        if (native && Date.now() - lastFlushRef.current >= SNAPSHOT_INTERVAL_MS) {
          void flushSnapshot();
        }
      },
      (code) => console.warn("[useActiveTripTracking] location error", code),
    );

    let timer: ReturnType<typeof setInterval> | null = null;
    const cleanups: Array<() => void> = [];

    if (native) {
      let cancelled = false;
      import("@capacitor/app").then(({ App }) => {
        if (cancelled) return;
        const p1 = App.addListener("pause", () => void flushSnapshot());
        const p2 = App.addListener("resume", () => void flushSnapshot());
        cleanups.push(() => { void p1.then((h) => h.remove()); void p2.then((h) => h.remove()); });
      }).catch(() => {});
      cleanups.push(() => { cancelled = true; });
    } else {
      timer = setInterval(() => void flushSnapshot(), SNAPSHOT_INTERVAL_MS);
      const onVisibility = () => {
        if (document.visibilityState === "hidden") void flushSnapshot();
      };
      document.addEventListener("visibilitychange", onVisibility);
      window.addEventListener("beforeunload", flushSnapshot);
      cleanups.push(() => {
        document.removeEventListener("visibilitychange", onVisibility);
        window.removeEventListener("beforeunload", flushSnapshot);
      });
    }

    return () => {
      stopWatch();
      if (timer) clearInterval(timer);
      cleanups.forEach((fn) => fn());
      void flushSnapshot();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, rideId, flushSnapshot]);

  return { cumulativeKm };
}
