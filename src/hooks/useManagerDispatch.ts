/**
 * Manager dispatch hook: laadt actieve ritten + chauffeur-suggesties.
 * - Live ritten: alle non-terminale ritten van de company (draft/assigned/started/arrived)
 * - Suggesties: ranked chauffeurs via get_dispatch_driver_suggestions RPC
 * - Realtime: ververst bij elke wijziging op rides binnen de company
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { RideStatus, PaymentMethod } from "@/lib/rideStateMachine";

export interface DispatchRide {
  id: string;
  ritnummer: string;
  ride_status: RideStatus;
  driver_id: string | null;
  vehicle_id: string | null;
  customer_id: string | null;
  pickup_address: string | null;
  dropoff_address: string | null;
  pickup_time: string | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  price_eur: number | null;
  payment_method: PaymentMethod | null;
  contractnummer: string | null;
  contractant: string | null;
  assigned_at: string | null;
  start_time: string | null;
  arrived_at: string | null;
  completed_at: string | null;
  created_at: string;
  is_error: boolean | null;
  manager_note: string | null;
  drivers: { id: string; name: string } | null;
  vehicles: { nummerplaat: string } | null;
  customers: { name: string; phone: string | null } | null;
}

export interface DriverSuggestion {
  driver_id: string;
  driver_name: string;
  is_online: boolean;
  has_active_ride: boolean;
  active_ride_status: string | null;
  vehicle_id: string | null;
  nummerplaat: string | null;
  last_known_lat: number | null;
  last_known_lng: number | null;
  distance_km: number | null;
}

const ACTIVE_STATES: RideStatus[] = ["draft", "assigned", "started", "arrived"];

const RIDE_SELECT =
  "id,ritnummer,ride_status,driver_id,vehicle_id,customer_id,pickup_address,dropoff_address,pickup_time,pickup_lat,pickup_lng,price_eur,payment_method,contractnummer,contractant,assigned_at,start_time,arrived_at,completed_at,created_at,is_error,manager_note,drivers!rides_driver_id_fkey(id,name),vehicles(nummerplaat),customers(name,phone)";

export function useManagerDispatch(companyId?: string) {
  const [rides, setRides] = useState<DispatchRide[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);

  const refetch = useCallback(() => setRefreshTick((t) => t + 1), []);

  useEffect(() => {
    if (!companyId || companyId === "DEV_MODE") {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    supabase
      .from("rides")
      .select(RIDE_SELECT)
      .eq("company_id", companyId)
      .in("ride_status", ACTIVE_STATES)
      .order("pickup_time", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (cancelled) return;
        setRides((data ?? []) as unknown as DispatchRide[]);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [companyId, refreshTick]);

  // Realtime
  useEffect(() => {
    if (!companyId || companyId === "DEV_MODE") return;
    const channel = supabase
      .channel(`mgr-dispatch-${companyId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rides", filter: `company_id=eq.${companyId}` },
        () => refetch(),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "drivers", filter: `company_id=eq.${companyId}` },
        () => refetch(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [companyId, refetch]);

  const grouped = useMemo(() => {
    const by: Record<RideStatus, DispatchRide[]> = {
      draft: [], assigned: [], started: [], arrived: [], completed: [], cancelled: [],
    };
    for (const r of rides) by[r.ride_status]?.push(r);
    return by;
  }, [rides]);

  return { rides, grouped, loading, refetch };
}

/** Ranked chauffeur-suggesties voor toewijzing. */
export function useDriverSuggestions(
  companyId?: string,
  pickup?: { lat: number; lng: number } | null,
) {
  const [suggestions, setSuggestions] = useState<DriverSuggestion[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchSuggestions = useCallback(async () => {
    if (!companyId || companyId === "DEV_MODE") return;
    setLoading(true);
    const { data, error } = await supabase.rpc("get_dispatch_driver_suggestions", {
      company_uuid: companyId,
      pickup_lat: pickup?.lat ?? null,
      pickup_lng: pickup?.lng ?? null,
    });
    if (!error) setSuggestions((data ?? []) as DriverSuggestion[]);
    setLoading(false);
  }, [companyId, pickup?.lat, pickup?.lng]);

  useEffect(() => {
    fetchSuggestions();
  }, [fetchSuggestions]);

  // Realtime: refresh on driver online status changes
  useEffect(() => {
    if (!companyId || companyId === "DEV_MODE") return;
    const channel = supabase
      .channel(`mgr-suggestions-${companyId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "drivers", filter: `company_id=eq.${companyId}` },
        () => fetchSuggestions(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [companyId, fetchSuggestions]);

  return { suggestions, loading, refetch: fetchSuggestions };
}
