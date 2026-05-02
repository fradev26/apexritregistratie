/**
 * Typed wrapper rond de `maps-proxy` edge function.
 *
 * - autocomplete/retrieve: Mapbox Search Box (sessieToken voor billing-efficiency)
 * - reverse: Mapbox Geocoding (lat/lng → adres)
 * - directions: Mapbox Directions (driving-traffic)
 *
 * Module-level Directions cache (max 50, FIFO) zodat heen-en-weer-tikken op een
 * adresveld niet steeds een API call triggert.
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

async function callProxy<T>(body: object, signal?: AbortSignal): Promise<T> {
  const { data, error } = await supabase.functions.invoke("maps-proxy", {
    body,
  });
  if (signal?.aborted) throw new DOMException("aborted", "AbortError");
  if (error) {
    // Surface http status if available
    const ctx = (error as { context?: { status?: number } }).context;
    const status = ctx?.status;
    throw new Error(
      status ? `maps-proxy ${status}: ${error.message}` : error.message,
    );
  }
  return data as T;
}

export function mapboxAutocomplete(
  q: string,
  sessionToken: string,
  proximity?: [number, number],
  signal?: AbortSignal,
): Promise<{ suggestions: Suggestion[] }> {
  return callProxy({ op: "autocomplete", q, sessionToken, proximity }, signal);
}

export function mapboxRetrieve(
  id: string,
  sessionToken: string,
): Promise<Place> {
  return callProxy({ op: "retrieve", id, sessionToken });
}

export function mapboxReverse(lng: number, lat: number): Promise<Place> {
  return callProxy({ op: "reverse", lng, lat });
}

// FIFO directions cache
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
): Promise<RouteResult> {
  const key = dirKey(origin, dest);
  const cached = dirCache.get(key);
  if (cached) return cached;
  const result = await callProxy<RouteResult>(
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
