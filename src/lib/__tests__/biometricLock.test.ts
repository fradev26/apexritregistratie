import { describe, it, expect } from "vitest";
import { decideLock, LOCK_AFTER_BACKGROUND_MS } from "@/lib/biometric";

const base = { armed: true, pref: "on" as const, usable: true, activeTrip: false };

describe("Face ID lock rule", () => {
  it("locks when armed, enabled, usable and no active ride", () => {
    expect(decideLock(base)).toBe(true);
  });
  it("never locks during an active ride (started/arrived)", () => {
    expect(decideLock({ ...base, activeTrip: true })).toBe(false);
  });
  it("does not lock after signOut until a new password login (not armed)", () => {
    expect(decideLock({ ...base, armed: false })).toBe(false);
  });
  it("does not lock when the driver said no or never answered", () => {
    expect(decideLock({ ...base, pref: "off" })).toBe(false);
    expect(decideLock({ ...base, pref: null })).toBe(false);
  });
  it("does not lock on a device without biometry or passcode", () => {
    expect(decideLock({ ...base, usable: false })).toBe(false);
  });
  it("locks after 5 minutes in the background", () => {
    expect(LOCK_AFTER_BACKGROUND_MS).toBe(5 * 60 * 1000);
  });
});
