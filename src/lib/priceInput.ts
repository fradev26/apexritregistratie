/**
 * Robuuste prijsinvoer parser & formatter.
 *
 * Doel: chauffeurs / managers mogen invoeren wat ze willen
 * ("12", "12,5", "12.50", "€ 12,50", "1.234,56") en wij normaliseren
 * naar een schone number met exact 2 decimalen ("12.50").
 *
 * Eén bron van waarheid voor alle prijs-inputs in de app.
 */

export type PriceParseReason = "empty" | "invalid" | "negative" | "tooLarge";

export type PriceParseResult =
  | { ok: true; value: number; formatted: string }
  | { ok: false; reason: PriceParseReason };

const MAX_PRICE = 99_999;

/** Tijdens typen: alleen 0-9 , . toestaan + max 1 leading minus weggelaten. */
export function sanitizePriceWhileTyping(raw: string): string {
  if (!raw) return "";
  // Verwijder alles behalve cijfers en separators.
  return raw.replace(/[^\d.,]/g, "");
}

/** Format een number altijd als "12.50" (punt, 2 decimalen). */
export function formatPrice(n: number): string {
  if (!Number.isFinite(n)) return "";
  return (Math.round(n * 100) / 100).toFixed(2);
}

/**
 * Parse een vrije tekst-invoer naar een geldige prijs.
 *
 * Regels:
 *  - Trim + strip valuta-symbolen (€) en (non-breaking) spaties.
 *  - 0 separators            → integer
 *  - 1 separator (`,` of `.`)→ decimaal
 *  - 2+ separators           → laatste = decimaal, andere = duizendtal
 *                              (bv. "1.234,56" en "1,234.56" → 1234.56)
 *  - Decimaal-deel mag max 2 cijfers hebben (anders "invalid").
 *  - Resultaat afgerond op 2 decimalen om floating drift te vermijden.
 */
export function parsePriceInput(raw: string): PriceParseResult {
  if (raw === undefined || raw === null) return { ok: false, reason: "empty" };

  // Strip valuta + alle whitespace (incl. NBSP).
  const cleaned = String(raw)
    .replace(/[€$£\s\u00A0]/g, "")
    .trim();

  if (cleaned === "") return { ok: false, reason: "empty" };

  // Mag enkel cijfers, komma, punt en optioneel een leading min bevatten.
  if (!/^-?[\d.,]+$/.test(cleaned)) {
    return { ok: false, reason: "invalid" };
  }

  const negative = cleaned.startsWith("-");
  const body = negative ? cleaned.slice(1) : cleaned;

  // Splits op beide separators terwijl we hun positie onthouden.
  const parts = body.split(/[.,]/);

  let normalized: string;

  if (parts.length === 1) {
    normalized = parts[0];
  } else {
    const decimalPart = parts[parts.length - 1];
    const intParts = parts.slice(0, -1);

    // Decimaal-deel: max 2 cijfers, anders is dit waarschijnlijk een typefout
    // zoals "12,5,5" of een derde "duizendtal" achter de komma.
    if (decimalPart.length === 0 || decimalPart.length > 2) {
      return { ok: false, reason: "invalid" };
    }
    // Alle "duizendtal"-blokken behalve het eerste moeten exact 3 cijfers zijn.
    for (let i = 1; i < intParts.length; i++) {
      if (intParts[i].length !== 3) return { ok: false, reason: "invalid" };
    }
    if (intParts[0].length === 0) return { ok: false, reason: "invalid" };

    normalized = intParts.join("") + "." + decimalPart;
  }

  if (normalized === "" || normalized === ".") {
    return { ok: false, reason: "invalid" };
  }

  const num = parseFloat(normalized);
  if (!Number.isFinite(num)) return { ok: false, reason: "invalid" };

  const signed = negative ? -num : num;
  if (signed < 0) return { ok: false, reason: "negative" };
  if (signed > MAX_PRICE) return { ok: false, reason: "tooLarge" };

  const value = Math.round(signed * 100) / 100;
  return { ok: true, value, formatted: formatPrice(value) };
}
