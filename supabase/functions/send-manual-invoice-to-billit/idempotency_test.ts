// Idempotency tests for send-manual-invoice-to-billit.
//
// We test the pure logic that decides whether Billit gets called at all.
// Combined with the contract that processManualInvoice() returns BEFORE any
// `fetch()` to Billit when checkIdempotency returns "already_sent", this proves
// no duplicate Billit order can be created by retries.
//
// Run via:  supabase functions test send-manual-invoice-to-billit
// or:       deno test --allow-net --allow-env supabase/functions/send-manual-invoice-to-billit

import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { checkIdempotency, extractOrderId } from "./_logic.ts";

Deno.test("idempotency: missing row → not_found, no Billit call", () => {
  assertEquals(checkIdempotency(null), { kind: "not_found" });
  assertEquals(checkIdempotency(undefined), { kind: "not_found" });
});

Deno.test("idempotency: row without billit_order_id → proceed", () => {
  assertEquals(
    checkIdempotency({ id: "inv-1", billit_order_id: null }),
    { kind: "proceed" },
  );
});

Deno.test("idempotency: row with empty billit_order_id → proceed (treat as unsent)", () => {
  assertEquals(
    checkIdempotency({ id: "inv-1", billit_order_id: "" }),
    { kind: "proceed" },
  );
});

Deno.test("idempotency: existing billit_order_id → already_sent, no Billit call", () => {
  const result = checkIdempotency({ id: "inv-1", billit_order_id: "BILLIT-ORDER-42" });
  assertEquals(result, { kind: "already_sent", billit_order_id: "BILLIT-ORDER-42" });
});

Deno.test("idempotency: repeated invocations with same already-sent row never escalate to 'proceed'", () => {
  const row = { id: "inv-1", billit_order_id: "ORDER-XYZ" };
  for (let i = 0; i < 5; i++) {
    const r = checkIdempotency(row);
    assertEquals(r.kind, "already_sent");
  }
});

Deno.test("extractOrderId: handles OrderID, OrderId, id (string and number)", () => {
  assertEquals(extractOrderId({ OrderID: "A" }), "A");
  assertEquals(extractOrderId({ OrderId: "B" }), "B");
  assertEquals(extractOrderId({ id: "C" }), "C");
  assertEquals(extractOrderId({ OrderID: 12345 }), "12345");
});

Deno.test("extractOrderId: returns null for non-order responses", () => {
  assertEquals(extractOrderId(null), null);
  assertEquals(extractOrderId(undefined), null);
  assertEquals(extractOrderId({}), null);
  assertEquals(extractOrderId({ error: "boom" }), null);
  assertEquals(extractOrderId("string"), null);
});

// ----- Behavioural simulation -------------------------------------------------
// Simulates the retry loop: an admin clicking "Verstuur naar Peppol" multiple
// times on an already-sent invoice. The fetch counter MUST stay at 0.

Deno.test("simulation: 10 retries on already-sent invoice → 0 Billit fetches", () => {
  const row = { id: "inv-1", billit_order_id: "ORDER-ALREADY" };
  let billitFetches = 0;

  const fakeBillitFetch = () => {
    billitFetches++;
    return Promise.resolve({ status: 200, body: { OrderID: "NEW-ID" } });
  };

  // Mirror the early-return branch in processManualInvoice.
  const runOnce = async () => {
    const idem = checkIdempotency(row);
    if (idem.kind === "already_sent") {
      return { ok: true, reason: "already_sent", billit_order_id: idem.billit_order_id };
    }
    await fakeBillitFetch();
    return { ok: true };
  };

  return (async () => {
    for (let i = 0; i < 10; i++) {
      const r = await runOnce();
      assertEquals(r.reason, "already_sent");
    }
    assertEquals(billitFetches, 0, "Billit must not be called when invoice already has billit_order_id");
  })();
});
