import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { CostInputModal } from '@/components/CostInputModal';
import { useActiveTrip } from '@/hooks/useActiveTrip';
import { useGeolocation } from '@/hooks/useGeolocation';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { sendChironRequest, generateRitnummer, syncPendingTrips } from '@/lib/chironApi';
import { DriverConfig, ChironTaxiritRequest } from '@/types/driver';
import { LogOut, Car, User, Building2, MapPin } from 'lucide-react';
import { toast } from 'sonner';

interface DriverDashboardProps {
  config: DriverConfig;
  onLogout: () => void;
}

export function DriverDashboard({ config, onLogout }: DriverDashboardProps) {
  const { activeTrip, startTrip, endTrip, isLoading } = useActiveTrip();
  const { getCurrentPosition, isLoading: geoLoading, error: geoError } = useGeolocation();
  const isOnline = useOnlineStatus();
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
      startTrip({
        ritnummer,
        startTime: now.toISOString(),
        startLocation: {
          latitude: position.latitude,
          longitude: position.longitude,
        },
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

  return (
    <div className="min-h-screen bg-background safe-area-top safe-area-bottom">
      {/* Header */}
      <header className="sticky top-0 bg-card border-b border-border p-4 z-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-primary">APEX</h1>
            <OnlineIndicator />
          </div>
          <Button variant="ghost" size="icon" onClick={onLogout}>
            <LogOut className="h-5 w-5" />
          </Button>
        </div>
      </header>

      {/* Main content */}
      <main className="p-4 space-y-4">
        {/* Driver info card */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-3">
              <User className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm text-muted-foreground">Chauffeur</p>
                <p className="font-medium">{config.chauffeurNaam}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Car className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm text-muted-foreground">Voertuig</p>
                <p className="font-medium">{config.nummerplaat}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Building2 className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm text-muted-foreground">Bedrijf</p>
                <p className="font-medium">{config.bedrijfsnaam}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* GPS status */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <MapPin className={`h-5 w-5 ${currentPosition ? 'text-primary' : 'text-destructive'}`} />
              <div>
                <p className="text-sm text-muted-foreground">GPS Status</p>
                <p className="font-medium">
                  {geoError ? 'Niet beschikbaar' : currentPosition ? 'Actief' : geoLoading ? 'Zoeken...' : 'Niet beschikbaar'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Active trip info */}
        {activeTrip && (
          <Card className="border-primary">
            <CardContent className="p-4">
              <p className="text-sm text-muted-foreground">Actieve Rit</p>
              <p className="font-mono text-lg">{activeTrip.ritnummer}</p>
              <p className="text-sm text-muted-foreground mt-1">
                Gestart om {new Date(activeTrip.startTime).toLocaleTimeString('nl-BE')}
              </p>
            </CardContent>
          </Card>
        )}

        {/* START/STOP Button */}
        <div className="pt-4">
          {!activeTrip ? (
            <Button
              className="w-full h-32 text-3xl font-bold bg-[hsl(var(--start))] hover:bg-[hsl(var(--start))]/90"
              onClick={handleStart}
              disabled={isLoading || geoLoading}
            >
              START
            </Button>
          ) : (
            <Button
              className="w-full h-32 text-3xl font-bold bg-[hsl(var(--stop))] hover:bg-[hsl(var(--stop))]/90"
              onClick={handleStop}
              disabled={isLoading || pendingEndTrip || geoLoading}
            >
              STOP
            </Button>
          )}
        </div>
      </main>

      {/* Cost Modal */}
      <CostInputModal
        open={showCostModal}
        onSubmit={handleCostSubmit}
        onCancel={handleCostCancel}
      />
    </div>
  );
}
