import { describe, it, expect } from "vitest";
import { isSuspiciousQuickRide } from "../rideSanity";

const start = "2026-10-30T10:00:00Z";
const t = (s: number) => new Date(start).getTime() + s * 1000;

describe("isSuspiciousQuickRide", () => {
  it("< 2 min and > 5 km → confirmation", () => expect(isSuspiciousQuickRide(start, 5.1, t(90))).toBe(true));
  it("< 2 min and exactly 5 km → no confirmation", () => expect(isSuspiciousQuickRide(start, 5, t(90))).toBe(false));
  it("2 min or longer → no confirmation", () => expect(isSuspiciousQuickRide(start, 20, t(120))).toBe(false));
  it("no distance → no confirmation", () => expect(isSuspiciousQuickRide(start, undefined, t(10))).toBe(false));
});
