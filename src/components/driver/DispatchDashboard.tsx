/**
 * Nieuw chauffeur-hoofdscherm voor het Dispatch Platform.
 * - Cirkel boven: online/offline toggle (drivers.is_online)
 * - Lijst "Mijn ritten": toegewezen + actieve ritten van deze chauffeur
 * - Lijst "Open ritten (pool)": claimbare ritten (alleen zichtbaar als online)
 * - FAB "+ Nieuwe rit": placeholder voor Fase 3b (chauffeur maakt zelf rit)
 *
 * Vervangt het oude single-tap START/STOP scherm.
 */
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { OfflineFailuresBanner } from "@/components/driver/OfflineFailuresBanner";
import { MissingArrivals } from "@/components/driver/MissingArrivals";
import { NoVehicleScreen } from "@/components/driver/NoVehicleScreen";
import { NoApiConnectionScreen } from "@/components/driver/NoApiConnectionScreen";
import { RideCard } from "@/components/driver/RideCard";
import { RideCompletionDialog } from "@/components/driver/RideCompletionDialog";
import { NewRideDialog } from "@/components/driver/NewRideDialog";
import { RidesHistorySheet } from "@/components/driver/RidesHistorySheet";
import { OdometerDialog } from "@/components/driver/OdometerDialog";
import { useDriverShift } from "@/hooks/useDriverShift";
import { useGeolocation } from "@/hooks/useGeolocation";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useDriverRides, type DriverRide } from "@/hooks/useDriverRides";
import { useDriverOnline } from "@/hooks/useDriverOnline";
import { useRideActions } from "@/hooks/useRideActions";
import { useActiveTripTracking } from "@/hooks/useActiveTripTracking";
import { useKeepAwakeDuringTrip } from "@/hooks/useKeepAwakeDuringTrip";
import { useWebWakeLockDuringTrip } from "@/hooks/useWebWakeLockDuringTrip";
import { PrivacyPolicyLink } from "@/components/shared/PrivacyPolicyLink";
import { useDriverPush } from "@/hooks/useDriverPush";
import { BiometricToggleButton } from "@/components/driver/BiometricToggleButton";
import type { DriverConfig } from "@/types/driver";
import { FileText, LogOut, MapPin, Plus, RefreshCw } from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { InstallAppBanner } from "@/components/InstallAppBanner";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { Button } from "@/components/ui/button";
import { MissingExploitatieBanner } from "@/components/shared/MissingExploitatieBanner";
import { useBillingGate } from "@/hooks/useBillingGate";
import { useCanStartRides } from "@/hooks/useCanStartRides";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Props {
  config: DriverConfig;
  onLogout: () => void;
  onRetry?: () => void;
}

export function DispatchDashboard({ config, onLogout, onRetry }: Props) {
  const { t, i18n } = useTranslation();
  const isNetworkOnline = useOnlineStatus();
  const billing = useBillingGate(config.companyId);
  // Only a confirmed billing block disables trips; connectivity errors are not billing decisions.
  const billingBlocked = billing.gate?.state === "blocked";
  const { getCurrentPosition, getFreshPosition, error: geoError } = useGeolocation();
  const [position, setPosition] = useState<{ latitude: number; longitude: number } | null>(null);

  const { isOnline, loading: onlineLoading, updating: onlineUpdating, setOnline } = useDriverOnline(
    config.driverId,
  );
  const { myRides, poolRides, loading: ridesLoading, refetch } = useDriverRides({
    driverId: config.driverId,
    companyId: config.companyId,
  });
  const { canStartRides, loading: gateLoading } = useCanStartRides(config.companyId);
  // Dienst met kilometerstand (dienststaat). Niet in dev-/adminpreview: daar bestaat geen echte chauffeur.
  const shiftsEnabled = !["mock-driver-id", "admin-preview-id"].includes(config.driverId);
  const shift = useDriverShift(config.driverId, shiftsEnabled);
  const [odometerMode, setOdometerMode] = useState<"start" | "end" | null>(null);
  const [odometerError, setOdometerError] = useState<string | null>(null);
  const [odometerBusy, setOdometerBusy] = useState(false);


  const actions = useRideActions({
    config,
    isOnline: isNetworkOnline,
    position: position ?? undefined,
    billingBlocked,
  });

  /** Start met een verse GPS-positie op het moment van de tik (niet die van bij het openen). */
  const handleStart = async (ride: DriverRide) => {
    let pos = position;
    try {
      pos = await getFreshPosition();
      setPosition(pos);
    } catch {
      /* val terug op de laatst gekende positie; zonder positie toont start() een duidelijke fout */
    }
    await actions.start(ride, pos);
  };

  const [completingRide, setCompletingRide] = useState<DriverRide | null>(null);
  const [cancellingRide, setCancellingRide] = useState<DriverRide | null>(null);
  const [newRideOpen, setNewRideOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  // Active (started) ride = DB source of truth for resume flow
  const activeRide = myRides.find((r) => r.ride_status === "started") ?? null;
  const activeCardRef = useRef<HTMLDivElement | null>(null);
  const resumeAnnouncedRef = useRef<string | null>(null);

  // Persistent GPS tracking for the active ride (resumes from DB snapshot)
  useActiveTripTracking({
    rideId: activeRide?.id ?? null,
    enabled: !!activeRide,
    initialAccumulatedKm: activeRide?.accumulated_km ?? null,
    initialLastGps: activeRide
      ? { lat: activeRide.last_gps_lat, lng: activeRide.last_gps_lng }
      : null,
  });

  // Native only: keep the screen on while a ride is started
  useKeepAwakeDuringTrip(!!activeRide);
  // Web only: Screen Wake Lock + notice that browser GPS stops on a locked screen
  useWebWakeLockDuringTrip(activeRide?.id ?? null);

  // Native only: push "Nieuwe rit toegewezen" → refresh the ride list
  useDriverPush(config.driverId || null, refetch);

  // Get GPS position once on mount; refresh on online toggle
  useEffect(() => {
    getCurrentPosition().then(setPosition).catch(() => {});
  }, [getCurrentPosition, isOnline]);

  // Resume notification + auto-scroll when an active ride is detected after (re)login
  useEffect(() => {
    if (!activeRide) return;
    if (resumeAnnouncedRef.current === activeRide.id) return;
    resumeAnnouncedRef.current = activeRide.id;
    toast.success(t("driver.tripResumed"), { duration: 4000 });
    // Scroll into view on next frame so the layout is settled
    requestAnimationFrame(() => {
      activeCardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, [activeRide, t]);

  if (!config.hasApiConnection && !myRides.some(r => r.ride_status === "started" || r.ride_status === "arrived")) {
    return <NoApiConnectionScreen onLogout={onLogout} onRetry={onRetry} companyName={config.bedrijfsnaam} />;
  }
  if (!config.hasVehicleAssignment && !myRides.some(r => r.ride_status === "started" || r.ride_status === "arrived")) {
    return <NoVehicleScreen onLogout={onLogout} />;
  }

  const handleToggle = async () => {
    if (onlineUpdating || onlineLoading || shift.loading) return;
    const next = !isOnline;
    if (next) {
      // Refresh GPS bij online gaan
      try {
        const pos = await getCurrentPosition();
        setPosition(pos);
      } catch {
        toast.error(t("driver.gpsNotAvailable"));
        return;
      }
      // Begin dienst: kilometerstand vragen, tenzij er al een open dienst is (bv. app herstart).
      if (shiftsEnabled && !shift.openShift) {
        setOdometerError(null);
        setOdometerMode("start");
        return;
      }
    } else if (shiftsEnabled && shift.openShift) {
      // Einde dienst: kilometerstand vragen vóór offline gaan.
      setOdometerError(null);
      setOdometerMode("end");
      return;
    }
    await setOnline(next);
  };

  const handleOdometerConfirm = async (km: number) => {
    if (!odometerMode) return;
    setOdometerBusy(true);
    setOdometerError(null);
    const result = odometerMode === "start" ? await shift.startShift(km, position) : await shift.endShift(km, position);
    if (!result.ok) {
      setOdometerBusy(false);
      if (result.reason === "ODOMETER_BELOW_LAST") setOdometerError(t("driver.shift.belowLast", { km: result.referenceKm }));
      else if (result.reason === "ODOMETER_BELOW_START") setOdometerError(t("driver.shift.belowStart", { km: result.referenceKm }));
      else setOdometerError(t("driver.shift.saveError"));
      return;
    }
    const ok = await setOnline(odometerMode === "start");
    setOdometerBusy(false);
    setOdometerMode(null);
    if (ok) toast.success(odometerMode === "start" ? t("driver.shift.started") : t("driver.shift.ended"));
  };

  const size = 240;
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const hasGps = !!position && !geoError;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <OfflineIndicator />
      <div className="px-4 pt-2 space-y-2">
        {billing.gate?.state === "grace" && billing.gate.deadline && <p role="status" className="border border-border bg-muted rounded-md px-3 py-2 text-sm text-foreground">{t("billingGate.driverGrace", { deadline: new Date(billing.gate.deadline).toLocaleString(i18n.language, { timeZone: "Europe/Brussels", dateStyle: "long", timeStyle: "short" }) })}</p>}
        <MissingArrivals driverId={config.driverId} companyId={config.companyId} onUpdated={refetch} />
        <OfflineFailuresBanner />
        {billing.gate?.state === "blocked" && <p role="alert" className="border border-destructive rounded-md p-3 text-destructive">{t("billingGate.driverBlocked")}</p>}
        <InstallAppBanner />
        {!gateLoading && !canStartRides && (
          <MissingExploitatieBanner variant="driver" />
        )}
      </div>


      <header className="flex items-center justify-end gap-3 p-4 pt-safe" role="banner">
        <LanguageSwitcher />
        <div
          className={`flex items-center justify-center w-8 h-8 rounded-full ${hasGps ? "text-primary" : "text-destructive"}`}
          role="status"
          aria-label={hasGps ? t("driver.gpsConnected") : t("driver.gpsNotAvailable")}
        >
          <MapPin className="h-5 w-5" aria-hidden />
        </div>
        <BiometricToggleButton />
        <button
          onClick={onLogout}
          className="flex items-center justify-center w-10 h-10 rounded-full bg-muted/50 text-muted-foreground hover:bg-muted transition-colors"
          aria-label={t("common.logout")}
        >
          <LogOut className="h-5 w-5" aria-hidden />
        </button>
      </header>

      <main className="flex-1 flex flex-col items-center px-4 pb-8" role="main">
        {/* Online toggle cirkel */}
        <button
          onClick={handleToggle}
          disabled={onlineUpdating || onlineLoading}
          aria-pressed={isOnline}
          aria-label={isOnline ? t("driver.availability.goUnavailable") : t("driver.availability.goAvailable")}
          className={`
            relative flex items-center justify-center
            w-[240px] h-[240px] rounded-full mb-6
            transition-all duration-300
            ${onlineUpdating || onlineLoading ? "opacity-50 cursor-wait" : "cursor-pointer active:scale-95"}
            ${isOnline ? "gauge-glow-stop" : "gauge-glow-start"}
          `}
        >
          <svg className="absolute inset-0 -rotate-90" width={size} height={size}>
            <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="currentColor" strokeWidth={strokeWidth} className="text-muted/30" />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="url(#dispatchGradient)"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={isOnline ? 0 : circumference * 0.25}
              className="transition-all duration-700"
            />
            <defs>
              <linearGradient id="dispatchGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                {isOnline ? (
                  <>
                    <stop offset="0%" stopColor="hsl(var(--stop))" />
                    <stop offset="100%" stopColor="hsl(0, 84%, 60%)" />
                  </>
                ) : (
                  <>
                    <stop offset="0%" stopColor="hsl(var(--start))" />
                    <stop offset="100%" stopColor="hsl(142, 76%, 45%)" />
                  </>
                )}
              </linearGradient>
            </defs>
          </svg>
          <div
            className={`relative z-10 flex flex-col items-center justify-center w-[200px] h-[200px] rounded-full ${
              isOnline
                ? "bg-gradient-to-br from-red-600/20 to-red-900/30 border-2 border-red-500/50"
                : "bg-gradient-to-br from-green-600/20 to-green-900/30 border-2 border-green-500/50"
            }`}
          >
            <span className="px-4 text-center text-2xl font-bold leading-tight text-white tracking-wide">
              {isOnline ? t("driver.availability.available") : t("driver.availability.unavailable")}
            </span>
            <span className="px-4 text-center text-xs text-white/70 mt-3 uppercase tracking-widest">
              {isOnline ? t("driver.availability.tapToUnavailable") : t("driver.availability.tapToAvailable")}
            </span>
          </div>
        </button>

        {/* Mijn ritten */}
        <section aria-labelledby="my-rides" className="w-full max-w-2xl space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="my-rides" className="text-lg font-semibold">
              {t("driver.myRides")} {myRides.length > 0 && <span className="text-muted-foreground">({myRides.length})</span>}
            </h2>
            <Button variant="ghost" size="sm" onClick={refetch} aria-label={t("common.refresh")}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
          {ridesLoading ? (
            <div className="py-8 flex justify-center"><LoadingSpinner size="md" /></div>
          ) : myRides.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">{t("driver.noMyRides")}</p>
          ) : (
            myRides.map((ride) => (
              <div
                key={ride.id}
                ref={ride.id === activeRide?.id ? activeCardRef : undefined}
              >
                <RideCard
                  ride={ride}
                  variant="mine"
                  busy={actions.busyRideId === ride.id}
                  startDisabled={billingBlocked}
                  errorMessage={actions.startErrors[ride.id] ?? null}
                  onStart={(r) => void handleStart(r)}
                  onComplete={(r) => setCompletingRide(r)}
                  onCancel={(r) => setCancellingRide(r)}
                />
              </div>
            ))
          )}
        </section>

        {/* Pool ritten — alleen als online */}
        {isOnline && (
          <section aria-labelledby="pool-rides" className="w-full max-w-2xl space-y-3 mt-8">
            <h2 id="pool-rides" className="text-lg font-semibold">
              {t("driver.openRides")} {poolRides.length > 0 && <span className="text-muted-foreground">({poolRides.length})</span>}
            </h2>
            {poolRides.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">{t("driver.noPoolRides")}</p>
            ) : (
              poolRides.map((ride) => (
                <RideCard
                  key={ride.id}
                  ride={ride}
                  variant="pool"
                  busy={actions.busyRideId === ride.id}
                  onClaim={(r) => actions.claim(r)}
                />
              ))
            )}
          </section>
        )}
      </main>

      {/* Status bar backdrop: content scrolling under the iOS status bar stays hidden */}
      <div
        aria-hidden
        className="fixed inset-x-0 top-0 z-40 bg-background pointer-events-none"
        style={{ height: "env(safe-area-inset-top)" }}
      />

      {/* Bottom action bar (replaces the floating buttons so they never cover rides) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
        aria-label={t("driver.bottomBar.label")}
      >
        <div className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4 py-3">
          <Button
            variant="secondary"
            className="h-12 flex-1 gap-2 text-base"
            onClick={() => setHistoryOpen(true)}
            aria-label={t("driver.history.title")}
          >
            <FileText className="h-5 w-5" aria-hidden />
            {t("driver.bottomBar.history")}
          </Button>
          <Button
            className="h-12 flex-1 gap-2 text-base"
            onClick={() => setNewRideOpen(true)}
            aria-label={t("driver.newRide.title")}
            disabled={billingBlocked}
          >
            <Plus className="h-5 w-5" aria-hidden />
            {t("driver.bottomBar.newRide")}
          </Button>
        </div>
      </nav>

      <NewRideDialog
        open={newRideOpen}
        onClose={() => setNewRideOpen(false)}
        config={config}
        onCreated={refetch}
      />

      <RidesHistorySheet
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        config={config}
      />

      <footer className="px-4 pt-2 pb-[calc(5.5rem+env(safe-area-inset-bottom))] text-center space-y-1">
        <p className="text-sm font-medium text-foreground">
          {config.chauffeurNaam} · {config.nummerplaat}
        </p>
        <p className="text-xs text-muted-foreground">{config.bedrijfsnaam}</p>
        <p className="pt-2"><PrivacyPolicyLink /></p>
      </footer>

      <OdometerDialog
        open={!!odometerMode}
        mode={odometerMode ?? "start"}
        startKm={shift.openShift?.start_odometer_km ?? null}
        error={odometerError}
        submitting={odometerBusy}
        onCancel={() => { setOdometerMode(null); setOdometerError(null); }}
        onConfirm={handleOdometerConfirm}
      />

      {/* Completion dialog */}
      <RideCompletionDialog
        open={!!completingRide}
        onClose={() => setCompletingRide(null)}
        companyId={config.companyId}
        startedAt={completingRide?.start_time ?? null}
        estimatedKm={completingRide?.accumulated_km ?? undefined}
        onConfirm={async (data) => {
          if (!completingRide) return false;
          return actions.complete(completingRide, data);
        }}
      />

      {/* Cancel dialog */}
      <AlertDialog open={!!cancellingRide} onOpenChange={(v) => !v && setCancellingRide(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("driver.cancelConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("driver.cancelConfirmDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (cancellingRide) await actions.cancel(cancellingRide);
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
