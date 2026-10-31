export type ArrivalResult = 'completed' | 'corrected' | 'stored_for_manager';

export function validateArrival(start: string | null, timestamp: number, lat: number, lng: number, km: number, now = Date.now()): string | null {
  if (!start || !Number.isFinite(timestamp) || timestamp <= new Date(start).getTime() || timestamp > now) return 'INVALID_TIME';
  if (!Number.isFinite(km) || km < 0) return 'INVALID_DISTANCE';
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return 'INVALID_LOCATION';
  return null;
}