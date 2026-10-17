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

import { vi } from "vitest";
import { decideAsk, PASSWORD_LOGIN_EVENT } from "@/lib/biometric";

describe("Face ID question after password login", () => {
  it("asks once when never answered and device is usable", () => {
    expect(decideAsk({ askMarker: true, pref: null, usable: true })).toBe(true);
  });
  it("does not ask again once answered", () => {
    expect(decideAsk({ askMarker: true, pref: "off", usable: true })).toBe(false);
    expect(decideAsk({ askMarker: false, pref: null, usable: true })).toBe(false);
  });
  it("markPasswordLogin notifies an already-mounted gate (race fix)", async () => {
    vi.resetModules();
    vi.doMock("@/lib/native", () => ({ isNative: () => true }));
    vi.doMock("@capacitor/preferences", () => ({
      Preferences: { get: async () => ({ value: null }), set: async () => {}, remove: async () => {} },
    }));
    const mod = await import("@/lib/biometric");
    const seen: string[] = [];
    const h = (e: Event) => seen.push((e as CustomEvent).detail.userId);
    window.addEventListener(PASSWORD_LOGIN_EVENT, h);
    await mod.markPasswordLogin("user-1");
    window.removeEventListener(PASSWORD_LOGIN_EVENT, h);
    expect(seen).toEqual(["user-1"]);
  });
});
