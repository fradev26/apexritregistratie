// Pure helpers extracted from index.ts so they can be unit-tested without
// booting the HTTP server or hitting Billit/Supabase.
//
// The full processManualInvoice() lives in index.ts; these primitives are the
// idempotency-critical pieces. Keeping them pure means we can prove "no double
// Billit order" via fast Deno tests.

export interface ManualInvoiceRow {
  id: string;
  billit_order_id: string | null;
}

export type IdempotencyResult =
  | { kind: "not_found" }
  | { kind: "already_sent"; billit_order_id: string }
  | { kind: "proceed" };

/**
 * Decides whether processManualInvoice should call Billit at all.
 * - Missing row → not_found (no HTTP, no log)
 * - Existing billit_order_id → already_sent (no HTTP, no log, no duplicate order)
 * - Otherwise → proceed
 */
export function checkIdempotency(inv: ManualInvoiceRow | null | undefined): IdempotencyResult {
  if (!inv) return { kind: "not_found" };
  if (inv.billit_order_id && inv.billit_order_id.length > 0) {
    return { kind: "already_sent", billit_order_id: inv.billit_order_id };
  }
  return { kind: "proceed" };
}

/**
 * Extracts a Billit OrderID from any of the documented response shapes.
 * Returns null if the body is not a successful order create response.
 */
export function extractOrderId(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const id = b.OrderID ?? b.OrderId ?? b.id;
  if (typeof id === "string" && id.length > 0) return id;
  if (typeof id === "number") return String(id);
  return null;
}

export type MandateGateResult =
  | { kind: "blocked"; reason: string }
  | { kind: "ok" };

/**
 * SEPA-mandaat gate: invoices marked sepa_direct_debit may not be sent to Billit
 * until the company has an active mandate. Pure function for fast unit testing.
 */
export function checkMandateGate(args: {
  payment_method: string | null | undefined;
  active_mandate_id: string | null | undefined;
}): MandateGateResult {
  if (args.payment_method !== "sepa_direct_debit") return { kind: "ok" };
  if (args.active_mandate_id && args.active_mandate_id.length > 0) return { kind: "ok" };
  return { kind: "blocked", reason: "SEPA-mandaat ontbreekt voor automatische incasso" };
}
