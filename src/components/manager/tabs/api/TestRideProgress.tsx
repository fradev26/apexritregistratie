import { useTranslation } from 'react-i18next';
import { Progress } from '@/components/ui/progress';
import { CheckCircle2, Circle, XCircle, Loader2 } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { TestRide, BatchProgress } from '@/hooks/useChironTestPhase';
import { describeChironError } from '@/lib/chiron-error-codes';

interface TestRideProgressProps {
  successfulMessages: number;
  totalRequired: number;
  rides: TestRide[];
  batchProgress?: BatchProgress;
}

function StatusIcon({
  success,
  errorCodes,
  errorMessage,
}: {
  success: boolean | null;
  errorCodes?: string[];
  errorMessage?: string | null;
}) {
  if (success === null) {
    return <Circle className="h-4 w-4 text-muted-foreground" />;
  }
  if (success) {
    return <CheckCircle2 className="h-4 w-4 text-green-600" />;
  }

  const codes = errorCodes ?? [];
  const tooltipContent = (
    <div className="space-y-1 text-xs max-w-xs">
      {codes.length > 0 ? (
        codes.map((code) => (
          <div key={code}>
            <span className="font-mono font-semibold">{code}</span>: {describeChironError(code)}
          </div>
        ))
      ) : errorMessage ? (
        <div>{errorMessage}</div>
      ) : (
        <div>Onbekende fout</div>
      )}
    </div>
  );

  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <XCircle className="h-4 w-4 text-destructive cursor-help" />
        </TooltipTrigger>
        <TooltipContent side="left">{tooltipContent}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function TestRideProgress({ successfulMessages, totalRequired, rides, batchProgress }: TestRideProgressProps) {
  const { t } = useTranslation();
  const percentage = Math.min((successfulMessages / totalRequired) * 100, 100);
  const isRunningBatch = batchProgress?.isRunning ?? false;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">
            {isRunningBatch ? t('manager.testPhase.progress.autoTestRunning') : t('manager.testPhase.progress.title')}
          </span>
          <span className="text-muted-foreground">
            {t('manager.testPhase.progress.messagesSuccess', { success: successfulMessages, total: totalRequired })}
          </span>
        </div>
        <div className="relative">
          <Progress value={percentage} className="h-2" />
          {isRunningBatch && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="h-2 w-full animate-pulse rounded-full bg-primary/30" />
            </div>
          )}
        </div>
      </div>

      {isRunningBatch && rides.length === 0 && (
        <div className="flex items-center gap-2 rounded-md border border-primary/20 bg-primary/5 p-3 text-sm">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <span>{t('manager.testPhase.progress.sendingRides')}</span>
        </div>
      )}

      {rides.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium">{t('manager.testPhase.progress.testRides')}</h4>
          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {rides.map((ride) => (
              <div
                key={ride.ritnummer}
                className="flex items-center justify-between rounded-md border bg-card p-2 text-sm"
              >
                <span className="font-mono text-xs">{ride.ritnummer}</span>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5">
                    <StatusIcon
                      success={ride.vertrekSuccess}
                      errorCodes={ride.vertrekErrorCodes}
                      errorMessage={ride.vertrekError}
                    />
                    <span className="text-xs text-muted-foreground">{t('manager.testPhase.progress.departure')}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusIcon
                      success={ride.aankomstSuccess}
                      errorCodes={ride.aankomstErrorCodes}
                      errorMessage={ride.aankomstError}
                    />
                    <span className="text-xs text-muted-foreground">{t('manager.testPhase.progress.arrival')}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {rides.length === 0 && !isRunningBatch && (
        <p className="text-sm text-muted-foreground">
          {t('manager.testPhase.progress.noRidesYet')}
        </p>
      )}
    </div>
  );
}
