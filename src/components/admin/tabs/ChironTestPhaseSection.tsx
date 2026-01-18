import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';
import { 
  CheckCircle, 
  XCircle, 
  RefreshCw, 
  AlertTriangle,
  Plug,
  TestTube,
  Zap
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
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
import { Skeleton } from '@/components/ui/skeleton';
import { useAdminChironTestPhase, AdminTestPhaseStatus } from '@/hooks/useAdminChironTestPhase';

interface ChironTestPhaseSectionProps {
  companyId: string;
  companyName: string;
}

export function ChironTestPhaseSection({ companyId, companyName }: ChironTestPhaseSectionProps) {
  const { getTestPhaseStatus, resetTestPhase, isLoading, isResetting } = useAdminChironTestPhase();
  const [status, setStatus] = useState<AdminTestPhaseStatus | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  useEffect(() => {
    loadStatus();
  }, [companyId]);

  const loadStatus = async () => {
    const result = await getTestPhaseStatus(companyId);
    setStatus(result);
  };

  const handleReset = async () => {
    const success = await resetTestPhase(companyId);
    if (success) {
      setShowResetConfirm(false);
      loadStatus();
    }
  };

  if (isLoading && !status) {
    return (
      <div className="border-t pt-4 space-y-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (!status) {
    return null;
  }

  const progressPercentage = Math.min((status.successfulMessages / 10) * 100, 100);

  return (
    <div className="border-t pt-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Plug className="h-4 w-4 text-muted-foreground" />
          <p className="text-sm font-medium">Chiron API Testfase</p>
        </div>
        {status.hasCredentials && (
          <Badge 
            variant={status.environment === 'production' ? 'default' : 'outline'}
            className={status.environment === 'production' 
              ? 'bg-green-500/10 text-green-600 border-green-500/20' 
              : ''
            }
          >
            {status.environment === 'production' ? (
              <>
                <Zap className="h-3 w-3 mr-1" />
                Productie
              </>
            ) : (
              <>
                <TestTube className="h-3 w-3 mr-1" />
                Test
              </>
            )}
          </Badge>
        )}
      </div>

      {!status.hasCredentials ? (
        <div className="bg-muted/50 rounded-lg p-3">
          <div className="flex items-center gap-2 text-muted-foreground">
            <XCircle className="h-4 w-4" />
            <p className="text-sm">Geen API credentials geconfigureerd</p>
          </div>
        </div>
      ) : status.completedAt || status.environment === 'production' ? (
        <div className="bg-green-500/5 border border-green-500/20 rounded-lg p-3 space-y-3">
          <div className="flex items-center gap-2 text-green-600">
            <CheckCircle className="h-4 w-4" />
            <p className="text-sm font-medium">Productie actief</p>
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div>
              <p className="text-muted-foreground">Testritten</p>
              <p className="font-medium">{status.successfulMessages}/10 succesvol</p>
            </div>
            {status.completedAt && (
              <div>
                <p className="text-muted-foreground">Geactiveerd op</p>
                <p className="font-medium">
                  {format(new Date(status.completedAt), 'dd MMM yyyy', { locale: nl })}
                </p>
              </div>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full text-orange-600 hover:text-orange-700 hover:bg-orange-50 border-orange-200"
            onClick={() => setShowResetConfirm(true)}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Reset testfase
          </Button>
        </div>
      ) : (
        <div className="bg-muted/50 rounded-lg p-3 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Testrit voortgang</p>
            <p className="text-sm font-medium">{status.successfulMessages}/10</p>
          </div>
          <Progress value={progressPercentage} className="h-2" />
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{status.totalMessages} berichten verstuurd</span>
            <span>•</span>
            <span>{status.successfulMessages} succesvol</span>
          </div>
          {status.totalMessages > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="w-full text-orange-600 hover:text-orange-700 hover:bg-orange-50 border-orange-200"
              onClick={() => setShowResetConfirm(true)}
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Reset testfase
            </Button>
          )}
        </div>
      )}

      {/* Reset Confirmation Dialog */}
      <AlertDialog open={showResetConfirm} onOpenChange={setShowResetConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-orange-600">
              <AlertTriangle className="h-5 w-5" />
              Testfase resetten?
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>
                Weet je zeker dat je de testfase wilt resetten voor <strong>{companyName}</strong>?
              </p>
              <p className="text-orange-600 font-medium">
                Dit zal het volgende doen:
              </p>
              <ul className="list-disc list-inside text-sm space-y-1 ml-2">
                <li>{status?.totalMessages || 0} testrit(ten) worden verwijderd</li>
                <li>De API omgeving wordt teruggezet naar "test"</li>
                <li>Het bedrijf moet opnieuw 10 testritten voltooien</li>
              </ul>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isResetting}>Annuleren</AlertDialogCancel>
            <AlertDialogAction
              className="bg-orange-600 text-white hover:bg-orange-700"
              onClick={handleReset}
              disabled={isResetting}
            >
              {isResetting ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Resetten...
                </>
              ) : (
                'Ja, reset testfase'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
