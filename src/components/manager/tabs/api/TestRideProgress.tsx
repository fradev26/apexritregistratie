import { Progress } from '@/components/ui/progress';
import { CheckCircle2, Circle, XCircle } from 'lucide-react';
import { TestRide } from '@/hooks/useChironTestPhase';

interface TestRideProgressProps {
  successfulMessages: number;
  totalRequired: number;
  rides: TestRide[];
}

export function TestRideProgress({ successfulMessages, totalRequired, rides }: TestRideProgressProps) {
  const percentage = Math.min((successfulMessages / totalRequired) * 100, 100);

  const getStatusIcon = (success: boolean | null) => {
    if (success === null) {
      return <Circle className="h-4 w-4 text-muted-foreground" />;
    }
    if (success) {
      return <CheckCircle2 className="h-4 w-4 text-green-600" />;
    }
    return <XCircle className="h-4 w-4 text-destructive" />;
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">Voortgang</span>
          <span className="text-muted-foreground">
            {successfulMessages}/{totalRequired} berichten succesvol
          </span>
        </div>
        <Progress value={percentage} className="h-2" />
      </div>

      {rides.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium">Testritten</h4>
          <div className="space-y-1.5">
            {rides.map((ride) => (
              <div
                key={ride.ritnummer}
                className="flex items-center justify-between rounded-md border bg-card p-2 text-sm"
              >
                <span className="font-mono text-xs">{ride.ritnummer}</span>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5">
                    {getStatusIcon(ride.vertrekSuccess)}
                    <span className="text-xs text-muted-foreground">Vertrek</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {getStatusIcon(ride.aankomstSuccess)}
                    <span className="text-xs text-muted-foreground">Aankomst</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {rides.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Nog geen testritten verzonden. Start met een vertrek bericht.
        </p>
      )}
    </div>
  );
}
