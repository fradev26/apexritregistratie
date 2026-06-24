// SEPA IBAN utilities.
// - normalize(): strip whitespace/punctuation, uppercase
// - format(): groups of 4 (display only)
// - mask(): mask middle digits for display
// - isValidIban(): structural + mod-97 checksum

export const SEPA_COUNTRIES = new Set([
  "AT","BE","BG","CH","CY","CZ","DE","DK","EE","ES","FI","FR","GB","GI","GR",
  "HR","HU","IE","IS","IT","LI","LT","LU","LV","MC","MT","NL","NO","PL","PT",
  "RO","SE","SI","SK","SM","VA",
]);

// Country → IBAN length (subset covering all SEPA countries)
const IBAN_LENGTHS: Record<string, number> = {
  AT: 20, BE: 16, BG: 22, CH: 21, CY: 28, CZ: 24, DE: 22, DK: 18, EE: 20,
  ES: 24, FI: 18, FR: 27, GB: 22, GI: 23, GR: 27, HR: 21, HU: 28, IE: 22,
  IS: 26, IT: 27, LI: 21, LT: 20, LU: 20, LV: 21, MC: 27, MT: 31, NL: 18,
  NO: 15, PL: 28, PT: 25, RO: 24, SE: 24, SI: 19, SK: 24, SM: 27, VA: 22,
};

export function normalizeIban(input: string): string {
  return (input ?? "").replace(/[\s\-._]/g, "").toUpperCase();
}

export function formatIban(input: string): string {
  const v = normalizeIban(input);
  return v.replace(/(.{4})/g, "$1 ").trim();
}

export function maskIban(input: string): string {
  const v = normalizeIban(input);
  if (v.length < 8) return v;
  return `${v.slice(0, 4)} •••• •••• ${v.slice(-4)}`;
}

export function ibanCountry(input: string): string | null {
  const v = normalizeIban(input);
  if (v.length < 2) return null;
  return /^[A-Z]{2}$/.test(v.slice(0, 2)) ? v.slice(0, 2) : null;
}

/** ISO 13616 mod-97 check + per-country length check. */
export function isValidIban(input: string): boolean {
  const v = normalizeIban(input);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(v)) return false;
  const country = v.slice(0, 2);
  const expectedLen = IBAN_LENGTHS[country];
  if (!expectedLen || v.length !== expectedLen) return false;

  // Move first 4 to end, expand letters → numbers (A=10..Z=35)
  const rearranged = v.slice(4) + v.slice(0, 4);
  let expanded = "";
  for (const ch of rearranged) {
    const code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) expanded += String(code - 55);
    else if (code >= 48 && code <= 57) expanded += ch;
    else return false;
  }
  // mod-97 in chunks to stay within safe integer range
  let remainder = 0;
  for (let i = 0; i < expanded.length; i += 7) {
    remainder = Number(String(remainder) + expanded.slice(i, i + 7)) % 97;
  }
  return remainder === 1;
}

export function isSepaCountry(code: string | null | undefined): boolean {
  return !!code && SEPA_COUNTRIES.has(code.toUpperCase());
}
