/**
 * Typed wrapper rond de `maps-proxy` (geauthenticeerd) en `public-maps-proxy`
 * (publiek, slug-resolved) edge functions.
 *
 * - autocomplete/retrieve: Mapbox Search Box (sessieToken voor billing-efficiency)
 * - reverse: Mapbox Geocoding (lat/lng → adres)
 * - directions: Mapbox Directions (driving-traffic)
 *
 * Module-level Directions cache (max 50, FIFO) zodat heen-en-weer-tikken op een
 * adresveld niet steeds een API call triggert.
 *
 * Transport-abstractie laat de publieke booking snippet dezelfde client gebruiken
 * zonder Supabase JWT — via `createPublicMapsTransport(slug)`.
 */
import { supabase } from "@/integrations/supabase/client";

export interface Suggestion {
  id: string;
  label: string;
  address: string;
  place_type: string;
}

export interface Place {
  address: string;
  lng: number;
  lat: number;
}

export interface RouteResult {
  distanceKm: number;
  durationMin: number;
}

export type MapsTransport = <T>(body: object, signal?: AbortSignal) => Promise<T>;

/** Default: geauthenticeerd, via supabase.functions.invoke("maps-proxy"). */
const defaultTransport: MapsTransport = async <T>(body: object, signal?: AbortSignal) => {
  const { data, error } = await supabase.functions.invoke("maps-proxy", { body });
  if (signal?.aborted) throw new DOMException("aborted", "AbortError");
  if (error) {
    const ctx = (error as { context?: { status?: number } }).context;
    const status = ctx?.status;
    throw new Error(status ? `maps-proxy ${status}: ${error.message}` : error.message);
  }
  return data as T;
};

/**
 * Publiek transport voor de booking snippet. Gebruikt fetch (geen auth) tegen
 * `public-maps-proxy` en injecteert `slug` in elke request body.
 */
export function createPublicMapsTransport(slug: string): MapsTransport {
  const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID as string;
  const endpoint = `https://${projectId}.supabase.co/functions/v1/public-maps-proxy`;
  return async <T>(body: object, signal?: AbortSignal): Promise<T> => {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, slug }),
      signal,
    });
    if (signal?.aborted) throw new DOMException("aborted", "AbortError");
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`public-maps-proxy ${res.status}: ${txt || res.statusText}`);
    }
    return (await res.json()) as T;
  };
}

export function mapboxAutocomplete(
  q: string,
  sessionToken: string,
  proximity?: [number, number],
  signal?: AbortSignal,
  transport: MapsTransport = defaultTransport,
): Promise<{ suggestions: Suggestion[] }> {
  return transport({ op: "autocomplete", q, sessionToken, proximity }, signal);
}

export function mapboxRetrieve(
  id: string,
  sessionToken: string,
  transport: MapsTransport = defaultTransport,
): Promise<Place> {
  return transport({ op: "retrieve", id, sessionToken });
}

export function mapboxReverse(
  lng: number,
  lat: number,
  transport: MapsTransport = defaultTransport,
): Promise<Place> {
  return transport({ op: "reverse", lng, lat });
}

// FIFO directions cache (per process)
const dirCache = new Map<string, RouteResult>();
const DIR_CACHE_MAX = 50;
function dirKey(o: Place, d: Place) {
  const r = (n: number) => n.toFixed(5);
  return `${r(o.lng)},${r(o.lat)}|${r(d.lng)},${r(d.lat)}`;
}

export async function mapboxDirections(
  origin: Place,
  dest: Place,
  signal?: AbortSignal,
  transport: MapsTransport = defaultTransport,
): Promise<RouteResult> {
  const key = dirKey(origin, dest);
  const cached = dirCache.get(key);
  if (cached) return cached;
  const result = await transport<RouteResult>(
    { op: "directions", origin: [origin.lng, origin.lat], dest: [dest.lng, dest.lat] },
    signal,
  );
  if (dirCache.size >= DIR_CACHE_MAX) {
    const firstKey = dirCache.keys().next().value;
    if (firstKey) dirCache.delete(firstKey);
  }
  dirCache.set(key, result);
  return result;
}

/** Eenvoudige sessietoken (UUID-achtig) voor één autocomplete-sessie. */
export function newSessionToken(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}
