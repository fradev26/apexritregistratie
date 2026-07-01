/**
 * GPS-tracking + persistente snapshot voor een lopende (started) rit.
 *
 * - Init: laadt bestaand accumulated_km + last_gps uit de DB (zodat de rit
 *   hervat kan worden na sessie-timeout, browser sluiten of logout).
 * - Live: navigator.geolocation.watchPosition, accumuleert km via Haversine
 *   met dezelfde filters als useTripDistance (accuracy, min segment, max speed).
 * - Persist: throttled upsert (elke 30s) van accumulated_km + last_gps_* naar
 *   public.rides, zodat een crash/logout geen kilometers verliest.
 *
 * De rit in de database is de bron van waarheid; deze hook synchroniseert
 * client-state met de DB en herstart automatisch bij reconnect.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const ACCURACY_THRESHOLD_M = 50;
const MIN_SEGMENT_M = 5;
const MAX_SPEED_KMH = 200;
const SNAPSHOT_INTERVAL_MS = 30_000;

interface TrackedPosition {
  latitude: number;
  longitude: number;
  timestamp: number;
}

function haversineMeters(a: TrackedPosition, b: TrackedPosition): number {
  const R = 6371000;
  const toRad = (deg: number) => deg * (Math.PI / 180);
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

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
  const [cumulativeKm, setCumulativeKm] = useState<number>(
    initialAccumulatedKm ?? 0,
  );
  const cumulativeMetersRef = useRef<number>((initialAccumulatedKm ?? 0) * 1000);
  const lastPositionRef = useRef<TrackedPosition | null>(
    initialLastGps?.lat != null && initialLastGps?.lng != null
      ? {
          latitude: initialLastGps.lat,
          longitude: initialLastGps.lng,
          timestamp: Date.now(),
        }
      : null,
  );
  const watchIdRef = useRef<number | null>(null);
  const snapshotTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const dirtyRef = useRef(false);

  const flushSnapshot = useCallback(async () => {
    if (!rideId || !dirtyRef.current) return;
    const last = lastPositionRef.current;
    const km = cumulativeMetersRef.current / 1000;
    dirtyRef.current = false;
    try {
      await supabase
        .from("rides")
        .update({
          accumulated_km: Number(km.toFixed(3)),
          accumulated_km_updated_at: new Date().toISOString(),
          last_gps_lat: last?.latitude ?? null,
          last_gps_lng: last?.longitude ?? null,
          last_gps_at: last ? new Date(last.timestamp).toISOString() : null,
        })
        .eq("id", rideId);
    } catch (err) {
      // Non-fatal: keep the local counter; will retry on next tick
      dirtyRef.current = true;
      console.warn("[useActiveTripTracking] snapshot flush failed", err);
    }
  }, [rideId]);

  useEffect(() => {
    if (!enabled || !rideId || typeof navigator === "undefined" || !navigator.geolocation) {
      return;
    }

    // Ensure state matches props on (re)start
    cumulativeMetersRef.current = (initialAccumulatedKm ?? 0) * 1000;
    setCumulativeKm(initialAccumulatedKm ?? 0);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const accuracy = position.coords.accuracy ?? Number.POSITIVE_INFINITY;
        if (accuracy > ACCURACY_THRESHOLD_M) return;

        const next: TrackedPosition = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          timestamp: position.timestamp,
        };

        const prev = lastPositionRef.current;
        if (!prev) {
          lastPositionRef.current = next;
          dirtyRef.current = true;
          return;
        }

        const segmentMeters = haversineMeters(prev, next);
        if (segmentMeters < MIN_SEGMENT_M) return;

        const dtSeconds = Math.max((next.timestamp - prev.timestamp) / 1000, 0.001);
        const speedKmh = (segmentMeters / 1000) / (dtSeconds / 3600);
        if (speedKmh > MAX_SPEED_KMH) return;

        cumulativeMetersRef.current += segmentMeters;
        lastPositionRef.current = next;
        dirtyRef.current = true;
        setCumulativeKm(cumulativeMetersRef.current / 1000);
      },
      (err) => console.warn("[useActiveTripTracking] watchPosition error", err.code),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 },
    );

    // Periodic snapshot to DB
    snapshotTimerRef.current = setInterval(() => {
      void flushSnapshot();
    }, SNAPSHOT_INTERVAL_MS);

    // Snapshot on tab hidden / page unload (best-effort)
    const onVisibility = () => {
      if (document.visibilityState === "hidden") void flushSnapshot();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeunload", flushSnapshot);

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      if (snapshotTimerRef.current) {
        clearInterval(snapshotTimerRef.current);
        snapshotTimerRef.current = null;
      }
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeunload", flushSnapshot);
      // Final flush on unmount
      void flushSnapshot();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, rideId, flushSnapshot]);

  return { cumulativeKm };
}
