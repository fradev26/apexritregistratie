import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { OfflineIndicator } from '@/components/OfflineIndicator';
import { TripConfirmationModal } from '@/components/driver/TripConfirmationModal';
import { TripCompletionModal, TripCompletionData } from '@/components/driver/TripCompletionModal';
import { NoVehicleScreen } from '@/components/driver/NoVehicleScreen';
import { NoApiConnectionScreen } from '@/components/driver/NoApiConnectionScreen';
import { useActiveTrip } from '@/hooks/useActiveTrip';
import { useGeolocation } from '@/hooks/useGeolocation';
import { useTripDistance } from '@/hooks/useTripDistance';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useElapsedTime } from '@/hooks/useElapsedTime';
import { sendChironRequest, generateRitnummer, syncPendingTrips } from '@/lib/chironApi';
import { calculateDistance } from '@/lib/distance';
import { supabase } from '@/integrations/supabase/client';
import { DriverConfig, ChironTaxiritRequest } from '@/types/driver';
import { LogOut, MapPin, Ban } from 'lucide-react';
import { toast } from 'sonner';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { InstallAppBanner } from '@/components/InstallAppBanner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface DriverDashboardProps {
  config: DriverConfig;
  onLogout: () => void;
  onRetry?: () => void;
}

export function DriverDashboard({ config, onLogout, onRetry }: DriverDashboardProps) {
  const { t } = useTranslation();
  const { activeTrip, startTrip, endTrip, isLoading } = useActiveTrip({
    driverId: config.driverId,
    companyId: config.companyId,
  });
  const { getCurrentPosition, isLoading: geoLoading, error: geoError } = useGeolocation();
  const { start: startDistanceTracking, stop: stopDistanceTracking, reset: resetDistanceTracking, cumulativeKm: trackedKm } = useTripDistance();
  const isOnline = useOnlineStatus();
  const elapsedTime = useElapsedTime(activeTrip?.startTime || null);
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const [confirmationData, setConfirmationData] = useState<{
    ritnummer: string;
    startTime: string;
    endTime: string;
    startLocation?: { latitude: number; longitude: number };
    endLocation?: { latitude: number; longitude: number };
  } | null>(null);
  const [pendingEndTrip, setPendingEndTrip] = useState(false);
  const [currentPosition, setCurrentPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [completionContext, setCompletionContext] = useState<{
    position: { latitude: number; longitude: number };
    estimatedKm: number;
  } | null>(null);

  // Get initial position and sync pending trips when coming online
  useEffect(() => {
    const fetchPosition = async () => {
      try {
        const pos = await getCurrentPosition();
        setCurrentPosition(pos);
      } catch (error) {
        console.error('Failed to get position:', error);
      }
    };
    fetchPosition();

    if (isOnline) {
      syncPendingTrips().then(({ synced, failed }) => {
        if (synced > 0) {
          toast.success(t('driver.tripsSynced', { count: synced }));
        }
        if (failed > 0) {
          toast.warning(t('driver.tripsSyncFailed', { count: failed }));
        }
      });
    }
  }, [isOnline, getCurrentPosition, t]);

  const handleStart = async () => {
    let position = currentPosition;
    
    try {
      position = await getCurrentPosition();
      setCurrentPosition(position);
    } catch (error) {
      if (!position) {
        toast.error(t('driver.gpsNotAvailable'));
        return;
      }
    }

    const ritnummer = generateRitnummer();
    const now = new Date();

    const payload: ChironTaxiritRequest = {
      ritnummer,
      status: 'vertrek',
      nummerplaatVoertuig: config.nummerplaat,
      bestuurderspasnummer: config.bestuurderspasnummer,
      kboNummerExploitant: config.kboNummer,
      vertrektijdstip: now.toISOString(),
      vertrekpuntLengtegraad: position.longitude,
      vertrekpuntBreedtegraad: position.latitude,
      companyId: config.companyId,
    };

    const result = await sendChironRequest(payload, isOnline);
    
    if (result.success) {
      let rideId: string | undefined;
      let dbError: Error | null = null;
      
      if (config.driverId && config.vehicleId && config.companyId) {
        try {
          const { data: ride, error } = await supabase
            .from('rides')
            .insert({
              ritnummer,
              driver_id: config.driverId,
              vehicle_id: config.vehicleId,
              company_id: config.companyId,
              start_time: now.toISOString(),
              start_lat: position.latitude,
              start_lng: position.longitude,
              chiron_status: 'vertrek',
              chiron_correlation_id: result.data && typeof result.data === 'object' && 'correlationId' in result.data 
                ? String(result.data.correlationId) 
                : null,
            })
            .select('id')
            .single();
          
          if (error) {
            dbError = new Error(`Database error: ${error.message}`);
          } else if (ride?.id) {
            rideId = ride.id;
          } else {
            dbError = new Error('No ride ID returned from database');
          }
        } catch (err) {
          dbError = err instanceof Error ? err : new Error('Unknown database error');
        }
      }
      
      if (!rideId && config.driverId && config.vehicleId && config.companyId) {
        console.error('[handleStart] Database save failed:', dbError);
        toast.error(t('driver.databaseError'));
        return;
      }
      
      startTrip({
        ritnummer,
        startTime: now.toISOString(),
        startLocation: {
          latitude: position.latitude,
          longitude: position.longitude,
        },
        rideId,
      });
      // Begin continuous distance tracking for this trip
      startDistanceTracking();
      const isOffline = result.data && typeof result.data === 'object' && 'offline' in result.data;
      toast.success(isOffline ? t('driver.tripStartedOffline') : t('driver.tripStarted'));
    } else {
      toast.error(result.error || t('driver.tripStartError'));
    }
  };

  const handleStop = async () => {
    if (!activeTrip) return;

    let position = currentPosition;
    try {
      position = await getCurrentPosition();
      setCurrentPosition(position);
    } catch (error) {
      if (!position) {
        toast.error(t('driver.gpsNotAvailable'));
        return;
      }
    }

    // Prefer continuously-tracked distance (realistic route length).
    // Fall back to Haversine start↔end if tracking yielded nothing
    // (permission denied mid-trip, very short trip, app reload, etc.)
    const haversineKm = activeTrip.startLocation
      ? calculateDistance(
          activeTrip.startLocation.latitude,
          activeTrip.startLocation.longitude,
          position.latitude,
          position.longitude,
        )
      : 0;
    const estimatedKm = trackedKm > 0 ? Math.round(trackedKm * 1000) / 1000 : haversineKm;

    setCompletionContext({ position, estimatedKm });
    setShowCompletionModal(true);
  };

  const handleCompletionConfirm = async (data: TripCompletionData) => {
    if (!activeTrip || !completionContext) return;

    setShowCompletionModal(false);
    setPendingEndTrip(true);

    const position = completionContext.position;
    const now = new Date();

    // Sla afstand/kostprijs/contract op rides-row VOOR de Chiron-call
    if (activeTrip.rideId) {
      try {
        const { error: preErr } = await supabase
          .from('rides')
          .update({
            afstand_km: data.afstandKm,
            kostprijs_eur: data.kostprijsEur,
            contractnummer: data.contractnummer ?? null,
            contractant: data.contractant ?? null,
            end_lat: position.latitude,
            end_lng: position.longitude,
          })
          .eq('id', activeTrip.rideId);
        if (preErr) {
          console.error('[handleCompletionConfirm] DB update failed:', preErr);
          toast.error(preErr.message || t('driver.databaseError'));
          setPendingEndTrip(false);
          return;
        }
      } catch (dbError) {
        console.error('[handleCompletionConfirm] DB exception:', dbError);
        toast.error(t('driver.databaseError'));
        setPendingEndTrip(false);
        return;
      }
    }

    const payload: ChironTaxiritRequest = {
      ritnummer: activeTrip.ritnummer,
      status: 'aankomst',
      nummerplaatVoertuig: config.nummerplaat,
      bestuurderspasnummer: config.bestuurderspasnummer,
      kboNummerExploitant: config.kboNummer,
      aankomsttijdstip: now.toISOString(),
      aankomstpuntLengtegraad: position.longitude,
      aankomstpuntBreedtegraad: position.latitude,
      companyId: config.companyId,
      // Include completion data in payload — needed for offline-sync replays
      // where the rides DB row may not yet exist when chiron-proxy runs
      afstandKm: data.afstandKm,
      kostprijsEur: data.kostprijsEur,
      contractnummer: data.contractnummer,
      contractant: data.contractant,
    };

    const result = await sendChironRequest(payload, isOnline);

    if (result.success) {
      if (activeTrip.rideId) {
        try {
          const { error } = await supabase
            .from('rides')
            .update({
              end_time: now.toISOString(),
              chiron_status: 'aankomst',
            })
            .eq('id', activeTrip.rideId);

          if (error) {
            console.error('Failed to update ride in database:', error);
          }
        } catch (dbError) {
          console.error('Database error updating ride:', dbError);
        }
      }

      setConfirmationData({
        ritnummer: activeTrip.ritnummer,
        startTime: activeTrip.startTime,
        endTime: now.toISOString(),
        startLocation: activeTrip.startLocation,
        endLocation: position,
      });

      endTrip();
      stopDistanceTracking();
      resetDistanceTracking();
      setPendingEndTrip(false);
      setCompletionContext(null);
      setShowConfirmationModal(true);

      const isOffline = result.data && typeof result.data === 'object' && 'offline' in result.data;
      toast.success(isOffline ? t('driver.tripEndedOffline') : t('driver.tripEnded'));
    } else {
      // Show specific Chiron error (incl. CH-code + actiehint) instead of generic message.
      // Toast duration extended so the driver can read the actiehint.
      toast.error(result.error || t('driver.tripEndError'), { duration: 12000 });
      setPendingEndTrip(false);
    }
  };

  const handleCancelTrip = async () => {
    if (!activeTrip) return;

    // Atomic cancel: clear is_error, set end_time and status='geannuleerd'.
    // Prevents corrupt combinations after a Chiron rejection.
    if (activeTrip.rideId) {
      try {
        const { error } = await supabase
          .from('rides')
          .update({
            chiron_status: 'geannuleerd',
            is_error: false,
            end_time: new Date().toISOString(),
          })
          .eq('id', activeTrip.rideId);

        if (error) {
          console.error('Failed to cancel ride in database:', error);
        }
      } catch (dbError) {
        console.error('Database error cancelling ride:', dbError);
      }
    }

    endTrip();
    stopDistanceTracking();
    resetDistanceTracking();
    setShowCancelDialog(false);
    toast.success(t('driver.tripCancelled'));
  };

  const handleGaugeClick = () => {
    if (isLoading || geoLoading || pendingEndTrip) return;
    if (activeTrip) {
      handleStop();
    } else {
      handleStart();
    }
  };

  const isActive = !!activeTrip;
  const isDisabled = isLoading || geoLoading || pendingEndTrip;
  const hasGps = !!currentPosition && !geoError;

  if (!config.hasApiConnection) {
    return <NoApiConnectionScreen onLogout={onLogout} onRetry={onRetry} companyName={config.bedrijfsnaam} />;
  }

  if (!config.hasVehicleAssignment) {
    return <NoVehicleScreen onLogout={onLogout} />;
  }

  const size = 280;
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <OfflineIndicator />
      <div className="px-4 pt-2">
        <InstallAppBanner />
      </div>

      <a
        href="#driver-main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:bg-primary focus:text-primary-foreground focus:px-4 focus:py-2 focus:rounded-md"
      >
        {t('driver.skipToMain')}
      </a>

      <header className="flex items-center justify-end gap-3 p-4 pt-safe" role="banner">
        <LanguageSwitcher />
        <div 
          className={`flex items-center justify-center w-8 h-8 rounded-full ${hasGps ? 'text-primary' : 'text-destructive'}`}
          role="status"
          aria-label={hasGps ? t('driver.gpsConnected') : t('driver.gpsNotAvailable')}
        >
          <MapPin className="h-5 w-5" aria-hidden="true" />
        </div>
        <button 
          onClick={onLogout}
          className="flex items-center justify-center w-10 h-10 rounded-full bg-muted/50 text-muted-foreground hover:bg-muted transition-colors"
          aria-label={t('common.logout')}
        >
          <LogOut className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      <main id="driver-main" className="flex-1 flex flex-col items-center justify-center px-4" role="main">
        <button
          onClick={handleGaugeClick}
          disabled={isDisabled}
          aria-label={
            isActive 
              ? t('driver.ariaActiveTrip', { ritnummer: activeTrip.ritnummer, elapsed: elapsedTime })
              : t('driver.ariaStartTrip')
          }
          aria-pressed={isActive}
          aria-busy={isDisabled}
          className={`
            relative flex items-center justify-center
            w-[280px] h-[280px] rounded-full
            transition-all duration-500 ease-out
            ${isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer active:scale-95'}
            ${isActive ? 'gauge-glow-stop' : 'gauge-glow-start'}
          `}
        >
          <svg
            className="absolute inset-0 -rotate-90"
            width={size}
            height={size}
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth={strokeWidth}
              className="text-muted/30"
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="url(#gaugeGradient)"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={isActive ? 0 : circumference * 0.25}
              className="transition-all duration-1000 ease-out"
            />
            <defs>
              <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                {isActive ? (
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

          <div className={`
            relative z-10 flex flex-col items-center justify-center
            w-[240px] h-[240px] rounded-full
            ${isActive 
              ? 'bg-gradient-to-br from-red-600/20 to-red-900/30 border-2 border-red-500/50' 
              : 'bg-gradient-to-br from-green-600/20 to-green-900/30 border-2 border-green-500/50'
            }
          `}>
            {isActive ? (
              <>
                <span className="text-5xl font-mono font-bold text-white tracking-wider">
                  {elapsedTime}
                </span>
                <span className="text-sm font-medium text-white/70 mt-2">
                  {t('driver.tripLabel')} #{activeTrip.ritnummer}
                </span>
                <span className="text-xs text-red-400 mt-3 uppercase tracking-widest">
                  {t('driver.tapToStop')}
                </span>
              </>
            ) : (
              <>
                <span className="text-2xl font-bold text-white tracking-wider">
                  {t('driver.available')}
                </span>
                <span className="text-xs text-green-400 mt-3 uppercase tracking-widest">
                  {t('driver.tapToStart')}
                </span>
              </>
            )}
          </div>
        </button>

        {/* Cancel trip button - only visible during active trip */}
        {isActive && (
          <button
            onClick={() => setShowCancelDialog(true)}
            className="mt-6 flex items-center gap-2 text-sm text-muted-foreground hover:text-destructive transition-colors"
          >
            <Ban className="h-4 w-4" />
            {t('driver.cancelTrip')}
          </button>
        )}
      </main>

      <footer className="p-6 pb-safe text-center space-y-1">
        <p className="text-sm font-medium text-foreground">
          {config.chauffeurNaam} · {config.nummerplaat}
        </p>
        <p className="text-xs text-muted-foreground">
          {config.bedrijfsnaam}
        </p>
      </footer>

      {/* Cancel Confirmation Dialog */}
      <AlertDialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('driver.cancelConfirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('driver.cancelConfirmDescription')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCancelTrip}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t('driver.cancelTrip')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <TripConfirmationModal
        open={showConfirmationModal}
        onClose={() => {
          setShowConfirmationModal(false);
          setConfirmationData(null);
        }}
        data={confirmationData}
      />

      <TripCompletionModal
        open={showCompletionModal}
        onClose={() => {
          setShowCompletionModal(false);
          setCompletionContext(null);
        }}
        onConfirm={handleCompletionConfirm}
        estimatedDistanceKm={completionContext?.estimatedKm ?? 0}
      />
    </div>
  );
}
