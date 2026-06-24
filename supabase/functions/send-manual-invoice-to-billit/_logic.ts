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
