/**
 * Rittenoverzicht (drawer) — toont laatste ritten van deze chauffeur met
 * Chiron verzendstatus per rit. Klik op rit opent het inspectiedocument.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { RefreshCw, FileText, ChevronRight, X } from "lucide-react";
import { SheetClose } from "@/components/ui/sheet";
import { useDriverRideHistory, type HistoryRide } from "@/hooks/useDriverRideHistory";
import { InspectionDocument } from "@/components/driver/InspectionDocument";
import type { DriverConfig } from "@/types/driver";

interface Props {
  open: boolean;
  onClose: () => void;
  config: DriverConfig;
}

type Sync = "sent" | "departed_only" | "not_sent" | "no_attempt";

function syncStatus(ride: HistoryRide): Sync {
  const calls = ride.calls;
  const hasArrivalSuccess = calls.some((c) => c.direction === "aankomst" && c.success);
  const hasDepartureSuccess = calls.some((c) => c.direction === "vertrek" && c.success);
  if (hasArrivalSuccess) return "sent";
  if (hasDepartureSuccess) return "departed_only";
  if (calls.length > 0) return "not_sent";
  return "no_attempt";
}

function lastSentAt(ride: HistoryRide): string | null {
  if (ride.calls.length === 0) return null;
  return ride.calls[ride.calls.length - 1].created_at;
}

export function RidesHistorySheet({ open, onClose, config }: Props) {
  const { t, i18n } = useTranslation();
  const { rides, loading, refetch } = useDriverRideHistory({
    driverId: config.driverId,
    companyId: config.companyId,
    enabled: open,
  });
  const [selected, setSelected] = useState<HistoryRide | null>(null);
  type Period = "today" | "yesterday" | "week" | "month" | "all";
  const [period, setPeriod] = useState<Period>("today");

  const fmt = useMemo(
    () => new Intl.DateTimeFormat(i18n.language, { dateStyle: "short", timeStyle: "short" }),
    [i18n.language],
  );

  const filteredRides = useMemo(() => {
    if (period === "all") return rides;
    const now = new Date();
    const start = new Date(now);
    const end = new Date(now);
    if (period === "today") {
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
    } else if (period === "yesterday") {
      start.setDate(start.getDate() - 1);
      start.setHours(0, 0, 0, 0);
      end.setDate(end.getDate() - 1);
      end.setHours(23, 59, 59, 999);
    } else if (period === "week") {
      start.setDate(start.getDate() - 7);
      start.setHours(0, 0, 0, 0);
    } else if (period === "month") {
      start.setDate(start.getDate() - 30);
      start.setHours(0, 0, 0, 0);
    }
    const startMs = start.getTime();
    const endMs = end.getTime();
    return rides.filter((r) => {
      const ts = new Date(r.pickup_time ?? r.start_time ?? r.created_at).getTime();
      return ts >= startMs && ts <= endMs;
    });
  }, [rides, period]);

  function statusBadge(s: Sync) {
    switch (s) {
      case "sent":
        return (
          <Badge className="bg-green-600/15 text-green-700 dark:text-green-400 border-green-600/30">
            {t("driver.history.statusSent")}
          </Badge>
        );
      case "departed_only":
        return (
          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30">
            {t("driver.history.statusDeparted")}
          </Badge>
        );
      case "not_sent":
        return <Badge variant="destructive">{t("driver.history.statusFailed")}</Badge>;
      case "no_attempt":
      default:
        return <Badge variant="outline">{t("driver.history.statusNoAttempt")}</Badge>;
    }
  }

  return (
    <>
      <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-2xl p-0 flex flex-col safe-area-top safe-area-bottom [&>button.absolute]:hidden"
        >
          <SheetHeader className="px-4 py-3 border-b space-y-2">
            <div className="flex items-center justify-between gap-2">
              <SheetTitle className="text-base truncate min-w-0">
                {t("driver.history.title")}
              </SheetTitle>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={refetch}
                  aria-label={t("common.refresh")}
                  className="h-10 w-10 text-primary hover:bg-primary/10 hover:text-primary"
                >
                  <RefreshCw className="h-5 w-5" strokeWidth={2} />
                </Button>
                <SheetClose asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={t("common.close")}
                    className="h-10 w-10 text-primary hover:bg-primary/10 hover:text-primary"
                  >
                    <X className="h-5 w-5" strokeWidth={2} />
                  </Button>
                </SheetClose>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Select value={period} onValueChange={(v) => setPeriod(v as Period)}>
                <SelectTrigger className="h-8 text-xs w-full sm:w-[200px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="today">{t("driver.history.periodToday")}</SelectItem>
                  <SelectItem value="yesterday">{t("driver.history.periodYesterday")}</SelectItem>
                  <SelectItem value="week">{t("driver.history.periodWeek")}</SelectItem>
                  <SelectItem value="month">{t("driver.history.periodMonth")}</SelectItem>
                  <SelectItem value="all">{t("driver.history.periodAll")}</SelectItem>
                </SelectContent>
              </Select>
              <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                {filteredRides.length} {t("driver.history.ridesCount")}
              </span>
            </div>
          </SheetHeader>


          <ScrollArea className="flex-1">
            <div className="p-3 space-y-2">
              {loading ? (
                <div className="py-12 flex justify-center">
                  <LoadingSpinner size="md" />
                </div>
              ) : filteredRides.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-12">
                  {t("driver.history.emptyPeriod")}
                </p>
              ) : (
                filteredRides.map((ride) => {
                  const s = syncStatus(ride);
                  const sent = lastSentAt(ride);
                  const ts = ride.pickup_time ?? ride.start_time ?? ride.created_at;
                  const durationMin =
                    ride.start_time && (ride.end_time ?? ride.completed_at)
                      ? Math.max(
                          0,
                          Math.round(
                            (new Date(ride.end_time ?? ride.completed_at!).getTime() -
                              new Date(ride.start_time).getTime()) /
                              60000,
                          ),
                        )
                      : null;
                  return (
                    <button
                      key={ride.id}
                      onClick={() => setSelected(ride)}
                      className="w-full text-left rounded-lg border bg-card p-3 hover:bg-accent/40 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>{fmt.format(new Date(ts))}</span>
                            <span className="font-mono">{ride.ritnummer}</span>
                          </div>
                          <div className="mt-1 text-sm text-foreground truncate">
                            {ride.pickup_address ?? "—"}
                          </div>
                          <div className="text-sm text-muted-foreground truncate">
                            → {ride.dropoff_address ?? "—"}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                            {ride.afstand_km !== null && <span>{ride.afstand_km} km</span>}
                            {durationMin !== null && <span>{durationMin} min</span>}
                            {ride.price_eur !== null && (
                              <span>€ {Number(ride.price_eur).toFixed(2)}</span>
                            )}
                          </div>
                          <div className="mt-2 flex items-center gap-2">
                            {statusBadge(s)}
                            {sent && (
                              <span className="text-[10px] text-muted-foreground">
                                {t("driver.history.lastSent")}: {fmt.format(new Date(sent))}
                              </span>
                            )}
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 mt-1 text-muted-foreground" aria-hidden />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </ScrollArea>

          <div className="border-t px-4 py-2 text-[11px] text-muted-foreground flex items-center gap-1">
            <FileText className="h-3 w-3" /> {t("driver.history.footerHint")}
          </div>
        </SheetContent>
      </Sheet>

      <InspectionDocument
        open={!!selected}
        onClose={() => setSelected(null)}
        ride={selected}
        config={config}
      />
    </>
  );
}
