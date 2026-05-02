/**
 * Centrale tijd-utilities voor de hele app (frontend).
 *
 * Regels:
 * - DB timestamps zijn altijd `timestamptz` (UTC) → toonbaar in lokale tijd.
 * - Chiron API verwacht ISO 8601 UTC met seconde-precisie + `Z` suffix.
 * - Voor invoervelden (datetime-local) gebruiken we lokale ISO zonder timezone.
 *
 * Backend mirror: zie `supabase/functions/_shared/chiron-payload.ts#formatChironDateTime`.
 */

/** ISO 8601 UTC voor Chiron: "2026-05-02T11:23:45Z" (geen milliseconden). */
export function formatChironDateTime(input: string | Date): string {
  const date = input instanceof Date ? input : new Date(input);
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid datetime: ${String(input)}`);
  }
  return date.toISOString().slice(0, 19) + "Z";
}

/**
 * Lokale ISO-string geschikt voor `<input type="datetime-local">`.
 * Voorbeeld: "2026-05-02T13:23" (lokale tijd, zonder seconden of timezone).
 */
export function toLocalDateTimeInput(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Converteer een datetime-local input ("2026-05-02T13:23") naar een UTC ISO timestamp
 * voor opslag in de database.
 */
export function fromLocalDateTimeInput(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
}

/** Lokaal weergegeven datum + tijd, kort formaat (voor lijsten). */
export function formatDateTimeShort(
  input: string | Date | null | undefined,
  locale: string = "nl-BE",
): string {
  if (!input) return "—";
  const d = typeof input === "string" ? new Date(input) : input;
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleString(locale, {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Alleen tijd (HH:MM lokaal). */
export function formatTime(input: string | Date | null | undefined, locale: string = "nl-BE"): string {
  if (!input) return "—";
  const d = typeof input === "string" ? new Date(input) : input;
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

/** Volledige datum (lokaal). */
export function formatDate(input: string | Date | null | undefined, locale: string = "nl-BE"): string {
  if (!input) return "—";
  const d = typeof input === "string" ? new Date(input) : input;
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** Duur tussen twee tijden in minuten (afgerond). */
export function durationMinutes(start: string | Date | null, end: string | Date | null): number | null {
  if (!start || !end) return null;
  const s = typeof start === "string" ? new Date(start) : start;
  const e = typeof end === "string" ? new Date(end) : end;
  if (isNaN(s.getTime()) || isNaN(e.getTime())) return null;
  return Math.round((e.getTime() - s.getTime()) / 60000);
}

/** Is timestamp van vandaag (lokale tijd)? */
export function isToday(input: string | Date | null | undefined): boolean {
  if (!input) return false;
  const d = typeof input === "string" ? new Date(input) : input;
  if (isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

/** Is timestamp in de toekomst (vanaf nu)? */
export function isFuture(input: string | Date | null | undefined): boolean {
  if (!input) return false;
  const d = typeof input === "string" ? new Date(input) : input;
  if (isNaN(d.getTime())) return false;
  return d.getTime() > Date.now();
}
