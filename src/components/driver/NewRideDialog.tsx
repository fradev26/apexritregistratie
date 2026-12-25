/**
 * Quick Book Ride dialog voor chauffeurs.
 *
 * Bewust minimalistisch: chauffeurs hebben in het veld geen tijd voor klantbeheer.
 * Klanten/contracten/CRM zijn voor managers (zie ManagerNewRideDialog + Customers tab).
 *
 * Routing & prijs:
 *  - Adresvelden gebruiken Mapbox autocomplete via `AddressAutocomplete`.
 *  - Zodra zowel pickup als dropoff een geldige Place hebben → `useRoute` haalt
 *    afstand + duur op via Mapbox Directions (driving-traffic).
 *  - Prijs wordt automatisch gevuld via `calculateRidePrice(pricing, km, min)`.
 *  - Manuele edit blijft staan tot een adres wijzigt (dan opnieuw auto-fill).
 *  - Submit is geblokkeerd tot er een geldige route is.
 */
import { useEffect, useMemo, useRef, useState } from "react";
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
  Crosshair,
  Euro,
  ChevronDown,
  Users,
  StickyNote,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { generateRitnummer } from "@/lib/chironApi";
import { useCompanyPricing } from "@/hooks/useCompanyPricing";
import { calculateRidePrice, formatEuro } from "@/lib/pricing";
import { parsePriceInput } from "@/lib/priceInput";
import { PriceInput } from "@/components/ui/price-input";
import { AddressAutocomplete } from "@/components/ui/address-autocomplete";
import { CustomerQuickPicker } from "@/components/driver/CustomerQuickPicker";
import type { Customer } from "@/hooks/useCustomers";
import { useRoute } from "@/hooks/useRoute";
import type { Place } from "@/lib/mapsClient";
import type { DriverConfig } from "@/types/driver";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useCanStartRides } from "@/hooks/useCanStartRides";
import { MissingExploitatieBanner } from "@/components/shared/MissingExploitatieBanner";

const schema = z.object({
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
  const { canStartRides, loading: gateLoading } = useCanStartRides(config.companyId);

  const [pickup, setPickup] = useState<Place | null>(null);
  const [dropoff, setDropoff] = useState<Place | null>(null);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [priceEur, setPriceEur] = useState<string>("");
  const [priceManuallyEdited, setPriceManuallyEdited] = useState(false);
  const [passengers, setPassengers] = useState<number>(1);
  const [notes, setNotes] = useState("");
  const [extendedOpen, setExtendedOpen] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const lastAutoPrice = useRef<string>("");

  const { route, status: routeStatus } = useRoute(pickup, dropoff);

  // Reset on open
  useEffect(() => {
    if (open) {
      setPickup(null);
      setDropoff(null);
      setDate(todayDateString());
      setTime(nowTimeString());
      setPriceEur("");
      setPriceManuallyEdited(false);
      setPassengers(1);
      setNotes("");
      setExtendedOpen(true);
      setSubmitting(false);
      lastAutoPrice.current = "";
      setCustomer(null);
    }
  }, [open]);

  // Reset manual edit flag wanneer adres wijzigt → volgende route triggert auto-fill
  useEffect(() => {
    setPriceManuallyEdited(false);
  }, [pickup?.lng, pickup?.lat, dropoff?.lng, dropoff?.lat]);

  // Auto-fill prijs wanneer route binnenkomt
  useEffect(() => {
    if (routeStatus !== "ok" || !route) return;
    if (priceManuallyEdited) return;
    const auto = calculateRidePrice(pricing, route.distanceKm, route.durationMin);
    const formatted = auto.toFixed(2);
    lastAutoPrice.current = formatted;
    setPriceEur(formatted);
  }, [route, routeStatus, pricing, priceManuallyEdited]);

  const handlePriceChange = (v: string) => {
    setPriceEur(v);
    if (v !== lastAutoPrice.current) setPriceManuallyEdited(true);
  };

  const setNow = () => {
    setDate(todayDateString());
    setTime(nowTimeString());
  };

  const canSubmit = useMemo(() => {
    if (submitting) return false;
    if (!canStartRides) return false;
    if (!pickup || !dropoff) return false;
    if (routeStatus !== "ok") return false;
    return true;
  }, [submitting, canStartRides, pickup, dropoff, routeStatus]);

  const handleSubmit = async () => {
    if (!canStartRides) {
      toast.error(t("common.missingExploitatie.title"), {
        description: t("common.missingExploitatie.driverDescription"),
      });
      return;
    }
    if (!pickup || !dropoff) {
      toast.error(t("driver.newRide.routeRequired"));
      return;
    }
    if (routeStatus !== "ok" || !route) {
      toast.error(t("driver.newRide.routeRequired"));
      return;
    }

    let priceNum: number | null = null;
    if (priceEur.trim()) {
      const parsedPrice = parsePriceInput(priceEur);
      if (!parsedPrice.ok) {
        toast.error(t("common.price.invalidFormat"));
        return;
      }
      priceNum = parsedPrice.value;
      if (parsedPrice.formatted !== priceEur) setPriceEur(parsedPrice.formatted);
    }
    const parsed = schema.safeParse({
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
      let pickupIso: string | null = null;
      if (date && time) {
        const dt = new Date(`${date}T${time}`);
        if (!isNaN(dt.getTime())) pickupIso = dt.toISOString();
      }
      const userId = (await supabase.auth.getUser()).data.user?.id;

      const noteParts: string[] = [];
      noteParts.push(`pax:${passengers}`);
      noteParts.push(`route:${route.distanceKm}km/${route.durationMin}min`);
      if (notes.trim()) noteParts.push(notes.trim());
      const managerNote = noteParts.join(" — ");

      const { error } = await supabase.from("rides").insert({
        ritnummer,
        company_id: config.companyId,
        driver_id: config.driverId,
        vehicle_id: config.vehicleId || null,
        customer_id: customer?.id ?? null,
        pickup_address: pickup.address,
        dropoff_address: dropoff.address,
        pickup_lat: pickup.lat,
        pickup_lng: pickup.lng,
        dropoff_lat: dropoff.lat,
        dropoff_lng: dropoff.lng,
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

  // Pickup proximity helps suggest dropoffs near pickup
  const dropoffProximity: [number, number] | undefined = pickup
    ? [pickup.lng, pickup.lat]
    : undefined;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && !submitting && onClose()}>
      <DialogContent className="max-w-md max-h-safe-dialog flex flex-col">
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
          {!gateLoading && !canStartRides && (
            <MissingExploitatieBanner variant="driver" />
          )}
          {/* Pickup */}
          <div className="space-y-2">
            <Label htmlFor="pickup">{t("driver.newRide.pickupAddress")}</Label>
            <AddressAutocomplete
              id="pickup"
              value={pickup}
              onChange={setPickup}
              placeholder={t("driver.newRide.pickupPlaceholderShort")}
              iconClassName="text-success"
            />
          </div>

          {/* Dropoff */}
          <div className="space-y-2">
            <Label htmlFor="dropoff">{t("driver.newRide.destination")}</Label>
            <AddressAutocomplete
              id="dropoff"
              value={dropoff}
              onChange={setDropoff}
              placeholder={t("driver.newRide.dropoffPlaceholderShort")}
              proximity={dropoffProximity}
              iconClassName="text-muted-foreground"
            />

            {/* Route summary */}
            {pickup && dropoff && (
              <div
                className="text-xs flex items-center gap-1.5"
                aria-live="polite"
              >
                {routeStatus === "loading" && (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                    <span className="text-muted-foreground">
                      {t("driver.newRide.routeCalculating")}
                    </span>
                  </>
                )}
                {routeStatus === "ok" && route && (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                    <span className="text-foreground font-medium">
                      {t("driver.newRide.routeSummary", {
                        km: route.distanceKm.toFixed(1).replace(".", ","),
                        min: route.durationMin,
                      })}
                    </span>
                  </>
                )}
                {routeStatus === "error" && (
                  <>
                    <AlertCircle className="h-3.5 w-3.5 text-destructive" />
                    <span className="text-destructive">
                      {t("driver.newRide.routeUnavailable")}
                    </span>
                  </>
                )}
              </div>
            )}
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
              onChange={handlePriceChange}
              className="text-lg font-semibold"
            />
            {routeStatus === "ok" && !priceManuallyEdited && priceEur && (
              <p className="text-xs text-muted-foreground">
                {t("driver.newRide.priceAutoCalculated", {
                  amount: formatEuro(parseFloat(priceEur) || 0),
                })}
              </p>
            )}
            {priceManuallyEdited && (
              <p className="text-xs text-muted-foreground">
                {t("driver.newRide.priceManualOverride")}
              </p>
            )}
          </div>

          {/* Customer (optional) — direct onder ritprijs */}
          <CustomerQuickPicker
            companyId={config.companyId}
            value={customer}
            onChange={setCustomer}
            disabled={submitting}
          />

          {/* Extended */}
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
              <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_auto] gap-2 items-end">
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
