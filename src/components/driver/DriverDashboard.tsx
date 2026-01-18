import { useState, useEffect, useMemo } from 'react';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { OfflineIndicator } from '@/components/OfflineIndicator';
import { CostInputModal } from '@/components/CostInputModal';
import { NoVehicleScreen } from '@/components/driver/NoVehicleScreen';
import { useActiveTrip } from '@/hooks/useActiveTrip';
import { useGeolocation } from '@/hooks/useGeolocation';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useElapsedTime } from '@/hooks/useElapsedTime';
import { sendChironRequest, generateRitnummer, syncPendingTrips } from '@/lib/chironApi';
import { calculateDistance } from '@/lib/distance';
import { supabase } from '@/integrations/supabase/client';
import { DriverConfig, ChironTaxiritRequest } from '@/types/driver';
import { LogOut, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

interface DriverDashboardProps {
  config: DriverConfig;
  onLogout: () => void;
}

export function DriverDashboard({ config, onLogout }: DriverDashboardProps) {
  const { activeTrip, startTrip, endTrip, isLoading } = useActiveTrip();
  const { getCurrentPosition, isLoading: geoLoading, error: geoError } = useGeolocation();
  const isOnline = useOnlineStatus();
  const elapsedTime = useElapsedTime(activeTrip?.startTime || null);
  const [showCostModal, setShowCostModal] = useState(false);
  const [pendingEndTrip, setPendingEndTrip] = useState(false);
  const [currentPosition, setCurrentPosition] = useState<{ latitude: number; longitude: number } | null>(null);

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
          toast.success(`${synced} rit(ten) gesynchroniseerd`);
        }
        if (failed > 0) {
          toast.warning(`${failed} rit(ten) niet kunnen synchroniseren`);
        }
      });
    }
  }, [isOnline, getCurrentPosition]);

  const handleStart = async () => {
    let position = currentPosition;
    
    // Try to get fresh position
    try {
      position = await getCurrentPosition();
      setCurrentPosition(position);
    } catch (error) {
      if (!position) {
        toast.error('GPS positie niet beschikbaar');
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
    };

    const result = await sendChironRequest(payload, isOnline);
    
    if (result.success) {
      let rideId: string | undefined;
      
      // Save ride to database if we have the required IDs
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
            console.error('Failed to save ride to database:', error);
          } else {
            rideId = ride.id;
          }
        } catch (dbError) {
          console.error('Database error saving ride:', dbError);
        }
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
      const isOffline = result.data && typeof result.data === 'object' && 'offline' in result.data;
      toast.success(isOffline ? 'Rit gestart (offline opgeslagen)' : 'Rit gestart');
    } else {
      toast.error(result.error || 'Kon rit niet starten');
    }
  };

  const handleStop = async () => {
    // Try to get fresh position
    try {
      const position = await getCurrentPosition();
      setCurrentPosition(position);
    } catch (error) {
      if (!currentPosition) {
        toast.error('GPS positie niet beschikbaar');
        return;
      }
    }
    setPendingEndTrip(true);
    setShowCostModal(true);
  };

  const handleCostSubmit = async (kostprijs: number, afstand: number) => {
    if (!activeTrip || !currentPosition) return;

    const now = new Date();
    const payload: ChironTaxiritRequest = {
      ritnummer: activeTrip.ritnummer,
      status: 'aankomst',
      nummerplaatVoertuig: config.nummerplaat,
      bestuurderspasnummer: config.bestuurderspasnummer,
      kboNummerExploitant: config.kboNummer,
      aankomsttijdstip: now.toISOString(),
      aankomstpuntLengtegraad: currentPosition.longitude,
      aankomstpuntBreedtegraad: currentPosition.latitude,
      kostprijs,
      afstand,
    };

    const result = await sendChironRequest(payload, isOnline);

    if (result.success) {
      // Update ride in database with end data
      if (activeTrip.rideId) {
        try {
          const { error } = await supabase
            .from('rides')
            .update({
              end_time: now.toISOString(),
              end_lat: currentPosition.latitude,
              end_lng: currentPosition.longitude,
              cost: kostprijs,
              distance: afstand,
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
      
      endTrip();
      const isOffline = result.data && typeof result.data === 'object' && 'offline' in result.data;
      toast.success(isOffline ? 'Rit beëindigd (offline opgeslagen)' : 'Rit beëindigd');
    } else {
      toast.error(result.error || 'Kon rit niet beëindigen');
    }

    setShowCostModal(false);
    setPendingEndTrip(false);
  };

  const handleCostCancel = () => {
    setShowCostModal(false);
    setPendingEndTrip(false);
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

  // Calculate distance between start and current/end position
  const calculatedDistance = useMemo(() => {
    if (!activeTrip?.startLocation || !currentPosition) return undefined;
    return calculateDistance(
      activeTrip.startLocation.latitude,
      activeTrip.startLocation.longitude,
      currentPosition.latitude,
      currentPosition.longitude
    );
  }, [activeTrip?.startLocation, currentPosition]);

  // Show blocking screen if driver has no vehicle assignment
  if (!config.hasVehicleAssignment) {
    return <NoVehicleScreen onLogout={onLogout} />;
  }

  // SVG arc parameters
  const size = 280;
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Offline Banner */}
      <OfflineIndicator />

      {/* Skip Link for keyboard navigation */}
      <a
        href="#driver-main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:bg-primary focus:text-primary-foreground focus:px-4 focus:py-2 focus:rounded-md"
      >
        Ga naar hoofdinhoud
      </a>

      {/* Minimal Header with iOS safe area support */}
      <header className="flex items-center justify-end gap-3 p-4 pt-safe" role="banner">
        <LanguageSwitcher />
        <OnlineIndicator />
        <div 
          className={`flex items-center justify-center w-8 h-8 rounded-full ${hasGps ? 'text-primary' : 'text-destructive'}`}
          role="status"
          aria-label={hasGps ? 'GPS verbonden' : 'GPS niet beschikbaar'}
        >
          <MapPin className="h-5 w-5" aria-hidden="true" />
        </div>
        <button 
          onClick={onLogout}
          className="flex items-center justify-center w-10 h-10 rounded-full bg-muted/50 text-muted-foreground hover:bg-muted transition-colors"
          aria-label="Uitloggen"
        >
          <LogOut className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      {/* Central Gauge Button */}
      <main id="driver-main" className="flex-1 flex flex-col items-center justify-center px-4" role="main">
        <button
          onClick={handleGaugeClick}
          disabled={isDisabled}
          aria-label={
            isActive 
              ? `Actieve rit ${activeTrip.ritnummer}, duur ${elapsedTime}. Tap om te stoppen.` 
              : 'Start nieuwe rit'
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
          {/* SVG Ring */}
          <svg
            className="absolute inset-0 -rotate-90"
            width={size}
            height={size}
          >
            {/* Background ring */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth={strokeWidth}
              className="text-muted/30"
            />
            {/* Animated arc */}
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
            {/* Gradient definition */}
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

          {/* Inner content */}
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
                {/* Timer */}
                <span className="text-5xl font-mono font-bold text-white tracking-wider">
                  {elapsedTime}
                </span>
                {/* Trip number */}
                <span className="text-sm font-medium text-white/70 mt-2">
                  RIT #{activeTrip.ritnummer}
                </span>
                {/* Status */}
                <span className="text-xs text-red-400 mt-3 uppercase tracking-widest">
                  Tap om te stoppen
                </span>
              </>
            ) : (
              <>
                {/* Status text */}
                <span className="text-2xl font-bold text-white tracking-wider">
                  BESCHIKBAAR
                </span>
                {/* Instruction */}
                <span className="text-xs text-green-400 mt-3 uppercase tracking-widest">
                  Tap om te starten
                </span>
              </>
            )}
          </div>
        </button>
      </main>

      {/* Compact Footer with iOS safe area support */}
      <footer className="p-6 pb-safe text-center space-y-1">
        <p className="text-sm font-medium text-foreground">
          {config.chauffeurNaam} · {config.nummerplaat}
        </p>
        <p className="text-xs text-muted-foreground">
          {config.bedrijfsnaam}
        </p>
      </footer>

      {/* Cost Modal */}
      <CostInputModal
        open={showCostModal}
        onSubmit={handleCostSubmit}
        onCancel={handleCostCancel}
        calculatedDistance={calculatedDistance}
      />
    </div>
  );
}
