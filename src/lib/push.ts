/**
 * APNs push registration for the native driver app (no-op on web).
 * Token is upserted into driver_push_tokens; removed again at signOut.
 */
import { supabase } from "@/integrations/supabase/client";
import { getCurrentLanguage } from "@/i18n";
import { isNative } from "@/lib/native";

const TOKEN_KEY = "apex.push.token";

// NB: never return a Capacitor plugin object from an async function or await it:
// the plugin proxy treats `then` as a native method, so the promise never settles.
async function prefSet(key: string, value: string) {
  const { Preferences } = await import("@capacitor/preferences");
  await Preferences.set({ key, value });
}
async function prefGet(key: string) {
  const { Preferences } = await import("@capacitor/preferences");
  return (await Preferences.get({ key })).value;
}
async function prefRemove(key: string) {
  const { Preferences } = await import("@capacitor/preferences");
  await Preferences.remove({ key });
}

async function saveToken(driverId: string, userId: string, token: string) {
  const locale = getCurrentLanguage();
  const now = new Date().toISOString();
  // Same token for another account on this device → remove old row first (own rows only via RLS)
  const { data: existing } = await supabase
    .from("driver_push_tokens").select("id").eq("token", token).maybeSingle();
  if (existing) {
    await supabase.from("driver_push_tokens")
      .update({ driver_id: driverId, locale, last_seen_at: now }).eq("id", existing.id);
  } else {
    await supabase.from("driver_push_tokens")
      .insert({ driver_id: driverId, user_id: userId, token, platform: "ios", locale, last_seen_at: now });
  }
  await prefSet(TOKEN_KEY, token);
}

export interface PushHandlers {
  onReceive: () => void;
  onTap: () => void;
}

/** Ask permission (never blocks), register, keep token fresh. Returns cleanup. */
export async function registerPush(
  driverId: string,
  userId: string,
  handlers: PushHandlers,
): Promise<() => void> {
  if (!isNative()) return () => {};
  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    const listeners = await Promise.all([
      PushNotifications.addListener("registration", (t) => {
        void saveToken(driverId, userId, t.value).catch(() => {});
      }),
      PushNotifications.addListener("registrationError", () => { /* ignore */ }),
      PushNotifications.addListener("pushNotificationReceived", () => handlers.onReceive()),
      PushNotifications.addListener("pushNotificationActionPerformed", () => handlers.onTap()),
    ]);
    let perm = await PushNotifications.checkPermissions();
    if (perm.receive === "prompt" || perm.receive === "prompt-with-rationale") {
      perm = await PushNotifications.requestPermissions();
    }
    if (perm.receive === "granted") await PushNotifications.register();
    return () => listeners.forEach((l) => void l.remove());
  } catch {
    return () => {};
  }
}

/** Call before signOut: delete this device's token row. */
export async function unregisterPushToken() {
  if (!isNative()) return;
  try {
    const value = await prefGet(TOKEN_KEY);
    if (value) await supabase.from("driver_push_tokens").delete().eq("token", value);
    await prefRemove(TOKEN_KEY);
  } catch { /* never block logout */ }
}
