import { useCallback, useEffect, useRef, useState } from 'react';
import { startLocationWatch, type StopWatch } from '@/lib/location';
import { evaluateFix, type TrackedPosition } from '@/lib/tripDistance';

/**
 * Continuous GPS tracking during an active trip (web: watchPosition,
 * native: background GPS). Filters/Haversine live in lib/tripDistance.
 */
export function useTripDistance() {
  const [cumulativeKm, setCumulativeKm] = useState(0);
  const [isTracking, setIsTracking] = useState(false);
  const stopRef = useRef<StopWatch | null>(null);
  const lastPositionRef = useRef<TrackedPosition | null>(null);
  const cumulativeMetersRef = useRef(0);

  const stop = useCallback(() => {
    stopRef.current?.();
    stopRef.current = null;
    setIsTracking(false);
  }, []);

  const reset = useCallback(() => {
    cumulativeMetersRef.current = 0;
    lastPositionRef.current = null;
    setCumulativeKm(0);
  }, []);

  const start = useCallback(() => {
    if (stopRef.current) return;
    cumulativeMetersRef.current = 0;
    lastPositionRef.current = null;
    setCumulativeKm(0);
    setIsTracking(true);
    stopRef.current = startLocationWatch(
      (fix) => {
        const res = evaluateFix(
          lastPositionRef.current,
          { latitude: fix.lat, longitude: fix.lng, timestamp: fix.timestamp },
          fix.accuracy,
        );
        if (res.kind === 'rejected') return;
        if (res.kind === 'segment') {
          cumulativeMetersRef.current += res.meters;
          setCumulativeKm(cumulativeMetersRef.current / 1000);
        }
        lastPositionRef.current = res.position;
      },
      (code) => console.error('[useTripDistance] location error', code),
    );
  }, []);

  useEffect(() => () => { stopRef.current?.(); }, []);

  return { start, stop, reset, cumulativeKm, isTracking };
}
