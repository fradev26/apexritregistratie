/**
 * useRoute — bereken afstand + duur tussen twee Places via Mapbox Directions.
 *
 * - Debounce 400ms
 * - AbortController bij snelle wijzigingen
 * - Cache (in `mapsClient`) voorkomt duplicate requests
 * - Status lifecycle: idle → loading → ok | error
 */
import { useEffect, useRef, useState } from "react";
import { mapboxDirections, type MapsTransport, type Place, type RouteResult } from "@/lib/mapsClient";

export type RouteStatus = "idle" | "loading" | "ok" | "error";

export function useRoute(
  pickup: Place | null,
  dropoff: Place | null,
  transport?: MapsTransport,
) {
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [status, setStatus] = useState<RouteStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!pickup || !dropoff) {
      setRoute(null);
      setStatus("idle");
      setError(null);
      return;
    }

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    const handle = setTimeout(async () => {
      setStatus("loading");
      setError(null);
      try {
        const result = await mapboxDirections(pickup, dropoff, ctrl.signal, transport);
        if (ctrl.signal.aborted) return;
        setRoute(result);
        setStatus("ok");
      } catch (e) {
        if (ctrl.signal.aborted) return;
        const msg = e instanceof Error ? e.message : "Route error";
        console.error("[useRoute]", msg);
        setRoute(null);
        setStatus("error");
        setError(msg);
      }
    }, 400);

    return () => {
      clearTimeout(handle);
      ctrl.abort();
    };
  }, [pickup?.lng, pickup?.lat, dropoff?.lng, dropoff?.lat]);

  return { route, status, error };
}
