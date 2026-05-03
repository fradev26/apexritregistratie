/**
 * Laadt rittenoverzicht voor de chauffeur (laatste 100 ritten waarvan deze chauffeur
 * de driver is) + alle bijhorende chiron_api_calls log entries.
 *
 * Source of truth voor inspectie:
 *  - rides: ritmetadata
 *  - chiron_api_calls: 1-op-1 verzonden payload + response (immutable via DB-trigger)
 *
 * Geen herberekening; dit toont uitsluitend opgeslagen data.
 */
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { RideStatus, PaymentMethod } from "@/lib/rideStateMachine";

export interface ChironCallRow {
  id: string;
  ritnummer: string;
  direction: "vertrek" | "aankomst" | string;
  http_status: number | null;
  success: boolean;
  error_codes: string[] | null;
  request_payload: Record<string, unknown> | null;
  response_body: Record<string, unknown> | null;
  environment: string | null;
  created_at: string;
}

export interface HistoryRide {
  id: string;
  ritnummer: string;
  ride_status: RideStatus;
  pickup_address: string | null;
  dropoff_address: string | null;
  pickup_time: string | null;
  start_time: string | null;
  end_time: string | null;
  arrived_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  afstand_km: number | null;
  price_eur: number | null;
  kostprijs_eur: number | null;
  payment_method: PaymentMethod | null;
  contractnummer: string | null;
  contractant: string | null;
  is_error: boolean | null;
  manager_note: string | null;
  chiron_status: string | null;
  created_at: string;
  calls: ChironCallRow[];
}

interface Options {
  driverId?: string;
  companyId?: string;
  enabled?: boolean;
  limit?: number;
}

export function useDriverRideHistory({ driverId, companyId, enabled = true, limit = 100 }: Options) {
  const [rides, setRides] = useState<HistoryRide[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchHistory = useCallback(async () => {
    if (!driverId || !companyId) {
      setLoading(false);
      return;
    }
    setLoading(true);

    const { data: ridesData, error: ridesError } = await supabase
      .from("rides")
      .select(
        "id, ritnummer, ride_status, pickup_address, dropoff_address, pickup_time, start_time, end_time, arrived_at, completed_at, cancelled_at, afstand_km, price_eur, kostprijs_eur, payment_method, contractnummer, contractant, is_error, manager_note, chiron_status, created_at"
      )
      .eq("driver_id", driverId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (ridesError || !ridesData) {
      setRides([]);
      setLoading(false);
      return;
    }

    const ritnummers = ridesData.map((r) => r.ritnummer).filter(Boolean);

    let calls: ChironCallRow[] = [];
    if (ritnummers.length > 0) {
      const { data: callData } = await supabase
        .from("chiron_api_calls")
        .select(
          "id, ritnummer, direction, http_status, success, error_codes, request_payload, response_body, environment, created_at"
        )
        .eq("company_id", companyId)
        .in("ritnummer", ritnummers)
        .order("created_at", { ascending: true });
      calls = (callData ?? []) as unknown as ChironCallRow[];
    }

    const callsByRit = new Map<string, ChironCallRow[]>();
    for (const c of calls) {
      const arr = callsByRit.get(c.ritnummer) ?? [];
      arr.push(c);
      callsByRit.set(c.ritnummer, arr);
    }

    setRides(
      ridesData.map((r) => ({
        ...(r as unknown as HistoryRide),
        calls: callsByRit.get(r.ritnummer) ?? [],
      })),
    );
    setLoading(false);
  }, [driverId, companyId, limit]);

  useEffect(() => {
    if (!enabled) return;
    fetchHistory();
  }, [enabled, fetchHistory]);

  return { rides, loading, refetch: fetchHistory };
}
