/**
 * One location-watch abstraction for web and native.
 * - Native (iOS): @capacitor-community/background-geolocation, keeps running
 *   with a locked screen or while another (navigation) app is in front.
 * - Web: navigator.geolocation.watchPosition (unchanged behaviour).
 */
import { registerPlugin } from "@capacitor/core";
import type { BackgroundGeolocationPlugin } from "@capacitor-community/background-geolocation";
import { isNative } from "@/lib/native";

export interface LocationFix {
  lat: number;
  lng: number;
  accuracy: number | null;
  timestamp: number;
}

export type StopWatch = () => void;

let BackgroundGeolocation: BackgroundGeolocationPlugin | null = null;
const getBg = () => {
  if (!BackgroundGeolocation) {
    BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>("BackgroundGeolocation");
  }
  return BackgroundGeolocation;
};

export function startLocationWatch(
  onFix: (fix: LocationFix) => void,
  onError?: (code: string | number) => void,
): StopWatch {
  if (isNative()) {
    let watcherId: string | null = null;
    let stopped = false;
    const bg = getBg();
    bg.addWatcher(
      {
        backgroundTitle: "APEX Driver",
        backgroundMessage: "Rit actief – kilometers worden geregistreerd.",
        requestPermissions: true,
        stale: false,
        distanceFilter: 10,
      },
      (location, error) => {
        if (error) {
          onError?.(error.code ?? "UNKNOWN");
          return;
        }
        if (!location) return;
        onFix({
          lat: location.latitude,
          lng: location.longitude,
          accuracy: location.accuracy ?? null,
          timestamp: location.time ?? Date.now(),
        });
      },
    ).then((id) => {
      if (stopped) void bg.removeWatcher({ id });
      else watcherId = id;
    }).catch(() => onError?.("ADD_WATCHER_FAILED"));
    return () => {
      stopped = true;
      if (watcherId) void bg.removeWatcher({ id: watcherId });
      watcherId = null;
    };
  }

  if (typeof navigator === "undefined" || !navigator.geolocation) return () => {};
  const id = navigator.geolocation.watchPosition(
    (p) =>
      onFix({
        lat: p.coords.latitude,
        lng: p.coords.longitude,
        accuracy: p.coords.accuracy ?? null,
        timestamp: p.timestamp,
      }),
    (err) => onError?.(err.code),
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 },
  );
  return () => navigator.geolocation.clearWatch(id);
}
