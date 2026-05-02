/**
 * Quick Book Ride dialog voor chauffeurs.
 *
 * Bewust minimalistisch: chauffeurs hebben in het veld geen tijd voor klantbeheer.
 * Klanten/contracten/CRM zijn voor managers (zie ManagerNewRideDialog + Customers tab).
 *
 * Velden:
 * - Pickup adres (verplicht) + "Mijn locatie" snelknop (geolocation)
 * - Bestemming (optioneel) + "Mijn locatie" snelknop
 * - Prijs in EUR (optioneel)
 * - Extended (collapsible): geplande ophaaltijd
 *
 * Rit wordt direct als 'assigned' aan deze chauffeur aangemaakt zonder klant.
 */
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Phone, MapPin, Navigation, Crosshair, Euro, ChevronDown, Zap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { generateRitnummer } from "@/lib/chironApi";
import type { DriverConfig } from "@/types/driver";
import { toast } from "sonner";

const schema = z.object({
  pickup_address: z.string().trim().min(1).max(255),
  dropoff_address: z.string().trim().max(255).optional().or(z.literal("")),
  pickup_time: z.string().optional(),
  price_eur: z.number().min(0).max(99999).optional().nullable(),
});

interface Props {
  open: boolean;
  onClose: () => void;
  config: DriverConfig;
  onCreated?: () => void;
}

export function NewRideDialog({ open, onClose, config, onCreated }: Props) {
  const { t } = useTranslation();

  const [pickupAddress, setPickupAddress] = useState("");
  const [dropoffAddress, setDropoffAddress] = useState("");
  const [pickupTime, setPickupTime] = useState("");
  const [priceEur, setPriceEur] = useState<string>("");
  const [extendedOpen, setExtendedOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState<"pickup" | "dropoff" | null>(null);

  // Reset on open
  useEffect(() => {
    if (open) {
      setPickupAddress("");
      setDropoffAddress("");
      setPickupTime("");
      setPriceEur("");
      setExtendedOpen(false);
      setSubmitting(false);
      setLocating(null);
    }
  }, [open]);

  const useCurrentLocation = (target: "pickup" | "dropoff") => {
    if (!navigator.geolocation) {
      toast.error(t("driver.newRide.geoNotSupported"));
      return;
    }
    setLocating(target);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const value = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
        if (target === "pickup") setPickupAddress(value);
        else setDropoffAddress(value);
        setLocating(null);
      },
      () => {
        toast.error(t("driver.newRide.geoFailed"));
        setLocating(null);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleQuickPickup = () => {
    useCurrentLocation("pickup");
  };

  const canSubmit = useMemo(() => {
    if (submitting) return false;
    if (!pickupAddress.trim()) return false;
    return true;
  }, [submitting, pickupAddress]);

  const handleSubmit = async () => {
    const priceNum = priceEur ? parseFloat(priceEur.replace(",", ".")) : null;
    const parsed = schema.safeParse({
      pickup_address: pickupAddress,
      dropoff_address: dropoffAddress,
      pickup_time: pickupTime,
      price_eur: priceNum,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }

    setSubmitting(true);
    try {
      const ritnummer = generateRitnummer();
      const pickupIso = pickupTime ? new Date(pickupTime).toISOString() : null;
      const userId = (await supabase.auth.getUser()).data.user?.id;

      const { error } = await supabase.from("rides").insert({
        ritnummer,
        company_id: config.companyId,
        driver_id: config.driverId,
        vehicle_id: config.vehicleId || null,
        customer_id: null, // chauffeurs maken altijd anonieme/quick ritten
        pickup_address: pickupAddress.trim(),
        dropoff_address: dropoffAddress.trim() || null,
        pickup_time: pickupIso,
        price_eur: priceNum,
        ride_status: "assigned",
        assigned_at: new Date().toISOString(),
        created_by: userId,
        created_by_role: "driver",
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      toast.success(t("driver.newRide.created"));
      onCreated?.();
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && !submitting && onClose()}>
      <DialogContent className="max-w-md max-h-[92vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Phone className="h-5 w-5" />
            {t("driver.newRide.quickBookTitle")}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t("driver.newRide.quickBookDescription")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-5 -mx-6 px-6">
          {/* Quick pickup snelknop */}
          <Button
            type="button"
            variant="outline"
            className="w-full gap-2 h-12"
            onClick={handleQuickPickup}
            disabled={locating === "pickup"}
          >
            <Zap className="h-4 w-4" />
            {locating === "pickup"
              ? t("driver.newRide.locating")
              : t("driver.newRide.quickPickup")}
          </Button>

          {/* Pickup */}
          <div className="space-y-2">
            <Label htmlFor="pickup">{t("driver.newRide.pickupAddress")}</Label>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-success" />
              <Input
                id="pickup"
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                maxLength={255}
                placeholder={t("driver.newRide.pickupPlaceholderShort")}
                className="pl-9"
              />
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => useCurrentLocation("pickup")}
                disabled={locating === "pickup"}
                className="gap-1.5"
              >
                <Crosshair className="h-3.5 w-3.5" />
                {t("driver.newRide.myLocation")}
              </Button>
            </div>
          </div>

          {/* Dropoff */}
          <div className="space-y-2">
            <Label htmlFor="dropoff">{t("driver.newRide.destination")}</Label>
            <div className="relative">
              <Navigation className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="dropoff"
                value={dropoffAddress}
                onChange={(e) => setDropoffAddress(e.target.value)}
                maxLength={255}
                placeholder={t("driver.newRide.dropoffPlaceholderShort")}
                className="pl-9"
              />
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => useCurrentLocation("dropoff")}
                disabled={locating === "dropoff"}
                className="gap-1.5"
              >
                <Crosshair className="h-3.5 w-3.5" />
                {t("driver.newRide.myLocation")}
              </Button>
            </div>
          </div>

          {/* Price */}
          <div className="space-y-2">
            <Label htmlFor="price" className="flex items-center gap-1.5">
              <Euro className="h-4 w-4" />
              {t("driver.newRide.ridePrice")}
            </Label>
            <Input
              id="price"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              value={priceEur}
              onChange={(e) => setPriceEur(e.target.value)}
              placeholder="0.00"
              className="text-lg font-semibold"
            />
          </div>

          {/* Extended */}
          <Collapsible open={extendedOpen} onOpenChange={setExtendedOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="w-full justify-center gap-1">
                <ChevronDown className={`h-4 w-4 transition-transform ${extendedOpen ? "rotate-180" : ""}`} />
                {t("driver.newRide.extended")}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-3 pt-2">
              <div className="space-y-2">
                <Label htmlFor="pickup-time">{t("driver.newRide.pickupTime")}</Label>
                <Input
                  id="pickup-time"
                  type="datetime-local"
                  value={pickupTime}
                  onChange={(e) => setPickupTime(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">{t("driver.newRide.pickupTimeHint")}</p>
              </div>
            </CollapsibleContent>
          </Collapsible>
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-col sm:gap-2">
          <Button onClick={handleSubmit} disabled={!canSubmit} className="w-full h-12">
            {submitting ? t("common.saving") : t("driver.newRide.bookRide")}
          </Button>
          <Button variant="outline" onClick={onClose} disabled={submitting} className="w-full">
            {t("common.cancel")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
