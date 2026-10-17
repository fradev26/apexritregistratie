import { describe, it, expect } from "vitest";
import { evaluateFix } from "@/lib/tripDistance";

const base = { latitude: 51.05, longitude: 3.72, timestamp: 0 };
// ~0.0001 deg latitude ≈ 11.1 m
const north = (m: number, t: number) => ({ latitude: 51.05 + m / 111_195, longitude: 3.72, timestamp: t });

describe("evaluateFix", () => {
  it("rejects fixes with accuracy worse than 50 m", () => {
    expect(evaluateFix(base, north(100, 10_000), 51).kind).toBe("rejected");
  });
  it("accepts the first good fix as starting point", () => {
    expect(evaluateFix(null, base, 10).kind).toBe("first");
  });
  it("rejects segments shorter than 5 m", () => {
    expect(evaluateFix(base, north(4, 10_000), 10).kind).toBe("rejected");
  });
  it("rejects jumps faster than 200 km/h", () => {
    // 1000 m in 10 s = 360 km/h
    expect(evaluateFix(base, north(1000, 10_000), 10).kind).toBe("rejected");
  });
  it("accepts a normal segment and returns its length", () => {
    const r = evaluateFix(base, north(100, 10_000), 10); // 36 km/h
    expect(r.kind).toBe("segment");
    if (r.kind === "segment") expect(r.meters).toBeCloseTo(100, 0);
  });
});
