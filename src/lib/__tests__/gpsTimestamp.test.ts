import { describe, it, expect, vi } from "vitest";
vi.mock("@/i18n", () => ({ default: { t: (k: string) => k } }));
import { sanitizeGpsTimestamp } from "../location";

const NOW = Date.parse("2026-10-04T06:18:58.483Z");

describe("sanitizeGpsTimestamp", () => {
  it("replaces a timestamp 978307200 s too early (Apple reference date) with now", () => {
    expect(sanitizeGpsTimestamp(NOW - 978307200 * 1000, NOW)).toBe(NOW);
  });
  it("keeps a timestamp within 5 minutes", () => {
    expect(sanitizeGpsTimestamp(NOW - 4 * 60_000, NOW)).toBe(NOW - 4 * 60_000);
  });
  it("replaces a timestamp more than 5 minutes off", () => {
    expect(sanitizeGpsTimestamp(NOW + 5 * 60_000 + 1, NOW)).toBe(NOW);
  });
  it("missing timestamp → now", () => {
    expect(sanitizeGpsTimestamp(undefined, NOW)).toBe(NOW);
  });
});
