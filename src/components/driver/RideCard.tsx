import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin, Clock, User, Phone, Play, CheckCircle2, X, Hand } from "lucide-react";
import {
  STATUS_BADGE_VARIANTS,
  type RideStatus,
} from "@/lib/rideStateMachine";
import type { DriverRide } from "@/hooks/useDriverRides";

interface Props {
  ride: DriverRide;
  variant: "mine" | "pool";
  busy: boolean;
  startDisabled?: boolean;
  /** Laatste startfout voor deze rit (blijft staan tot een nieuwe poging). */
  errorMessage?: string | null;
  onStart?: (r: DriverRide) => void;
  onComplete?: (r: DriverRide) => void;
  onCancel?: (r: DriverRide) => void;
  onClaim?: (r: DriverRide) => void;
}

export function RideCard({ ride, variant, busy, startDisabled = false, errorMessage = null, onStart, onComplete, onCancel, onClaim }: Props) {
  const { t } = useTranslation();
  const status = ride.ride_status as RideStatus;

  const formatTime = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString(undefined, { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" }) : "—";

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="font-mono">#{ride.ritnummer}</span>
              <Badge variant={STATUS_BADGE_VARIANTS[status]}>
                {t(`driver.rideStatus.${status}`)}
              </Badge>
            </div>
            {ride.customers?.name && (
              <div className="mt-2 flex items-center gap-2 text-sm font-medium">
                <User className="h-4 w-4 text-muted-foreground" aria-hidden />
                <span className="truncate">{ride.customers.name}</span>
                {ride.customers.phone && (
                  <a href={`tel:${ride.customers.phone}`} className="ml-auto text-primary inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" /> {ride.customers.phone}
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-1.5 text-sm">
          {ride.pickup_address && (
            <div className="flex items-start gap-2">
              <MapPin className="h-4 w-4 mt-0.5 text-success shrink-0" aria-hidden />
              <span className="text-foreground">{ride.pickup_address}</span>
            </div>
          )}
          {ride.dropoff_address && (
            <div className="flex items-start gap-2">
              <MapPin className="h-4 w-4 mt-0.5 text-destructive shrink-0" aria-hidden />
              <span className="text-foreground">{ride.dropoff_address}</span>
            </div>
          )}
          {ride.pickup_time && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Clock className="h-4 w-4" aria-hidden />
              <span>{formatTime(ride.pickup_time)}</span>
            </div>
          )}
        </div>

        {errorMessage && variant === "mine" && status === "assigned" && (
          <p role="alert" className="rounded-md border border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {t("driver.startError.title")}: {errorMessage}
          </p>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          {variant === "pool" && (
            <Button disabled={busy} onClick={() => onClaim?.(ride)} className="h-12 flex-1 text-base font-semibold">
              <Hand aria-hidden /> {t("driver.actions.claim")}
            </Button>
          )}
          {variant === "mine" && status === "assigned" && (
            <>
              <Button disabled={busy || startDisabled} onClick={() => onStart?.(ride)} className="h-12 flex-1 text-base font-semibold">
                <Play aria-hidden /> {t("driver.actions.start")}
              </Button>
              <Button size="icon" variant="outline" className="h-12 w-12" aria-label={t("driver.cancelTrip")} disabled={busy} onClick={() => onCancel?.(ride)}>
                <X className="h-4 w-4" />
              </Button>
            </>
          )}
          {variant === "mine" && (status === "started" || status === "arrived") && (
            <>
              <Button disabled={busy} onClick={() => onComplete?.(ride)} className="h-12 flex-1 text-base font-semibold">
                <CheckCircle2 aria-hidden /> {t("driver.actions.complete")}
              </Button>
              <Button size="icon" variant="outline" className="h-12 w-12" aria-label={t("driver.cancelTrip")} disabled={busy} onClick={() => onCancel?.(ride)}>
                <X className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
