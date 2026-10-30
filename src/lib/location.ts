/**
 * One location-watch abstraction for web and native.
 * - Native (iOS): @capgo/background-geolocation (Capacitor 8), keeps running
 *   with a locked screen or while another (navigation) app is in front.
 * - Web: navigator.geolocation.watchPosition (unchanged behaviour).
 */
import { toast } from "sonner";
import i18n from "@/i18n";
import { isNative } from "@/lib/native";

export interface LocationFix {
  lat: number;
  lng: number;
  accuracy: number | null;
  timestamp: number;
}

export type StopWatch = () => void;

/** Max. toegelaten afwijking van een GPS-tijdstip t.o.v. de toestelklok. */
export const GPS_TIMESTAMP_MAX_SKEW_MS = 5 * 60 * 1000;

/**
 * GPS-tijdstip dat meer dan 5 minuten afwijkt van Date.now() (bv. Safari op iOS
 * die vanaf 1 januari 2001 telt in plaats van 1970) wordt vervangen door Date.now().
 */
export function sanitizeGpsTimestamp(ts: number | null | undefined, now: number = Date.now()): number {
  if (typeof ts !== "number" || !Number.isFinite(ts)) return now;
  return Math.abs(ts - now) > GPS_TIMESTAMP_MAX_SKEW_MS ? now : ts;
}

let deniedToastShown = false;

/** Clear message + button to the iOS settings when location is refused. */
function showLocationDenied() {
  if (deniedToastShown) return;
  deniedToastShown = true;
  toast.error(i18n.t("driver.locationDenied"), {
    duration: Infinity,
    onDismiss: () => { deniedToastShown = false; },
    action: {
      label: i18n.t("driver.openSettings"),
      onClick: () => {
        deniedToastShown = false;
        void import("@capgo/background-geolocation")
          .then(({ BackgroundGeolocation }) => BackgroundGeolocation.openSettings())
          .catch(() => {});
      },
    },
  });
}

export function startLocationWatch(
  onFix: (fix: LocationFix) => void,
  onError?: (code: string | number) => void,
): StopWatch {
  if (isNative()) {
    let stopped = false;
    let started = false;
    import("@capgo/background-geolocation")
      .then(({ BackgroundGeolocation }) => {
        if (stopped) return;
        return BackgroundGeolocation.start(
          {
            backgroundTitle: "APEX Driver",
            backgroundMessage: i18n.t("driver.tripTrackingActive", {
              defaultValue: "Rit actief – kilometers worden geregistreerd.",
            }),
            requestPermissions: true,
            stale: false,
            distanceFilter: 10,
          },
          (location, error) => {
            if (error) {
              if (error.code === "NOT_AUTHORIZED") showLocationDenied();
              onError?.(error.code ?? "UNKNOWN");
              return;
            }
            if (!location) return;
            onFix({
              lat: location.latitude,
              lng: location.longitude,
              accuracy: location.accuracy ?? null,
              timestamp: sanitizeGpsTimestamp(location.time),
            });
          },
        ).then(() => {
          started = true;
          if (stopped) void BackgroundGeolocation.stop();
        });
      })
      .catch(() => onError?.("START_FAILED"));
    return () => {
      stopped = true;
      if (started) {
        void import("@capgo/background-geolocation")
          .then(({ BackgroundGeolocation }) => BackgroundGeolocation.stop())
          .catch(() => {});
      }
    };
  }

  if (typeof navigator === "undefined" || !navigator.geolocation) return () => {};
  const id = navigator.geolocation.watchPosition(
    (p) =>
      onFix({
        lat: p.coords.latitude,
        lng: p.coords.longitude,
        accuracy: p.coords.accuracy ?? null,
        timestamp: sanitizeGpsTimestamp(p.timestamp),
      }),
    (err) => onError?.(err.code),
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 },
  );
  return () => navigator.geolocation.clearWatch(id);
}
