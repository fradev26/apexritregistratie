import { describe, it, expect } from "vitest";
import { validateCustomerContract, isZeroPriceAllowed } from "../chironContract";

const ok = {
  contract_number: "C1", contract_party: "Ziekenhuis", chiron_contract_registered: true,
  contract_valid_from: "2026-01-01", contract_valid_until: "2026-12-31",
};

describe("fase 4.3 contracten", () => {
  it("klant zonder contract is ok", () => expect(validateCustomerContract({})).toBeNull());
  it("contract zonder vinkje wordt geweigerd", () =>
    expect(validateCustomerContract({ ...ok, chiron_contract_registered: false })).toMatch(/Chiron-portaal/));
  it("vinkje zonder datums wordt geweigerd", () =>
    expect(validateCustomerContract({ ...ok, contract_valid_until: null })).toMatch(/datum/));
  it("einddatum vóór startdatum wordt geweigerd", () =>
    expect(validateCustomerContract({ ...ok, contract_valid_until: "2025-12-31" })).toMatch(/vóór/));
  it("volledig contract is ok", () => expect(validateCustomerContract(ok)).toBeNull());

  it("prijs 0 toegelaten binnen de periode (grensdagen inclusief, Brusselse tijd)", () => {
    expect(isZeroPriceAllowed(ok, new Date("2026-06-10T10:00:00Z"))).toBe(true);
    expect(isZeroPriceAllowed(ok, new Date("2026-12-31T22:30:00Z"))).toBe(false); // al 1 jan in Brussel
    expect(isZeroPriceAllowed(ok, new Date("2025-12-31T23:30:00Z"))).toBe(true); // 1 jan in Brussel
  });
  it("prijs 0 geweigerd zonder bevestiging of buiten de periode", () => {
    expect(isZeroPriceAllowed({ ...ok, chiron_contract_registered: false }, new Date("2026-06-10"))).toBe(false);
    expect(isZeroPriceAllowed(ok, new Date("2027-01-02T10:00:00Z"))).toBe(false);
    expect(isZeroPriceAllowed(null, new Date())).toBe(false);
  });
});
