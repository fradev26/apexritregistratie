/**
 * FRADES Pricing Configuration & Calculation Engine
 * Based on the internal FRADES pricing sheet (last updated: 6 februari 2026)
 */

// ============================================================================
// PRICING CONFIGURATION
// ============================================================================

export const PRICING_CONFIG = {
  // Base rates
  basePrice: 5.00,           // €5,00 per ride
  pricePerKm: 0.75,          // €0,75/km
  pricePerMinute: 1.00,      // €1,00/min

  // Surcharges (percentage of subtotal)
  nightSurchargePercent: 0.20,  // +20% (22:00-06:00)
  weekendSurchargePercent: 0.20, // +20% (Saturday-Sunday)
  
  // Peak hour multiplier
  peakHourMultiplier: 1.15,     // x1.15 (7-9h & 17-19h)
  
  // Airport surcharges
  toAirportSurcharge: 20.00,
  fromAirportSurcharge: 10.00,
  
  // Waiting time
  freeWaitingMinutes: 15,
  waitingPricePerMinute: 1.00,
  
  // Zone positioning costs (distance from hub Gent: 51.0543°N, 3.7174°E)
  zones: [
    { maxKm: 20, cost: 0, name: 'Gent & Omgeving' },
    { maxKm: 40, cost: 15, name: 'Ruime Regio' },
    { maxKm: 65, cost: 30, name: 'Lange Afstand' },
    { maxKm: 90, cost: 50, name: 'Extra Lange Afstand' },
  ] as const,
} as const;

// ============================================================================
// TYPES
// ============================================================================

export interface PriceCalculation {
  basePrice: number;
  distanceCost: number;
  timeCost: number;
  subtotal: number;
  nightSurcharge: number;
  weekendSurcharge: number;
  peakHourExtra: number;
  totalPrice: number;
  breakdown: PriceBreakdownItem[];
  appliedSurcharges: {
    isNight: boolean;
    isWeekend: boolean;
    isPeakHour: boolean;
  };
}

export interface PriceBreakdownItem {
  labelKey: string;
  labelParams?: Record<string, string | number>;
  amount: number;
  isSurcharge?: boolean;
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Check if time is during night hours (22:00-06:00)
 */
export function isNightTime(date: Date): boolean {
  const hour = date.getHours();
  return hour >= 22 || hour < 6;
}

/**
 * Check if date is weekend (Saturday or Sunday)
 */
export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6; // 0 = Sunday, 6 = Saturday
}

/**
 * Check if time is during peak hours (7-9h or 17-19h)
 */
export function isPeakHour(date: Date): boolean {
  const hour = date.getHours();
  return (hour >= 7 && hour < 9) || (hour >= 17 && hour < 19);
}

/**
 * Round to 2 decimal places
 */
function round2(num: number): number {
  return Math.round(num * 100) / 100;
}

// ============================================================================
// MAIN CALCULATION FUNCTION
// ============================================================================

/**
 * Calculate ride price based on FRADES pricing sheet
 * 
 * @param distanceKm - Distance in kilometers
 * @param durationMinutes - Duration in minutes
 * @param startTime - Ride start timestamp
 * @param endTime - Ride end timestamp (optional, defaults to now)
 * @returns PriceCalculation object with breakdown
 */
export function calculateRidePrice(
  distanceKm: number,
  durationMinutes: number,
  startTime: Date,
  endTime: Date = new Date()
): PriceCalculation {
  const { basePrice, pricePerKm, pricePerMinute, nightSurchargePercent, weekendSurchargePercent, peakHourMultiplier } = PRICING_CONFIG;
  
  // Base calculations
  const distanceCost = round2(distanceKm * pricePerKm);
  const timeCost = round2(durationMinutes * pricePerMinute);
  const subtotal = round2(basePrice + distanceCost + timeCost);
  
  // Check for surcharges based on start time
  const isNight = isNightTime(startTime);
  const isWeekendRide = isWeekend(startTime);
  const isPeak = isPeakHour(startTime);
  
  // Calculate surcharges
  // Note: Night and weekend are percentage surcharges applied AFTER subtotal
  // Peak hour is a multiplier applied before other surcharges
  
  let adjustedSubtotal = subtotal;
  let peakHourExtra = 0;
  
  // Apply peak hour multiplier first
  if (isPeak) {
    peakHourExtra = round2(subtotal * (peakHourMultiplier - 1));
    adjustedSubtotal = round2(subtotal * peakHourMultiplier);
  }
  
  // Calculate percentage surcharges on the (possibly peak-adjusted) subtotal
  const nightSurcharge = isNight ? round2(adjustedSubtotal * nightSurchargePercent) : 0;
  const weekendSurcharge = isWeekendRide ? round2(adjustedSubtotal * weekendSurchargePercent) : 0;
  
  // Final total
  const totalPrice = round2(adjustedSubtotal + nightSurcharge + weekendSurcharge);
  
  // Build breakdown for UI display
  const breakdown: PriceBreakdownItem[] = [
    {
      labelKey: 'driver.pricing.breakdown.base',
      amount: basePrice,
    },
    {
      labelKey: 'driver.pricing.breakdown.distance',
      labelParams: { km: round2(distanceKm) },
      amount: distanceCost,
    },
    {
      labelKey: 'driver.pricing.breakdown.time',
      labelParams: { min: Math.round(durationMinutes) },
      amount: timeCost,
    },
  ];
  
  // Add surcharges to breakdown if applicable
  if (isPeak) {
    breakdown.push({
      labelKey: 'driver.pricing.breakdown.peakHour',
      amount: peakHourExtra,
      isSurcharge: true,
    });
  }
  
  if (isNight) {
    breakdown.push({
      labelKey: 'driver.pricing.breakdown.night',
      amount: nightSurcharge,
      isSurcharge: true,
    });
  }
  
  if (isWeekendRide) {
    breakdown.push({
      labelKey: 'driver.pricing.breakdown.weekend',
      amount: weekendSurcharge,
      isSurcharge: true,
    });
  }
  
  return {
    basePrice,
    distanceCost,
    timeCost,
    subtotal,
    nightSurcharge,
    weekendSurcharge,
    peakHourExtra,
    totalPrice,
    breakdown,
    appliedSurcharges: {
      isNight,
      isWeekend: isWeekendRide,
      isPeakHour: isPeak,
    },
  };
}

/**
 * Format price for display with Euro symbol and correct decimal separator
 */
export function formatPrice(amount: number, locale: string = 'nl-BE'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Format price as string for input field (comma as decimal separator for European locales)
 */
export function formatPriceForInput(amount: number): string {
  return amount.toFixed(2).replace('.', ',');
}
