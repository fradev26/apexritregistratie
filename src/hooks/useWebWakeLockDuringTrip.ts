/**
 * Web only (not native): keeps the screen on during a started ride via the
 * Screen Wake Lock API and shows a one-time notice per ride that browser GPS
 * stops when the screen is locked. Native uses keep-awake + background GPS.
 */
import { useEffect } from "react";
import { toast } from "sonner";
import i18n from "i18next";
import { isNative } from "@/lib/native";

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

export function useWebWakeLockDuringTrip(rideId: string | null) {
  useEffect(() => {
    if (isNative() || !rideId || typeof navigator === "undefined") return;
    let cancelled = false;
    let sentinel: WakeLockSentinelLike | null = null;

    const key = `apex_gps_notice_${rideId}`;
    try {
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, "1");
        toast.info(i18n.t("driverWakeLock.gpsNotice"), { duration: 10000 });
      }
    } catch { /* storage unavailable */ }

    const request = async () => {
      try {
        // deno-lint-ignore no-explicit-any
        const wl = (navigator as any).wakeLock;
        if (!wl || document.visibilityState !== "visible") return;
        const s = await wl.request("screen");
        if (cancelled) { void s.release().catch(() => {}); return; }
        sentinel = s;
      } catch { /* not allowed / unsupported */ }
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") void request();
    };

    void request();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      try { void sentinel?.release().catch(() => {}); } catch { /* ignore */ }
      sentinel = null;
    };
  }, [rideId]);
}
