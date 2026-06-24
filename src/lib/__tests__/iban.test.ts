import { describe, it, expect } from "vitest";
import {
  normalizeIban,
  formatIban,
  maskIban,
  ibanCountry,
  isValidIban,
  isSepaCountry,
} from "../iban";

describe("iban", () => {
  it("normalizes whitespace and casing", () => {
    expect(normalizeIban("be68 5390 0754 7034")).toBe("BE68539007547034");
    expect(normalizeIban(" be68-5390.0754_7034 ")).toBe("BE68539007547034");
  });

  it("formats in groups of 4", () => {
    expect(formatIban("BE68539007547034")).toBe("BE68 5390 0754 7034");
  });

  it("masks middle digits", () => {
    expect(maskIban("BE68539007547034")).toBe("BE68 •••• •••• 7034");
  });

  it("extracts country code", () => {
    expect(ibanCountry("BE68539007547034")).toBe("BE");
    expect(ibanCountry("xx")).toBe("XX");
    expect(ibanCountry("")).toBeNull();
  });

  it("validates correct IBANs", () => {
    // Standard test IBANs from ECBS
    expect(isValidIban("BE68 5390 0754 7034")).toBe(true);
    expect(isValidIban("DE89 3704 0044 0532 0130 00")).toBe(true);
    expect(isValidIban("NL91 ABNA 0417 1643 00")).toBe(true);
    expect(isValidIban("FR14 2004 1010 0505 0001 3M02 606")).toBe(true);
  });

  it("rejects wrong checksum", () => {
    expect(isValidIban("BE68 5390 0754 7035")).toBe(false);
  });

  it("rejects wrong length", () => {
    expect(isValidIban("BE68 5390 0754 70")).toBe(false);
  });

  it("rejects unknown country", () => {
    expect(isValidIban("ZZ00 0000")).toBe(false);
  });

  it("rejects malformed input", () => {
    expect(isValidIban("not-an-iban")).toBe(false);
    expect(isValidIban("")).toBe(false);
  });

  it("identifies SEPA countries", () => {
    expect(isSepaCountry("BE")).toBe(true);
    expect(isSepaCountry("nl")).toBe(true);
    expect(isSepaCountry("US")).toBe(false);
    expect(isSepaCountry(null)).toBe(false);
  });
});
