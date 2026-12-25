/**
 * Manager Dispatch Tab — hybride view voor live ritbeheer.
 *
 * Layout:
 *  - Hoofd: tabel met actieve ritten (filterbaar per status)
 *  - Side panel: live dispatch — online chauffeurs + ongeclaimde pool ritten
 *  - FAB "+ Nieuwe rit" rechts onder
 *
 * Acties per rit (manager):
 *  - Toewijzen aan chauffeur (popover met smart suggesties)
 *  - Naar pool gooien (driver_id = null)
 *  - Annuleren
 * Alleen state-mutaties; chauffeurs starten/voltooien zelf.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, Hand, UserPlus, X, Circle, RefreshCw, MapPin, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useManagerDispatch, useDriverSuggestions, type DispatchRide } from "@/hooks/useManagerDispatch";
import { ManagerNewRideDialog } from "@/components/manager/dispatch/ManagerNewRideDialog";
import {
  STATUS_BADGE_VARIANTS,
  type RideStatus,
} from "@/lib/rideStateMachine";
import { toast } from "sonner";

interface Props {
  companyId: string;
}

const STATUS_FILTERS: Array<RideStatus | "all"> = ["all", "draft", "assigned", "started", "arrived"];

export function DispatchTab({ companyId }: Props) {
  const { t } = useTranslation();
  const { rides, grouped, loading, refetch } = useManagerDispatch(companyId);
  const { suggestions, refetch: refetchSugg } = useDriverSuggestions(companyId);

  const [statusFilter, setStatusFilter] = useState<RideStatus | "all">("all");
  const [newRideOpen, setNewRideOpen] = useState(false);
  const [cancellingRide, setCancellingRide] = useState<DispatchRide | null>(null);

  const filteredRides = useMemo(() => {
    if (statusFilter === "all") return rides;
    return rides.filter((r) => r.ride_status === statusFilter);
  }, [rides, statusFilter]);

  const onlineDrivers = useMemo(
    () => suggestions.filter((s) => s.is_online),
    [suggestions],
  );
  const poolRides = grouped.assigned.filter((r) => !r.driver_id);

  const assignDriver = async (ride: DispatchRide, driverId: string, vehicleId: string | null) => {
    const { error } = await supabase
      .from("rides")
      .update({
        driver_id: driverId,
        vehicle_id: vehicleId,
        ride_status: "assigned",
        assigned_at: new Date().toISOString(),
      })
      .eq("id", ride.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t("manager.dispatch.assignedToDriver"));
    refetch();
    refetchSugg();
  };

  const moveToPool = async (ride: DispatchRide) => {
    const { error } = await supabase
      .from("rides")
      .update({ driver_id: null, vehicle_id: null, assigned_at: null })
      .eq("id", ride.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t("manager.dispatch.sentToPool"));
    refetch();
  };

  const cancelRide = async (ride: DispatchRide) => {
    const { error } = await supabase
      .from("rides")
      .update({ ride_status: "cancelled", cancelled_at: new Date().toISOString() })
      .eq("id", ride.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t("manager.dispatch.cancelled"));
    refetch();
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">{t("manager.dispatch.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("manager.dispatch.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => { refetch(); refetchSugg(); }}>
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button onClick={() => setNewRideOpen(true)}>
            <Plus className="h-4 w-4 mr-1" /> {t("manager.dispatch.newRide")}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 2xl:grid-cols-[minmax(0,1fr)_300px]">
        {/* Hoofdtabel */}
        <Card>
          <CardHeader className="pb-3">
            <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as RideStatus | "all")}>
              <TabsList className="flex w-full justify-start overflow-x-auto lg:grid lg:grid-cols-5">
                {STATUS_FILTERS.map((s) => (
                  <TabsTrigger key={s} value={s} className="shrink-0 text-xs">
                    {s === "all" ? t("manager.dispatch.allRides") : t(`driver.rideStatus.${s}`)}
                    {s !== "all" && grouped[s]?.length > 0 && (
                      <span className="ml-1 text-muted-foreground">({grouped[s].length})</span>
                    )}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <p className="p-8 text-center text-muted-foreground">{t("common.loading")}</p>
            ) : filteredRides.length === 0 ? (
              <p className="p-8 text-center text-muted-foreground">{t("manager.dispatch.noActiveRides")}</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("manager.dispatch.col.ritnummer")}</TableHead>
                      <TableHead>{t("manager.dispatch.col.customer")}</TableHead>
                      <TableHead>{t("manager.dispatch.col.route")}</TableHead>
                      <TableHead>{t("manager.dispatch.col.driver")}</TableHead>
                      <TableHead>{t("manager.dispatch.col.pickupTime")}</TableHead>
                      <TableHead>{t("manager.dispatch.col.status")}</TableHead>
                      <TableHead className="text-right">{t("manager.dispatch.col.actions")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRides.map((ride) => (
                      <RideRow
                        key={ride.id}
                        ride={ride}
                        suggestions={suggestions}
                        onAssign={assignDriver}
                        onPool={moveToPool}
                        onCancel={() => setCancellingRide(ride)}
                      />
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Live panel: naast de tabel op brede schermen, anders eronder */}
        <div className="grid content-start gap-4 md:grid-cols-2 2xl:grid-cols-1">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center justify-between">
                {t("manager.dispatch.liveDrivers")}
                <Badge variant="secondary">{onlineDrivers.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 max-h-72 overflow-y-auto">
              {onlineDrivers.length === 0 ? (
                <p className="p-4 text-xs text-muted-foreground text-center">{t("manager.dispatch.noOnlineDrivers")}</p>
              ) : (
                <ul className="divide-y">
                  {onlineDrivers.map((d) => (
                    <li key={d.driver_id} className="p-3 flex items-center gap-2">
                      <Circle className={`h-2.5 w-2.5 ${d.has_active_ride ? "text-warning fill-warning" : "text-success fill-success"}`} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{d.driver_name}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {d.nummerplaat ?? t("manager.dispatch.noVehicle")}
                          {d.has_active_ride && ` · ${t("manager.dispatch.busy")}`}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center justify-between">
                {t("manager.dispatch.poolPanel")}
                <Badge variant={poolRides.length > 0 ? "default" : "secondary"}>{poolRides.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 max-h-72 overflow-y-auto">
              {poolRides.length === 0 ? (
                <p className="p-4 text-xs text-muted-foreground text-center">{t("manager.dispatch.poolEmpty")}</p>
              ) : (
                <ul className="divide-y">
                  {poolRides.map((r) => (
                    <li key={r.id} className="p-3 text-xs space-y-0.5">
                      <p className="font-mono text-muted-foreground">#{r.ritnummer}</p>
                      <p className="font-medium truncate">{r.customers?.name ?? t("driver.newRide.anonymous")}</p>
                      <p className="text-muted-foreground truncate">{r.pickup_address}</p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Dialogs */}
      <ManagerNewRideDialog
        open={newRideOpen}
        onClose={() => setNewRideOpen(false)}
        companyId={companyId}
        onCreated={() => { refetch(); refetchSugg(); }}
      />

      <AlertDialog open={!!cancellingRide} onOpenChange={(v) => !v && setCancellingRide(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("manager.dispatch.cancelTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("manager.dispatch.cancelDescription", { ritnummer: cancellingRide?.ritnummer ?? "" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (cancellingRide) await cancelRide(cancellingRide);
                setCancellingRide(null);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t("driver.cancelTrip")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function RideRow({
  ride,
  suggestions,
  onAssign,
  onPool,
  onCancel,
}: {
  ride: DispatchRide;
  suggestions: ReturnType<typeof useDriverSuggestions>["suggestions"];
  onAssign: (ride: DispatchRide, driverId: string, vehicleId: string | null) => void;
  onPool: (ride: DispatchRide) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const status = ride.ride_status as RideStatus;
  const canMutate = status === "assigned" || status === "draft";

  return (
    <TableRow>
      <TableCell className="whitespace-nowrap font-mono text-xs">#{ride.ritnummer}</TableCell>
      <TableCell>
        <p className="text-sm font-medium truncate max-w-[150px]">
          {ride.customers?.name ?? <span className="text-muted-foreground italic">{t("driver.newRide.anonymous")}</span>}
        </p>
        {ride.customers?.phone && <p className="text-xs text-muted-foreground">{ride.customers.phone}</p>}
      </TableCell>
      <TableCell className="max-w-[220px]">
        <div className="space-y-0.5 text-xs">
          {ride.pickup_address && (
            <p className="flex items-center gap-1 truncate">
              <MapPin className="h-3 w-3 text-success shrink-0" /> {ride.pickup_address}
            </p>
          )}
          {ride.dropoff_address && (
            <p className="flex items-center gap-1 truncate text-muted-foreground">
              <MapPin className="h-3 w-3 text-destructive shrink-0" /> {ride.dropoff_address}
            </p>
          )}
        </div>
      </TableCell>
      <TableCell>
        {ride.drivers ? (
          <div>
            <p className="text-sm font-medium">{ride.drivers.name}</p>
            {ride.vehicles?.nummerplaat && (
              <p className="text-xs text-muted-foreground">{ride.vehicles.nummerplaat}</p>
            )}
          </div>
        ) : (
          <Badge variant="outline" className="gap-1">
            <Hand className="h-3 w-3" /> {t("manager.dispatch.inPool")}
          </Badge>
        )}
      </TableCell>
      <TableCell className="text-xs text-muted-foreground">
        {ride.pickup_time ? (
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {new Date(ride.pickup_time).toLocaleString(undefined, { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}
          </span>
        ) : "—"}
      </TableCell>
      <TableCell>
        <Badge variant={STATUS_BADGE_VARIANTS[status]}>{t(`driver.rideStatus.${status}`)}</Badge>
      </TableCell>
      <TableCell className="text-right">
        <div className="flex items-center justify-end gap-1">
          {canMutate && (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="sm" aria-label={t("manager.dispatch.assignDriver")}>
                  <UserPlus className="h-4 w-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-72 p-0">
                <div className="max-h-72 overflow-y-auto">
                  {suggestions.length === 0 ? (
                    <p className="p-3 text-xs text-muted-foreground text-center">{t("manager.dispatch.noDrivers")}</p>
                  ) : (
                    <ul className="divide-y">
                      {suggestions.map((s) => {
                        const free = s.is_online && !s.has_active_ride;
                        return (
                          <li key={s.driver_id}>
                            <button
                              type="button"
                              onClick={() => onAssign(ride, s.driver_id, s.vehicle_id)}
                              className="w-full text-left p-2.5 hover:bg-accent flex items-center gap-2"
                            >
                              <Circle className={`h-2 w-2 ${free ? "text-success fill-success" : s.is_online ? "text-warning fill-warning" : "text-muted-foreground fill-muted-foreground"}`} />
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium truncate">{s.driver_name}</p>
                                <p className="text-xs text-muted-foreground truncate">
                                  {s.nummerplaat ?? "—"}
                                  {s.has_active_ride && ` · ${t("manager.dispatch.busy")}`}
                                </p>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </PopoverContent>
            </Popover>
          )}
          {canMutate && ride.driver_id && (
            <Button variant="ghost" size="sm" onClick={() => onPool(ride)} aria-label={t("manager.dispatch.toPool")}>
              <Hand className="h-4 w-4" />
            </Button>
          )}
          {status !== "completed" && status !== "cancelled" && (
            <Button variant="ghost" size="sm" onClick={onCancel} aria-label={t("driver.cancelTrip")}>
              <X className="h-4 w-4 text-destructive" />
            </Button>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}
