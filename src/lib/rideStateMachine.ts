/**
 * Frontend mirror van de DB state machine in `validate_ride_state_transition()`.
 *
 * Houd in sync met de Postgres trigger. Geeft de UI:
 * - voorspelbare validatie vóór de DB-call (snelle feedback)
 * - één bron voor labels, kleuren en beschikbare acties per status
 *
 * Chiron-koppeling (auto):
 * - `started`   → Chiron 'vertrek'
 * - `completed` → Chiron 'aankomst'
 * - andere transities versturen NIETS naar Chiron.
 */

export type RideStatus =
  | "draft"
  | "assigned"
  | "started"
  | "arrived"
  | "completed"
  | "cancelled";

export type PaymentMethod = "cash" | "card" | "contract" | "app";

const TRANSITIONS: Record<RideStatus, RideStatus[]> = {
  draft: ["assigned", "cancelled"],
  assigned: ["started", "cancelled", "draft"],
  started: ["arrived", "completed", "cancelled"],
  arrived: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

/** Mag een rit van `from` naar `to` overgaan? */
export function canTransition(from: RideStatus, to: RideStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

/** Lijst alle geldige volgende statussen. */
export function nextStatuses(from: RideStatus): RideStatus[] {
  return TRANSITIONS[from] ?? [];
}

/** Eindstatus (geen verdere transities mogelijk). */
export function isTerminal(status: RideStatus): boolean {
  return TRANSITIONS[status]?.length === 0;
}

/** Triggert deze transitie een Chiron API-call? */
export function triggersChironCall(
  from: RideStatus,
  to: RideStatus,
): "vertrek" | "aankomst" | null {
  if (to === "started" && from !== "started") return "vertrek";
  if (to === "completed" && from !== "completed") return "aankomst";
  return null;
}

/** UI label per status (NL — i18n via separaat keysysteem). */
export const STATUS_LABELS_NL: Record<RideStatus, string> = {
  draft: "Concept",
  assigned: "Toegewezen",
  started: "Onderweg",
  arrived: "Aangekomen",
  completed: "Voltooid",
  cancelled: "Geannuleerd",
};

/** UI badge variant per status (gebruikt design tokens via shadcn). */
export const STATUS_BADGE_VARIANTS: Record<
  RideStatus,
  "default" | "secondary" | "destructive" | "outline"
> = {
  draft: "outline",
  assigned: "secondary",
  started: "default",
  arrived: "default",
  completed: "secondary",
  cancelled: "destructive",
};

export const PAYMENT_METHOD_LABELS_NL: Record<PaymentMethod, string> = {
  cash: "Cash",
  card: "Kaart",
  contract: "Contract",
  app: "App",
};

/**
 * Validatie vóór status-update. Retourneert error-string of null.
 * Gebruik dit in mutaties (useRideMutation) vóór de Supabase call.
 */
export interface RideTransitionContext {
  driverId?: string | null;
  pickupAddress?: string | null;
  dropoffAddress?: string | null;
  priceEur?: number | null;
  paymentMethod?: PaymentMethod | null;
}

export function validateTransition(
  from: RideStatus,
  to: RideStatus,
  ctx: RideTransitionContext = {},
): string | null {
  if (!canTransition(from, to)) {
    return `Ongeldige overgang: ${STATUS_LABELS_NL[from]} → ${STATUS_LABELS_NL[to]}`;
  }

  if (to === "assigned" && !ctx.driverId) {
    // Pool-model: assigned zonder driver mag, maar alleen als startpunt.
    if (from !== "draft") {
      return "Toewijzing vereist een chauffeur";
    }
  }

  if (to === "started") {
    if (!ctx.driverId) return "Een chauffeur is vereist om te starten";
    if (!ctx.pickupAddress) return "Ophaaladres ontbreekt";
  }

  if (to === "completed") {
    if (ctx.priceEur == null) return "Prijs moet ingevuld zijn voor afronding";
    if (!ctx.paymentMethod) return "Betaalmethode is vereist";
    if (ctx.paymentMethod === "contract" && (ctx.priceEur ?? 0) === 0) {
      // Chiron rule: kostprijs=0 → contract verplicht. Hier signalen we OK
      // (de DB en Chiron-payload validators dwingen dit alsnog af).
    }
  }

  return null;
}
