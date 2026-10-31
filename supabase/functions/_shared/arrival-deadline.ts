export const ARRIVAL_WINDOW_MS = 5 * 24 * 60 * 60 * 1000;

export function hasArrivalTimeLeft(start: string | null, now = Date.now()): boolean {
  const timestamp = start ? Date.parse(start) : NaN;
  return Number.isFinite(timestamp) && timestamp + ARRIVAL_WINDOW_MS > now;
}

export function notificationWithinDeadline(kind: string, deadline: string | null, now = Date.now()): boolean {
  if (kind !== 'missing_arrival_open' && kind !== 'missing_arrival_due') return true;
  const timestamp = deadline ? Date.parse(deadline) : NaN;
  return Number.isFinite(timestamp) && timestamp > now;
}