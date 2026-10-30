/**
 * Native (Capacitor) helpers. Everything here is safe on web:
 * native plugins are only imported dynamically after isNative() is true.
 */
import { Capacitor } from "@capacitor/core";

export const isNative = (): boolean => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

export const platform = (): "ios" | "android" | "web" =>
  Capacitor.getPlatform() as "ios" | "android" | "web";

/** Run a native-only init step; failures never break the web/app start. */
export async function initNativeShell(): Promise<void> {
  if (!isNative()) return;
  try {
    const { StatusBar, Style } = await import("@capacitor/status-bar");
    await StatusBar.setStyle({ style: Style.Dark });
  } catch {
    /* plugin unavailable */
  }
  try {
    const { SplashScreen } = await import("@capacitor/splash-screen");
    await SplashScreen.hide();
  } catch {
    /* plugin unavailable */
  }
}

/** Open an external website: in-app Safari sheet on native, new tab on web. */
export async function openExternal(url: string): Promise<void> {
  if (isNative()) {
    try {
      const { Browser } = await import("@capacitor/browser");
      await Browser.open({ url });
      return;
    } catch {
      /* fall through to window.open */
    }
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

/**
 * Native only: call `cb` when the network comes back (connected) or the app resumes.
 * Returns a cleanup function. No-op on web (web keeps its online/offline events).
 */
export function onNativeReconnectOrResume(cb: () => void): () => void {
  if (!isNative()) return () => undefined;
  const handles: Array<{ remove: () => Promise<void> }> = [];
  let disposed = false;
  (async () => {
    try {
      const { Network } = await import("@capacitor/network");
      const h = await Network.addListener("networkStatusChange", (s) => { if (s.connected) cb(); });
      if (disposed) h.remove(); else handles.push(h);
    } catch { /* plugin unavailable */ }
    try {
      const { App } = await import("@capacitor/app");
      const h = await App.addListener("resume", cb);
      if (disposed) h.remove(); else handles.push(h);
    } catch { /* plugin unavailable */ }
  })();
  return () => { disposed = true; handles.forEach((h) => h.remove()); };
}

/**
 * Call `cb` when the user returns to the app: App 'resume' on native,
 * visibilitychange → visible on the web. Returns a cleanup function.
 */
export function onAppReturn(cb: () => void): () => void {
  if (!isNative()) {
    if (typeof document === "undefined") return () => undefined;
    const h = () => { if (document.visibilityState === "visible") cb(); };
    document.addEventListener("visibilitychange", h);
    return () => document.removeEventListener("visibilitychange", h);
  }
  let handle: { remove: () => Promise<void> } | null = null;
  let disposed = false;
  (async () => {
    try {
      const { App } = await import("@capacitor/app");
      const h = await App.addListener("resume", cb);
      if (disposed) void h.remove(); else handle = h;
    } catch { /* plugin unavailable */ }
  })();
  return () => { disposed = true; void handle?.remove(); };
}
