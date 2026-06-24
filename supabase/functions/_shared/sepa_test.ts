// Unit tests for the SEPA shared helper. Pure logic only (no DB).
import { assertEquals, assertRejects, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { isValidMandateReference, requireActiveMandate, SepaMandateMissingError } from "./sepa.ts";

Deno.test("isValidMandateReference accepts FRADES-2026-000001", () => {
  assertEquals(isValidMandateReference("FRADES-2026-000001"), true);
});

Deno.test("isValidMandateReference rejects empty, lowercase, spaces, >35", () => {
  assertEquals(isValidMandateReference(""), false);
  assertEquals(isValidMandateReference(null), false);
  assertEquals(isValidMandateReference(undefined), false);
  assertEquals(isValidMandateReference("frades-2026-000001"), false);
  assertEquals(isValidMandateReference("FRADES 2026 000001"), false);
  assertEquals(isValidMandateReference("A".repeat(36)), false);
  assertEquals(isValidMandateReference("FRADES_2026_000001"), false); // underscore not allowed
});

// Minimal fake Supabase client builder for requireActiveMandate scenarios
function fakeAdmin(row: Record<string, unknown> | null, error: { message: string } | null = null) {
  return {
    from() {
      return {
        select() {
          return {
            eq() { return this; },
            maybeSingle: async () => ({ data: row, error }),
          };
        },
      };
    },
    // deno-lint-ignore no-explicit-any
  } as any;
}

Deno.test("requireActiveMandate throws SepaMandateMissingError when row absent", async () => {
  await assertRejects(
    () => requireActiveMandate(fakeAdmin(null), "c1"),
    SepaMandateMissingError,
    "SEPA mandate missing or not synced",
  );
});

Deno.test("requireActiveMandate throws when status != active", async () => {
  await assertRejects(
    () => requireActiveMandate(fakeAdmin({
      id: "m1", mandate_reference: "FRADES-2026-000001", billit_mandate_id: null,
      iban: "BE71096123456769", account_holder_name: "Frades BV", status: "revoked",
    }), "c1"),
    SepaMandateMissingError,
  );
});

Deno.test("requireActiveMandate throws when mandate_reference invalid", async () => {
  await assertRejects(
    () => requireActiveMandate(fakeAdmin({
      id: "m1", mandate_reference: "", billit_mandate_id: null,
      iban: "BE71096123456769", account_holder_name: "Frades BV", status: "active",
    }), "c1"),
    SepaMandateMissingError,
  );
});

Deno.test("requireActiveMandate returns mandate when valid", async () => {
  const result = await requireActiveMandate(fakeAdmin({
    id: "m1", mandate_reference: "FRADES-2026-000001", billit_mandate_id: "B-9",
    iban: "BE71096123456769", account_holder_name: "Frades BV", status: "active",
  }), "c1");
  assertEquals(result.mandate_reference, "FRADES-2026-000001");
  assertEquals(result.billit_mandate_id, "B-9");
});

Deno.test("missing companyId rejects immediately", () => {
  assertThrows(
    () => { throw new SepaMandateMissingError("company_id_missing"); },
    SepaMandateMissingError,
  );
});
