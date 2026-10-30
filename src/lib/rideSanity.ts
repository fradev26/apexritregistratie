/** Waarschuwing: rit korter dan 2 minuten maar meer dan 5 km opgegeven. */
export const QUICK_RIDE_MAX_MS = 2 * 60 * 1000;
export const QUICK_RIDE_MIN_KM = 5;

export function isSuspiciousQuickRide(
  startedAt: string | null | undefined,
  km: number | undefined,
  now: number = Date.now(),
): boolean {
  if (!startedAt || km == null) return false;
  const start = new Date(startedAt).getTime();
  if (!Number.isFinite(start)) return false;
  return now - start < QUICK_RIDE_MAX_MS && km > QUICK_RIDE_MIN_KM;
}
