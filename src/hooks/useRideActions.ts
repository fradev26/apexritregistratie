/**
 * Acties die een chauffeur op een ride uitvoert.
 * Centraliseert: state-validatie → DB-update → Chiron-trigger.
 *
 * Chiron-koppeling (auto via state machine):
 *   started   → chiron-proxy 'vertrek'
 *   completed → chiron-proxy 'aankomst'
 */
import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  type RideStatus,
  type PaymentMethod,
  triggersChironCall,
  validateTransition,
} from "@/lib/rideStateMachine";
import { sendChironRequest } from "@/lib/chironApi";
import type { ChironTaxiritRequest, DriverConfig } from "@/types/driver";
import type { DriverRide } from "@/hooks/useDriverRides";
import { toast } from "sonner";

interface ActionContext {
  config: DriverConfig;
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

  /** Start (assigned → started). Chiron 'vertrek'. */
  const start = useCallback(
    async (ride: DriverRide) => {
      if (!ctx.position) {
        toast.error("GPS positie niet beschikbaar");
        return false;
      }
      setBusyRideId(ride.id);
      try {
        const direction = triggersChironCall(ride.ride_status, "started");
        const now = new Date().toISOString();

        if (direction === "vertrek") {
          const payload: ChironTaxiritRequest = {
            rideId: ride.id,
            ritnummer: ride.ritnummer,
            status: "vertrek",
            nummerplaatVoertuig: ctx.config.nummerplaat,
            bestuurderspasnummer: ctx.config.bestuurderspasnummer,
            kboNummerExploitant: ctx.config.kboNummer,
            vertrektijdstip: now,
            vertrekpuntLengtegraad: ctx.position.longitude,
            vertrekpuntBreedtegraad: ctx.position.latitude,
            companyId: ctx.config.companyId,
          };
          const result = await sendChironRequest(payload, ctx.isOnline);
          if (result.success && result.warning) {
            toast.warning(`Rit verzonden met waarschuwing: ${result.warning}`, { duration: 10000 });
          }
          if (!result.success) {
            // Chiron heeft het vertrek ontvangen maar het moet gecorrigeerd worden:
            // chauffeur rijdt verder, manager krijgt de taak (rit staat gemarkeerd).
            if (result.state === "needs_correction") {
              toast.warning("Rit gestart — Chiron meldt een fout die uw manager moet corrigeren.", { duration: 12000 });
            } else {
              toast.error(result.error || "Chiron vertrek mislukt", { duration: 12000 });
              return false;
            }
          }
        }

        const ok = await updateStatus(ride, "started", {
          start_time: now,
          start_lat: ctx.position.latitude,
          start_lng: ctx.position.longitude,
          chiron_status: "vertrek",
        });
        if (ok) toast.success("Rit gestart");
        return ok;
      } finally {
        setBusyRideId(null);
      }
    },
    [ctx, updateStatus],
  );

  /** Voltooi (started/arrived → completed). Chiron 'aankomst'. */
  const complete = useCallback(
    async (ride: DriverRide, input: CompletionInput) => {
      if (!ctx.position) {
        toast.error("GPS positie niet beschikbaar");
        return false;
      }
      setBusyRideId(ride.id);
      try {
        const direction = triggersChironCall(ride.ride_status, "completed");
        const now = new Date().toISOString();

        if (direction === "aankomst") {
          const payload: ChironTaxiritRequest = {
            rideId: ride.id,
            ritnummer: ride.ritnummer,
            status: "aankomst",
            nummerplaatVoertuig: ctx.config.nummerplaat,
            bestuurderspasnummer: ctx.config.bestuurderspasnummer,
            kboNummerExploitant: ctx.config.kboNummer,
            aankomsttijdstip: now,
            aankomstpuntLengtegraad: ctx.position.longitude,
            aankomstpuntBreedtegraad: ctx.position.latitude,
            companyId: ctx.config.companyId,
            afstandKm: input.afstandKm,
            kostprijsEur: input.priceEur,
            contractnummer: input.contractnummer,
            contractant: input.contractant,
            betaalwijze: input.paymentMethod,
          };
          const result = await sendChironRequest(payload, ctx.isOnline);
          if (result.success && result.warning) {
            toast.warning(`Rit verzonden met waarschuwing: ${result.warning}`, { duration: 10000 });
          }
          if (!result.success) {
            // Permanente afwijzing: rit lokaal afsluiten met foutmarkering
            // zodat de chauffeur niet vastloopt.  Manager ziet fout in ritten-tab.
            if (result.permanent) {
              const ok = await updateStatus(ride, "completed", {
                end_time: now,
                end_lat: ctx.position.latitude,
                end_lng: ctx.position.longitude,
                completed_at: now,
                price_eur: input.priceEur,
                payment_method: input.paymentMethod,
                afstand_km: input.afstandKm ?? null,
                kostprijs_eur: input.priceEur,
                contractnummer: input.contractnummer ?? null,
                contractant: input.contractant ?? null,
                is_error: true,
                manager_note: `Chiron afgewezen: ${result.error ?? "onbekende fout"}`,
              });
              if (ok) {
                toast.warning(
                  "Rit lokaal afgesloten — Chiron heeft de rit afgewezen. Uw manager wordt genotificeerd.",
                  { duration: 12000 },
                );
              }
              return ok;
            }
            // Transiente fout: driver kan opnieuw proberen.
            toast.error(result.error || "Chiron aankomst mislukt", { duration: 12000 });
            return false;
          }
        }

        const ok = await updateStatus(ride, "completed", {
          end_time: now,
          end_lat: ctx.position.latitude,
          end_lng: ctx.position.longitude,
          completed_at: now,
          price_eur: input.priceEur,
          payment_method: input.paymentMethod,
          afstand_km: input.afstandKm ?? null,
          kostprijs_eur: input.priceEur,
          contractnummer: input.contractnummer ?? null,
          contractant: input.contractant ?? null,
          chiron_status: "aankomst",
        });
        if (ok) toast.success("Rit voltooid");
        return ok;
      } finally {
        setBusyRideId(null);
      }
    },
    [ctx, updateStatus],
  );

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

  return { claim, start, complete, cancel, busyRideId };
}
