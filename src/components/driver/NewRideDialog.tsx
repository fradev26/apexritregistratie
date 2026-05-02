/**
 * Quick Book Ride dialog voor chauffeurs.
 *
 * Bewust minimalistisch (zie screenshot): chauffeurs hebben in het veld geen
 * tijd voor klantbeheer. Klanten/contracten/CRM zijn voor managers
 * (zie ManagerNewRideDialog + Customers tab).
 *
 * Layout:
 *  - Pickup adres (verplicht) + "Mijn locatie" snelknop
 *  - Bestemming (optioneel) + "Mijn locatie" snelknop
 *  - Prijs in EUR (optioneel)
 *  - Collapsible "Minimaal" sectie: datum, tijd, passagiers, notities
 *
 * Passagiers + notities worden opgeslagen in `manager_note` (er zijn geen
 * dedicated kolommen). Rit wordt direct als 'assigned' aan deze chauffeur
 * aangemaakt zonder klant.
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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Phone,
  MapPin,
  Navigation,
  Crosshair,
  Euro,
  ChevronDown,
  Users,
  StickyNote,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { generateRitnummer } from "@/lib/chironApi";
import { useCompanyPricing } from "@/hooks/useCompanyPricing";
import { calculateRidePrice, formatEuro } from "@/lib/pricing";
import { parsePriceInput } from "@/lib/priceInput";
import { PriceInput } from "@/components/ui/price-input";
import type { DriverConfig } from "@/types/driver";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const schema = z.object({
  pickup_address: z.string().trim().min(1).max(255),
  dropoff_address: z.string().trim().max(255).optional().or(z.literal("")),
  date: z.string().optional(),
  time: z.string().optional(),
  price_eur: z.number().min(0).max(99999).optional().nullable(),
  passengers: z.number().int().min(1).max(8),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

interface Props {
  open: boolean;
  onClose: () => void;
  config: DriverConfig;
  onCreated?: () => void;
}

const PASSENGER_OPTIONS = [1, 2, 3, 4] as const;

function todayDateString() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function nowTimeString() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function NewRideDialog({ open, onClose, config, onCreated }: Props) {
  const { t } = useTranslation();
  const { config: pricing } = useCompanyPricing(config.companyId);

  const [pickupAddress, setPickupAddress] = useState("");
  const [dropoffAddress, setDropoffAddress] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [priceEur, setPriceEur] = useState<string>("");
  const [passengers, setPassengers] = useState<number>(1);
  const [notes, setNotes] = useState("");
  const [extendedOpen, setExtendedOpen] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState<"pickup" | "dropoff" | "time" | null>(null);

  // Voorgevulde prijs op basis van tarieven (start_fee of min_price; km/min nog 0)
  const suggestedPrice = useMemo(
    () => calculateRidePrice(pricing, 0, 0),
    [pricing],
  );

  // Reset on open
  useEffect(() => {
    if (open) {
      setPickupAddress("");
      setDropoffAddress("");
      setDate(todayDateString());
      setTime(nowTimeString());
      setPriceEur(suggestedPrice > 0 ? suggestedPrice.toFixed(2) : "");
      setPassengers(1);
      setNotes("");
      setExtendedOpen(true);
      setSubmitting(false);
      setLocating(null);
    }
  }, [open, suggestedPrice]);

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

  const setNow = () => {
    setDate(todayDateString());
    setTime(nowTimeString());
  };

  const canSubmit = useMemo(() => {
    if (submitting) return false;
    if (!pickupAddress.trim()) return false;
    return true;
  }, [submitting, pickupAddress]);

  const handleSubmit = async () => {
    let priceNum: number | null = null;
    if (priceEur.trim()) {
      const parsedPrice = parsePriceInput(priceEur);
      if (!parsedPrice.ok) {
        toast.error(t("common.price.invalidFormat"));
        return;
      }
      priceNum = parsedPrice.value;
      // Reflect normalisatie in UI ("12,5" → "12.50")
      if (parsedPrice.formatted !== priceEur) setPriceEur(parsedPrice.formatted);
    }
    const parsed = schema.safeParse({
      pickup_address: pickupAddress,
      dropoff_address: dropoffAddress,
      date,
      time,
      price_eur: priceNum,
      passengers,
      notes,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }

    setSubmitting(true);
    try {
      const ritnummer = generateRitnummer();
      // Combine date + time → ISO. Fallback: now.
      let pickupIso: string | null = null;
      if (date && time) {
        const dt = new Date(`${date}T${time}`);
        if (!isNaN(dt.getTime())) pickupIso = dt.toISOString();
      }
      const userId = (await supabase.auth.getUser()).data.user?.id;

      // Stash passengers + notes in manager_note (geen dedicated kolommen).
      const noteParts: string[] = [];
      noteParts.push(`pax:${passengers}`);
      if (notes.trim()) noteParts.push(notes.trim());
      const managerNote = noteParts.join(" — ");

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
        manager_note: managerNote,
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
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => useCurrentLocation("pickup")}
              disabled={locating === "pickup"}
              className="gap-1.5"
            >
              <Crosshair className="h-3.5 w-3.5" />
              {locating === "pickup"
                ? t("driver.newRide.locating")
                : t("driver.newRide.myLocation")}
            </Button>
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
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => useCurrentLocation("dropoff")}
              disabled={locating === "dropoff"}
              className="gap-1.5"
            >
              <Crosshair className="h-3.5 w-3.5" />
              {locating === "dropoff"
                ? t("driver.newRide.locating")
                : t("driver.newRide.myLocation")}
            </Button>
          </div>

          {/* Price */}
          <div className="space-y-2">
            <Label htmlFor="price" className="flex items-center gap-1.5">
              <Euro className="h-4 w-4" />
              {t("driver.newRide.ridePrice")}
            </Label>
            <PriceInput
              id="price"
              value={priceEur}
              onChange={setPriceEur}
              className="text-lg font-semibold"
            />
            {suggestedPrice > 0 && (
              <p className="text-xs text-muted-foreground">
                {t("driver.newRide.suggestedFromTariffs", { amount: formatEuro(suggestedPrice) })}
              </p>
            )}
          </div>

          {/* Extended (collapsible, default open zoals screenshot) */}
          <Collapsible open={extendedOpen} onOpenChange={setExtendedOpen}>
            <CollapsibleTrigger asChild>
              <Button
                variant="secondary"
                size="sm"
                className="w-full justify-center gap-1"
              >
                <ChevronDown
                  className={cn(
                    "h-4 w-4 transition-transform",
                    extendedOpen && "rotate-180",
                  )}
                />
                {t("driver.newRide.minimal")}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-4 pt-4">
              {/* Date + Time + now-shortcut */}
              <div className="grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
                <div className="space-y-2">
                  <Label htmlFor="date">{t("driver.newRide.date")}</Label>
                  <Input
                    id="date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="time">{t("driver.newRide.time")}</Label>
                  <Input
                    id="time"
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={setNow}
                  aria-label={t("driver.newRide.pickupTimeHint")}
                >
                  <Crosshair className="h-4 w-4" />
                </Button>
              </div>

              {/* Passengers */}
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <Users className="h-4 w-4" />
                  {t("driver.newRide.passengers")}
                </Label>
                <div className="grid grid-cols-4 gap-2">
                  {PASSENGER_OPTIONS.map((n) => {
                    const selected = passengers === n || (n === 4 && passengers >= 4);
                    return (
                      <Button
                        key={n}
                        type="button"
                        variant={selected ? "default" : "outline"}
                        onClick={() => setPassengers(n === 4 ? 4 : n)}
                        className="h-11"
                      >
                        {n === 4 ? "4+" : n}
                      </Button>
                    );
                  })}
                </div>
              </div>

              {/* Notes */}
              <div className="space-y-2">
                <Label htmlFor="notes" className="flex items-center gap-1.5">
                  <StickyNote className="h-4 w-4" />
                  {t("driver.newRide.notes")}
                </Label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder={t("driver.newRide.notesPlaceholder")}
                />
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
