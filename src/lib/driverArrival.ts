export type ArrivalResult = 'completed' | 'corrected' | 'stored_for_manager';

export const ARRIVAL_WINDOW_MS = 5 * 24 * 60 * 60 * 1000;

export function arrivalDeadlinePassed(start: string | null, now = Date.now()): boolean {
  const timestamp = start ? Date.parse(start) : NaN;
  return !Number.isFinite(timestamp) || timestamp + ARRIVAL_WINDOW_MS <= now;
}

export function formatArrivalDeadline(deadline: string, language: string): string {
  const locale = language.startsWith('fr') ? 'fr-BE' : language.startsWith('en') ? 'en-GB' : 'nl-BE';
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'Europe/Brussels', weekday: 'short', day: '2-digit', month: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(deadline));
}

export function validateArrival(start: string | null, timestamp: number, lat: number, lng: number, km: number, now = Date.now()): string | null {
  if (!start || !Number.isFinite(timestamp) || timestamp <= new Date(start).getTime() || timestamp > now) return 'INVALID_TIME';
  if (!Number.isFinite(km) || km < 0) return 'INVALID_DISTANCE';
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return 'INVALID_LOCATION';
  return null;
}