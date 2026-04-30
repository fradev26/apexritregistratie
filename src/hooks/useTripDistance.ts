import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Continuous GPS tracking during an active trip.
 * Uses navigator.geolocation.watchPosition and accumulates segment distances
 * (Haversine) to produce a realistic estimate of the actual route driven.
 *
 * Filters out:
 *  - low-accuracy fixes (>50 m) → bad GPS signal
 *  - micro-movements (<5 m) → stationary jitter
 *  - impossible jumps (>200 km/h) → GPS glitches
 */

interface TrackedPosition {
  latitude: number;
  longitude: number;
  timestamp: number;
}

const ACCURACY_THRESHOLD_M = 50;
const MIN_SEGMENT_M = 5;
const MAX_SPEED_KMH = 200;

function haversineMeters(a: TrackedPosition, b: TrackedPosition): number {
  const R = 6371000; // meters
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

export function useTripDistance() {
  const [cumulativeKm, setCumulativeKm] = useState(0);
  const [isTracking, setIsTracking] = useState(false);
  const watchIdRef = useRef<number | null>(null);
  const lastPositionRef = useRef<TrackedPosition | null>(null);
  const cumulativeMetersRef = useRef(0);

  const stop = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsTracking(false);
  }, []);

  const reset = useCallback(() => {
    cumulativeMetersRef.current = 0;
    lastPositionRef.current = null;
    setCumulativeKm(0);
  }, []);

  const start = useCallback(() => {
    if (!navigator.geolocation) return;
    // Already running
    if (watchIdRef.current !== null) return;

    cumulativeMetersRef.current = 0;
    lastPositionRef.current = null;
    setCumulativeKm(0);
    setIsTracking(true);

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
          return;
        }

        const segmentMeters = haversineMeters(prev, next);
        if (segmentMeters < MIN_SEGMENT_M) return;

        const dtSeconds = Math.max((next.timestamp - prev.timestamp) / 1000, 0.001);
        const speedKmh = (segmentMeters / 1000) / (dtSeconds / 3600);
        if (speedKmh > MAX_SPEED_KMH) {
          // GPS glitch — skip but keep prev so we don't compound the error
          return;
        }

        cumulativeMetersRef.current += segmentMeters;
        lastPositionRef.current = next;
        setCumulativeKm(cumulativeMetersRef.current / 1000);
      },
      (err) => {
        console.error('[useTripDistance] watchPosition error', err.code);
        // Don't stop tracking — temporary failures (lost signal) are recoverable
      },
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 30000,
      }
    );
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  return { start, stop, reset, cumulativeKm, isTracking };
}
