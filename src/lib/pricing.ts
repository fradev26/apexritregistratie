/**
 * Centrale prijsberekening voor ritten.
 *
 * Eén bron van waarheid voor alle plekken waar een ritprijs wordt voorgevuld
 * of berekend (driver quick-book, manager booking, completion modal).
 *
 * Formule:
 *   prijs = max(min_price,  start_fee + km × prijs_per_km + min × prijs_per_min)
 *
 * Edge cases:
 * - Negatieve / NaN inputs → geclamped naar 0.
 * - Alle tarieven 0 → 0.00 (gratis ritten blijven mogelijk).
 * - Onvolledige GPS (km of duur 0) → telt enkel het gevulde component.
 * - Altijd afgerond op 2 decimalen.
 */

export interface PricingConfig {
  startFeeEur: number;
  pricePerKm: number;
  pricePerMin: number;
  minPriceEur: number;
}

export const DEFAULT_PRICING: PricingConfig = {
  startFeeEur: 0,
  pricePerKm: 0,
  pricePerMin: 0,
  minPriceEur: 0,
};

const clampNonNeg = (n: number): number =>
  Number.isFinite(n) && n > 0 ? n : 0;

export function calculateRidePrice(
  cfg: PricingConfig,
  distanceKm: number,
  durationMin: number,
): number {
  const km = clampNonNeg(distanceKm);
  const min = clampNonNeg(durationMin);
  const raw =
    clampNonNeg(cfg.startFeeEur) +
    km * clampNonNeg(cfg.pricePerKm) +
    min * clampNonNeg(cfg.pricePerMin);
  const final = Math.max(raw, clampNonNeg(cfg.minPriceEur));
  return Math.round(final * 100) / 100;
}

/**
 * Parse user input ("10,5" of "10.5") naar een number, of null bij leeg.
 * Retourneert NaN bij onleesbare invoer (validatie laag pikt dat op).
 */
export function parseEuroInput(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const normalised = trimmed.replace(",", ".");
  const num = Number(normalised);
  return Number.isFinite(num) ? Math.round(num * 100) / 100 : NaN;
}

/** Formatteer een bedrag (in EUR) op 2 decimalen, locale "nl-BE" stijl. */
export function formatEuro(amount: number): string {
  if (!Number.isFinite(amount)) return "0,00";
  return amount.toFixed(2).replace(".", ",");
}
