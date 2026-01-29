/**
 * Formats and validates Belgian KBO numbers
 * KBO numbers are exactly 10 digits, with optional leading zeros
 */
export function formatKboNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  
  // Remove all non-digit characters (dots, spaces, etc.)
  const digits = raw.replace(/\D/g, '');
  
  if (!digits) return null;
  
  // Pad to 10 digits with leading zeros
  const padded = digits.padStart(10, '0');
  
  // If more than 10 digits, take last 10 (in case of prefix like "BE")
  const formatted = padded.slice(-10);
  
  // Basic validation: must be exactly 10 digits
  if (!/^\d{10}$/.test(formatted)) {
    return null;
  }
  
  return formatted;
}

/**
 * Validates KBO number using modulo 97 check
 * Belgian enterprise numbers use a checksum validation
 */
export function validateKboNumber(kbo: string): boolean {
  const formatted = formatKboNumber(kbo);
  if (!formatted) return false;
  
  // Belgian KBO uses modulo 97 validation
  // The first 8 digits mod 97 should equal 97 minus the last 2 digits
  const base = parseInt(formatted.substring(0, 8), 10);
  const check = parseInt(formatted.substring(8, 10), 10);
  
  return (97 - (base % 97)) === check;
}
