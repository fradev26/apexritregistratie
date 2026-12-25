import { AlertTriangle, TrendingUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

interface TestDataPreviewProps {
  vehiclePlate: string | null;
  driverLicense: string | null;
  vehicleError: string | null;
}

export function TestDataPreview({
  vehiclePlate,
  driverLicense,
  vehicleError,
}: TestDataPreviewProps) {
  const { t } = useTranslation();

  if (vehicleError) {
    return (
      <Alert className="border-warning/30 bg-warning/10">
        <AlertTriangle className="h-4 w-4 text-warning" />
        <AlertTitle className="text-warning">
          {t('manager.testPhase.missingAssets')}
        </AlertTitle>
        <AlertDescription className="text-warning">
          {vehicleError}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert className="border-info/30 bg-info/10">
      <TrendingUp className="h-4 w-4 text-info" />
      <AlertTitle className="text-info">
        {t('manager.testPhase.testDataPreview')}
      </AlertTitle>
      <AlertDescription className="text-info space-y-2 mt-2">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-medium opacity-75">
              {t('manager.testPhase.licensePlate')}
            </p>
            <p className="font-mono text-sm font-semibold">{vehiclePlate}</p>
          </div>
          <div>
            <p className="text-xs font-medium opacity-75">
              {t('manager.testPhase.driverLicense')}
            </p>
            <p className="font-mono text-sm font-semibold">{driverLicense}</p>
          </div>
        </div>
      </AlertDescription>
    </Alert>
  );
}
