/**
 * Keeps the screen on while a ride is started (native only; no-op on web).
 * Re-applies keepAwake on App 'resume' since iOS may reset the idle timer.
 */
import { useEffect } from "react";
import { isNative } from "@/lib/native";

export function useKeepAwakeDuringTrip(active: boolean) {
  useEffect(() => {
    if (!isNative() || !active) return;
    let cancelled = false;
    let removeListener: (() => void) | null = null;

    const keep = () =>
      import("@capacitor-community/keep-awake")
        .then(({ KeepAwake }) => KeepAwake.keepAwake())
        .catch(() => {});

    void keep();
    import("@capacitor/app")
      .then(({ App }) => {
        if (cancelled) return;
        const h = App.addListener("resume", () => void keep());
        removeListener = () => void h.then((x) => x.remove());
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      removeListener?.();
      void import("@capacitor-community/keep-awake")
        .then(({ KeepAwake }) => KeepAwake.allowSleep())
        .catch(() => {});
    };
  }, [active]);
}
