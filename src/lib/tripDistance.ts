/**
 * Pure trip-distance accumulation (Haversine + GPS filters).
 * Shared by useActiveTripTracking and useTripDistance.
 */
export const ACCURACY_THRESHOLD_M = 50;
export const MIN_SEGMENT_M = 5;
export const MAX_SPEED_KMH = 200;

export interface TrackedPosition {
  latitude: number;
  longitude: number;
  timestamp: number;
}

export function haversineMeters(a: TrackedPosition, b: TrackedPosition): number {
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

export type FixResult =
  | { kind: "rejected" }
  | { kind: "first"; position: TrackedPosition }
  | { kind: "segment"; position: TrackedPosition; meters: number };

/** Decide what a new GPS fix means relative to the previous accepted fix. */
export function evaluateFix(
  prev: TrackedPosition | null,
  next: TrackedPosition,
  accuracy: number | null | undefined,
): FixResult {
  if ((accuracy ?? Number.POSITIVE_INFINITY) > ACCURACY_THRESHOLD_M) return { kind: "rejected" };
  if (!prev) return { kind: "first", position: next };
  const meters = haversineMeters(prev, next);
  if (meters < MIN_SEGMENT_M) return { kind: "rejected" };
  const dtSeconds = Math.max((next.timestamp - prev.timestamp) / 1000, 0.001);
  const speedKmh = meters / 1000 / (dtSeconds / 3600);
  if (speedKmh > MAX_SPEED_KMH) return { kind: "rejected" };
  return { kind: "segment", position: next, meters };
}
