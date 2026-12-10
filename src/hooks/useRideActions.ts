/**
 * Acties die een chauffeur op een ride uitvoert.
 * start/complete lopen via de RPC's start_ride/complete_ride: ritstatus + Chiron-outbox
 * in één transactie, daarna een realtime verzendpoging (worker neemt over bij falen).
 */
import { useState, useCallback, useEffect } from "react";
import { onNativeReconnectOrResume } from "@/lib/native";
import { supabase } from "@/integrations/supabase/client";
import {
  type RideStatus,
  type PaymentMethod,
  validateTransition,
} from "@/lib/rideStateMachine";
import { performRideAction, syncPendingTrips } from "@/lib/chironApi";
import type { ChironResponse, DriverConfig } from "@/types/driver";
import type { DriverRide } from "@/hooks/useDriverRides";
import { toast } from "sonner";
import i18n from "i18next";
import { logClientError } from "@/lib/errorLogger";

/** Bewaar waarom een start mislukte, zodat support het achteraf ziet (client_error_logs). */
function logStartFailure(ride: DriverRide, code: string, message: string) {
  void logClientError({
    error_message: `Ride start failed: ${code} (ride ${ride.ritnummer})`,
    error_stack: message,
    severity: "warning",
  });
}

interface ActionContext {
  config: DriverConfig;
  billingBlocked?: boolean;
  isOnline: boolean; // network online (geolocation), not driver-status
  position?: { latitude: number; longitude: number };
}

interface CompletionInput {
  priceEur: number;
  paymentMethod: PaymentMethod;
  contractnummer?: string;
  contractant?: string;
  afstandKm?: number;
}

export function useRideActions(ctx: ActionContext) {
  const [busyRideId, setBusyRideId] = useState<string | null>(null);
  /** Laatste startfout per rit: blijft zichtbaar op de ritkaart tot een nieuwe poging. */
  const [startErrors, setStartErrors] = useState<Record<string, string>>({});
  const setStartError = useCallback((rideId: string, message: string | null) => {
    setStartErrors((prev) => {
      const next = { ...prev };
      if (message) next[rideId] = message; else delete next[rideId];
      return next;
    });
  }, []);

  /** Algemene state-update zonder Chiron */
  const updateStatus = useCallback(
    async (
      ride: DriverRide,
      next: RideStatus,
      patch: Partial<Record<string, unknown>> = {},
    ) => {
      const err = validateTransition(ride.ride_status, next, {
        driverId: (patch.driver_id as string) ?? ride.driver_id,
        pickupAddress: ride.pickup_address,
        priceEur: (patch.price_eur as number | null) ?? ride.price_eur,
        paymentMethod:
          (patch.payment_method as PaymentMethod | null) ?? ride.payment_method,
      });
      if (err) {
        toast.error(err);
        return false;
      }
      const { error } = await supabase
        .from("rides")
        .update({ ride_status: next, ...patch })
        .eq("id", ride.id);
      if (error) {
        toast.error(error.message);
        return false;
      }
      return true;
    },
    [],
  );

  /** Pool-rit claimen: assigned + driver_id = self (en vehicle_id) */
  const claim = useCallback(
    async (ride: DriverRide) => {
      setBusyRideId(ride.id);
      const ok = await updateStatus(ride, "assigned", {
        driver_id: ctx.config.driverId,
        vehicle_id: ctx.config.vehicleId,
        assigned_at: new Date().toISOString(),
      });
      setBusyRideId(null);
      if (ok) toast.success("Rit geclaimd");
      return ok;
    },
    [ctx.config.driverId, ctx.config.vehicleId, updateStatus],
  );

  /** Toon de uitkomst van een ritactie. Geeft true als de rit lokaal geregistreerd is. */
  const report = (result: ChironResponse, okText: string): boolean => {
    if (result.blocked) {
      toast.error(result.error || "Actie geweigerd", { duration: 12000 });
      return false;
    }
    if (result.offline) {
      toast.info("Offline opgeslagen — wordt verstuurd zodra er verbinding is.", { duration: 8000 });
      return true;
    }
    if (!result.success) {
      // Rit is geregistreerd; Chiron meldt een fout → taak voor de manager, chauffeur loopt niet vast.
      toast.warning(`${okText} — Chiron meldt een fout die uw manager moet corrigeren.`, { duration: 12000 });
      return true;
    }
    if (result.warning) {
      toast.warning(`${okText} — verzonden met waarschuwing: ${result.warning}`, { duration: 10000 });
    } else if (result.queued) {
      toast.success(`${okText} — Chiron-bericht wordt zo dadelijk verstuurd.`);
    } else {
      toast.success(okText);
    }
    return true;
  };

  /**
   * Start (assigned → started). Rit + Chiron 'vertrek' in één transactie (outbox).
   * `positionOverride`: verse GPS-positie, opgehaald op het moment van de tik.
   */
  const start = useCallback(
    async (ride: DriverRide, positionOverride?: { latitude: number; longitude: number } | null) => {
      if (ctx.billingBlocked) {
        const msg = i18n.t("billingGate.driverBlocked");
        setStartError(ride.id, msg);
        logStartFailure(ride, "BILLING_BLOCKED", msg);
        toast.warning(msg);
        return false;
      }
      const pos = positionOverride ?? ctx.position;
      if (!pos) {
        const msg = i18n.t("driver.startError.gps");
        setStartError(ride.id, msg);
        logStartFailure(ride, "NO_GPS", msg);
        toast.error(msg, { duration: 12000 });
        return false;
      }
      const err = validateTransition(ride.ride_status, "started", {
        driverId: ride.driver_id, pickupAddress: ride.pickup_address,
        priceEur: ride.price_eur, paymentMethod: ride.payment_method,
      });
      if (err) {
        setStartError(ride.id, err);
        logStartFailure(ride, "INVALID_TRANSITION", err);
        toast.error(err);
        return false;
      }
      setBusyRideId(ride.id);
      setStartError(ride.id, null);
      try {
        const result = await performRideAction({
          kind: "start", rideId: ride.id, ts: new Date().toISOString(),
          lat: pos.latitude, lng: pos.longitude,
        }, ctx.isOnline);
        if (result.blocked) {
          const msg = result.error || "Actie geweigerd";
          setStartError(ride.id, msg);
          logStartFailure(ride, result.code ?? "BLOCKED", msg);
        }
        return report(result, "Rit gestart");
      } finally {
        setBusyRideId(null);
      }
    },
    [ctx, setStartError],
  );

  /** Voltooi (started/arrived → completed). Rit + Chiron 'aankomst' in één transactie. */
  const complete = useCallback(
    async (ride: DriverRide, input: CompletionInput) => {
      if (!ctx.position) {
        toast.error("GPS positie niet beschikbaar");
        return false;
      }
      if (input.afstandKm == null) {
        toast.error("Afstand ontbreekt");
        return false;
      }
      setBusyRideId(ride.id);
      try {
        const result = await performRideAction({
          kind: "complete", rideId: ride.id, ts: new Date().toISOString(),
          lat: ctx.position.latitude, lng: ctx.position.longitude,
          afstandKm: input.afstandKm, prijsEur: input.priceEur, betaalwijze: input.paymentMethod,
          contractnummer: input.contractnummer ?? null, contractant: input.contractant ?? null,
        }, ctx.isOnline);
        if (result.alreadyCompleted) {
          toast.warning(i18n.t("driver.completion.alreadyCompleted"), { duration: 12000 });
          return true;
        }
        return report(result, "Rit voltooid");
      } finally {
        setBusyRideId(null);
      }
    },
    [ctx],
  );

  // Offline-wachtrij synchroniseren zodra het netwerk terug is (chronologisch).
  useEffect(() => {
    if (!ctx.isOnline) return;
    syncPendingTrips().then(({ synced }) => {
      if (synced > 0) toast.success(`${synced} offline ritactie(s) gesynchroniseerd`);
    }).catch(() => undefined);
  }, [ctx.isOnline]);

  // Native: ook synchroniseren bij herstel van de verbinding en bij terugkeer naar de app.
  useEffect(() => onNativeReconnectOrResume(() => {
    syncPendingTrips().then(({ synced }) => {
      if (synced > 0) toast.success(`${synced} offline ritactie(s) gesynchroniseerd`);
    }).catch(() => undefined);
  }), []);

  /** Annuleer (elk niet-eindstate → cancelled). Geen Chiron-call. */
  const cancel = useCallback(
    async (ride: DriverRide, reason?: string) => {
      setBusyRideId(ride.id);
      try {
        const ok = await updateStatus(ride, "cancelled", {
          cancelled_at: new Date().toISOString(),
          cancellation_reason: reason ?? null,
        });
        if (ok) toast.success("Rit geannuleerd");
        return ok;
      } finally {
        setBusyRideId(null);
      }
    },
    [updateStatus],
  );

  return { claim, start, complete, cancel, busyRideId, startErrors };
}
