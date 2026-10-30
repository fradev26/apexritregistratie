/**
 * Laadt ritten relevant voor de chauffeur:
 *  - mijn ritten: alle non-terminale ritten waar driver_id = self
 *  - pool ritten: assigned ritten in dezelfde company zonder driver_id
 *
 * Realtime: luistert op postgres_changes voor de rides-tabel,
 * filtert client-side op company_id voor efficiëntie.
 */
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ensureFreshSession, withAuthRetry } from "@/lib/sessionRefresh";
import { onAppReturn } from "@/lib/native";
import type { RideStatus, PaymentMethod } from "@/lib/rideStateMachine";

export interface DriverRide {
  id: string;
  ritnummer: string;
  ride_status: RideStatus;
  driver_id: string | null;
  vehicle_id: string | null;
  customer_id: string | null;
  pickup_address: string | null;
  dropoff_address: string | null;
  pickup_time: string | null;
  price_eur: number | null;
  payment_method: PaymentMethod | null;
  contractnummer: string | null;
  contractant: string | null;
  assigned_at: string | null;
  start_time: string | null;
  arrived_at: string | null;
  completed_at: string | null;
  created_at: string;
  chiron_status: string | null;
  accumulated_km: number | null;
  last_gps_lat: number | null;
  last_gps_lng: number | null;
  last_gps_at: string | null;
  customers?: { name: string; phone: string | null } | null;
}

const ACTIVE_STATES: RideStatus[] = ["draft", "assigned", "started", "arrived"];

interface Options {
  driverId?: string;
  companyId?: string;
  enabled?: boolean;
}

export function useDriverRides({ driverId, companyId, enabled = true }: Options) {
  const [myRides, setMyRides] = useState<DriverRide[]>([]);
  const [poolRides, setPoolRides] = useState<DriverRide[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRides = useCallback(async () => {
    if (!driverId || !companyId) {
      setLoading(false);
      return;
    }

    const baseSelect =
      "id,ritnummer,ride_status,driver_id,vehicle_id,customer_id,pickup_address,dropoff_address,pickup_time,price_eur,payment_method,contractnummer,contractant,assigned_at,start_time,arrived_at,completed_at,created_at,chiron_status,accumulated_km,last_gps_lat,last_gps_lng,last_gps_at,customers(name,phone)";

    const [{ data: mine }, { data: pool }] = await Promise.all([
      withAuthRetry(() => supabase
        .from("rides")
        .select(baseSelect)
        .eq("driver_id", driverId)
        .in("ride_status", ACTIVE_STATES)
        .order("pickup_time", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: false })),
      withAuthRetry(() => supabase
        .from("rides")
        .select(baseSelect)
        .eq("company_id", companyId)
        .is("driver_id", null)
        .eq("ride_status", "assigned")
        .order("pickup_time", { ascending: true, nullsFirst: false })),
    ]);

    setMyRides((mine ?? []) as unknown as DriverRide[]);
    setPoolRides((pool ?? []) as unknown as DriverRide[]);
    setLoading(false);
  }, [driverId, companyId]);

  useEffect(() => {
    if (!enabled) return;
    fetchRides();
  }, [enabled, fetchRides]);

  // Back from the background: refresh the session first, then refetch.
  useEffect(() => {
    if (!enabled) return;
    return onAppReturn(() => {
      void ensureFreshSession().then(() => fetchRides());
    });
  }, [enabled, fetchRides]);

  // Realtime: refetch on any rides change in this company
  useEffect(() => {
    if (!enabled || !companyId) return;
    const channel = supabase
      .channel(`driver-rides-${companyId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rides", filter: `company_id=eq.${companyId}` },
        () => fetchRides(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [enabled, companyId, fetchRides]);

  return { myRides, poolRides, loading, refetch: fetchRides };
}
