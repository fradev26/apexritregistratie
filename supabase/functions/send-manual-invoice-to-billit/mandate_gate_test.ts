// Pure tests for the SEPA mandate gate.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { checkMandateGate } from "./_logic.ts";

Deno.test("checkMandateGate - manual invoice always proceeds", () => {
  assertEquals(checkMandateGate({ payment_method: "manual", active_mandate_id: null }).kind, "ok");
  assertEquals(checkMandateGate({ payment_method: "manual", active_mandate_id: "M1" }).kind, "ok");
});

Deno.test("checkMandateGate - sepa with active mandate proceeds", () => {
  assertEquals(checkMandateGate({ payment_method: "sepa_direct_debit", active_mandate_id: "M-42" }).kind, "ok");
});

Deno.test("checkMandateGate - sepa without mandate blocks", () => {
  const r1 = checkMandateGate({ payment_method: "sepa_direct_debit", active_mandate_id: null });
  assertEquals(r1.kind, "blocked");

  const r2 = checkMandateGate({ payment_method: "sepa_direct_debit", active_mandate_id: "" });
  assertEquals(r2.kind, "blocked");

  const r3 = checkMandateGate({ payment_method: "sepa_direct_debit", active_mandate_id: undefined });
  assertEquals(r3.kind, "blocked");
});

Deno.test("checkMandateGate - null payment_method (legacy) proceeds", () => {
  assertEquals(checkMandateGate({ payment_method: null, active_mandate_id: null }).kind, "ok");
});

Deno.test("checkMandateGate - simulated retries on blocked invoice never reach Billit", () => {
  let fetchCalls = 0;
  const fakeFetch = () => { fetchCalls += 1; };
  for (let i = 0; i < 10; i++) {
    const gate = checkMandateGate({ payment_method: "sepa_direct_debit", active_mandate_id: null });
    if (gate.kind === "ok") fakeFetch();
  }
  assertEquals(fetchCalls, 0);
});
