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
      <Alert className="border-orange-200/50 bg-orange-50/50 dark:border-orange-900/30 dark:bg-orange-950/20">
        <AlertTriangle className="h-4 w-4 text-orange-600" />
        <AlertTitle className="text-orange-900 dark:text-orange-200">
          {t('manager.testPhase.missingAssets')}
        </AlertTitle>
        <AlertDescription className="text-orange-800 dark:text-orange-300">
          {vehicleError}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert className="border-blue-200/50 bg-blue-50/50 dark:border-blue-900/30 dark:bg-blue-950/20">
      <TrendingUp className="h-4 w-4 text-blue-600" />
      <AlertTitle className="text-blue-900 dark:text-blue-200">
        {t('manager.testPhase.testDataPreview')}
      </AlertTitle>
      <AlertDescription className="text-blue-800 dark:text-blue-300 space-y-2 mt-2">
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
