import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { OnlineIndicator } from './OnlineIndicator';
import { CostInputModal } from './CostInputModal';
import { DriverConfig, ActiveTrip, ChironTaxiritRequest } from '@/types/driver';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useGeolocation } from '@/hooks/useGeolocation';
import { useActiveTrip } from '@/hooks/useActiveTrip';
import { sendChironRequest, syncPendingTrips, generateRitnummer } from '@/lib/chironApi';
import { getPendingTripsCount } from '@/lib/offlineStorage';
import { LogOut, Clock, MapPin, Loader2, AlertCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface DashboardProps {
  config: DriverConfig;
  onLogout: () => void;
}

export function Dashboard({ config, onLogout }: DashboardProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [showCostModal, setShowCostModal] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const isOnline = useOnlineStatus();
  const { getCurrentPosition, isLoading: geoLoading } = useGeolocation();
  const { activeTrip, startTrip, endTrip } = useActiveTrip();
  const { toast } = useToast();

  // Sync pending trips when coming online
  useEffect(() => {
    if (isOnline) {
      syncPendingTrips().then(({ synced, failed }) => {
        if (synced > 0) {
          toast({
            title: 'Ritten gesynchroniseerd',
            description: `${synced} rit(ten) succesvol verstuurd`,
          });
        }
        if (failed > 0) {
          toast({
            title: 'Synchronisatie fout',
            description: `${failed} rit(ten) konden niet worden verstuurd`,
            variant: 'destructive',
          });
        }
      });
    }
  }, [isOnline, toast]);

  // Update pending count with cleanup to prevent memory leaks
  useEffect(() => {
    let isMounted = true;
    
    const updateCount = async () => {
      const count = await getPendingTripsCount();
      if (isMounted) {
        setPendingCount(count);
      }
    };
    
    updateCount();
    const interval = setInterval(updateCount, 5000);
    
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const handleStart = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const position = await getCurrentPosition();
      const ritnummer = generateRitnummer();
      const vertrektijdstip = new Date().toISOString();

      const payload: ChironTaxiritRequest = {
        status: 'vertrek',
        ritnummer,
        vertrektijdstip,
        vertrekpuntLengtegraad: position.longitude,
        vertrekpuntBreedtegraad: position.latitude,
        nummerplaatVoertuig: config.nummerplaat,
        bestuurderspasnummer: config.bestuurderspasnummer,
        kboNummerExploitant: config.kboNummer,
      };

      const result = await sendChironRequest(payload, isOnline);

      if (result.success) {
        startTrip({
          ritnummer,
          startTime: vertrektijdstip,
          startLocation: {
            latitude: position.latitude,
            longitude: position.longitude,
          },
        });

        toast({
          title: 'Rit gestart',
          description: isOnline ? 'Vertrek geregistreerd' : 'Wordt verstuurd wanneer online',
        });
      } else {
        setError(result.error || 'Kon rit niet starten');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Onbekende fout');
    } finally {
      setIsLoading(false);
    }
  }, [config, isOnline, getCurrentPosition, startTrip, toast]);

  const handleStopClick = () => {
    setShowCostModal(true);
  };

  const handleStopConfirm = useCallback(async (kostprijs: number, afstand: number) => {
    if (!activeTrip) return;

    setShowCostModal(false);
    setIsLoading(true);
    setError(null);

    try {
      const position = await getCurrentPosition();
      const aankomsttijdstip = new Date().toISOString();

      const payload: ChironTaxiritRequest = {
        status: 'aankomst',
        ritnummer: activeTrip.ritnummer,
        aankomsttijdstip,
        aankomstpuntLengtegraad: position.longitude,
        aankomstpuntBreedtegraad: position.latitude,
        nummerplaatVoertuig: config.nummerplaat,
        bestuurderspasnummer: config.bestuurderspasnummer,
        kboNummerExploitant: config.kboNummer,
        kostprijs,
        afstand,
      };

      const result = await sendChironRequest(payload, isOnline);

      if (result.success) {
        endTrip();
        toast({
          title: 'Rit afgerond',
          description: isOnline ? 'Aankomst geregistreerd' : 'Wordt verstuurd wanneer online',
        });
      } else {
        setError(result.error || 'Kon rit niet afronden');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Onbekende fout');
    } finally {
      setIsLoading(false);
    }
  }, [activeTrip, config, isOnline, getCurrentPosition, endTrip, toast]);

  const formatTime = (isoString: string) => {
    return new Date(isoString).toLocaleTimeString('nl-BE', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getElapsedTime = (startTime: string) => {
    const start = new Date(startTime).getTime();
    const now = Date.now();
    const diff = Math.floor((now - start) / 1000 / 60);
    return `${diff} min`;
  };

  return (
    <div className="min-h-screen flex flex-col safe-area-top safe-area-bottom">
      {/* Header */}
      <header className="flex items-center justify-between p-4 border-b border-border">
        <div>
          <h1 className="text-2xl font-bold text-primary">APEX</h1>
        </div>
        <div className="flex items-center gap-4">
          {pendingCount > 0 && (
            <span className="text-sm text-[hsl(var(--offline))]">
              {pendingCount} wachtend
            </span>
          )}
          <OnlineIndicator />
          <Button variant="ghost" size="icon" onClick={onLogout}>
            <LogOut className="h-5 w-5" />
          </Button>
        </div>
      </header>

      {/* Driver Info */}
      <div className="p-4 border-b border-border">
        <Card className="bg-card/50">
          <CardContent className="p-4">
            <div className="flex justify-between items-start">
              <div>
                <p className="font-semibold text-lg">{config.chauffeurNaam}</p>
                <p className="text-sm text-muted-foreground">{config.bedrijfsnaam}</p>
              </div>
              <div className="text-right">
                <p className="font-mono text-lg">{config.nummerplaat}</p>
                <p className="text-sm text-muted-foreground">Pas: {config.bestuurderspasnummer}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col items-center justify-center p-8">
        {error && (
          <div className="mb-6 p-4 rounded-lg bg-destructive/10 border border-destructive/20 flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-destructive" />
            <p className="text-sm text-destructive">{error}</p>
          </div>
        )}

        {activeTrip ? (
          <>
            {/* Active Trip Info */}
            <div className="mb-8 text-center">
              <p className="text-sm text-muted-foreground mb-1">Rit actief</p>
              <p className="font-mono text-lg mb-4">{activeTrip.ritnummer}</p>
              <div className="flex items-center justify-center gap-6 text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  <span>Start: {formatTime(activeTrip.startTime)}</span>
                </div>
                <div className="flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  <span>{getElapsedTime(activeTrip.startTime)}</span>
                </div>
              </div>
            </div>

            {/* STOP Button */}
            <button
              onClick={handleStopClick}
              disabled={isLoading || geoLoading}
              className="w-40 h-40 rounded-full bg-[hsl(var(--stop))] hover:bg-[hsl(var(--stop))]/90 transition-all duration-200 flex items-center justify-center shadow-lg shadow-[hsl(var(--stop))]/30 disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
            >
              {isLoading || geoLoading ? (
                <Loader2 className="h-12 w-12 text-white animate-spin" />
              ) : (
                <span className="text-3xl font-bold text-white">STOP</span>
              )}
            </button>
          </>
        ) : (
          <>
            <p className="text-muted-foreground mb-8">Druk op START om een rit te beginnen</p>

            {/* START Button */}
            <button
              onClick={handleStart}
              disabled={isLoading || geoLoading}
              className="w-40 h-40 rounded-full bg-[hsl(var(--start))] hover:bg-[hsl(var(--start))]/90 transition-all duration-200 flex items-center justify-center shadow-lg shadow-[hsl(var(--start))]/30 disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
            >
              {isLoading || geoLoading ? (
                <Loader2 className="h-12 w-12 text-white animate-spin" />
              ) : (
                <span className="text-3xl font-bold text-white">START</span>
              )}
            </button>
          </>
        )}
      </div>

      {/* Cost Input Modal */}
      <CostInputModal
        open={showCostModal}
        onSubmit={handleStopConfirm}
        onCancel={() => setShowCostModal(false)}
      />
    </div>
  );
}
