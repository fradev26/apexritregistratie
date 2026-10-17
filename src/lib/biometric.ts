/**
 * Face ID helpers (native only). All storage is per user in Capacitor Preferences.
 *  - pref:  'on' | 'off' (absent = never asked)
 *  - armed: set after a password login, removed at signOut → after signOut
 *           the lock only returns after a new password login.
 *  - ask:   one-shot marker "ask the Face ID question" after password login.
 */
import { isNative } from "@/lib/native";

export const PASSWORD_LOGIN_EVENT = "apex:password-login";

export const LOCK_AFTER_BACKGROUND_MS = 5 * 60 * 1000; // fixed 5 min (v1)

const k = (name: string, userId: string) => `apex.bio.${name}.${userId}`;

// NB: never return a Capacitor plugin object from an async function or await it:
// the plugin proxy treats `then` as a native method, so the promise never settles.
async function get(key: string) {
  const { Preferences } = await import("@capacitor/preferences");
  return (await Preferences.get({ key })).value;
}
async function set(key: string, value: string) {
  const { Preferences } = await import("@capacitor/preferences");
  await Preferences.set({ key, value });
}
async function remove(key: string) {
  const { Preferences } = await import("@capacitor/preferences");
  await Preferences.remove({ key });
}

export type BioPref = "on" | "off" | null;

/** Pure rule: show the one-time Face ID question? */
export function decideAsk(s: { askMarker: boolean; pref: BioPref; usable: boolean }) {
  return s.askMarker && s.pref === null && s.usable;
}

/** Pure lock rule: armed + pref on + device usable + no active ride. */
export function decideLock(s: { armed: boolean; pref: BioPref; usable: boolean; activeTrip: boolean }) {
  return s.armed && s.pref === "on" && s.usable && !s.activeTrip;
}

export async function getBioPref(userId: string): Promise<BioPref> {
  if (!isNative()) return null;
  const v = await get(k("pref", userId));
  return v === "on" || v === "off" ? v : null;
}
export async function setBioPref(userId: string, value: "on" | "off") {
  if (!isNative()) return;
  await set(k("pref", userId), value);
}
export async function isArmed(userId: string) {
  if (!isNative()) return false;
  return (await get(k("armed", userId))) === "1";
}

/** Call after a successful password login. */
export async function markPasswordLogin(userId: string) {
  if (!isNative()) return;
  try {
    await set(k("armed", userId), "1");
    await set(k("ask", userId), "1");
  } catch { /* never block login */ }
  // The gate may already be mounted (SIGNED_IN fired first): tell it to re-check.
  try {
    window.dispatchEvent(new CustomEvent(PASSWORD_LOGIN_EVENT, { detail: { userId } }));
  } catch { /* ignore */ }
}

/** Call before signOut: keep the preference, disarm the lock. */
export async function disarm(userId: string) {
  if (!isNative()) return;
  try {
    await remove(k("armed", userId));
    await remove(k("ask", userId));
  } catch { /* ignore */ }
}

export async function consumeAskMarker(userId: string) {
  if (!isNative()) return false;
  const v = await get(k("ask", userId));
  if (v) await remove(k("ask", userId));
  return v === "1";
}

/** True when the device can do Face ID/Touch ID or at least has a passcode. */
export async function biometryUsable(): Promise<boolean> {
  if (!isNative()) return false;
  try {
    const { BiometricAuth } = await import("@aparajita/capacitor-biometric-auth");
    const r = await BiometricAuth.checkBiometry();
    return r.isAvailable || r.deviceIsSecure;
  } catch {
    return false;
  }
}

export type AuthOutcome = "success" | "cancelled" | "unavailable";

export async function authenticate(reason: string, cancelTitle: string): Promise<AuthOutcome> {
  try {
    const { BiometricAuth, BiometryError, BiometryErrorType } = await import(
      "@aparajita/capacitor-biometric-auth"
    );
    try {
      await BiometricAuth.authenticate({
        reason,
        cancelTitle,
        allowDeviceCredential: true,
        iosFallbackTitle: "",
      });
      return "success";
    } catch (e) {
      if (e instanceof BiometryError) {
        if (
          e.code === BiometryErrorType.userCancel ||
          e.code === BiometryErrorType.userFallback ||
          e.code === BiometryErrorType.appCancel ||
          e.code === BiometryErrorType.systemCancel ||
          e.code === BiometryErrorType.authenticationFailed ||
          e.code === BiometryErrorType.biometryLockout
        ) {
          return "cancelled";
        }
      }
      // Not enrolled / no passcode / Face ID denied in iOS settings
      return "unavailable";
    }
  } catch {
    return "unavailable";
  }
}
