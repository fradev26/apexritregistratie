import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Euro, MapPin, Navigation } from 'lucide-react';

interface CostInputModalProps {
  open: boolean;
  onSubmit: (kostprijs: number, afstand: number) => void;
  onCancel: () => void;
  calculatedDistance?: number;
}

export function CostInputModal({ open, onSubmit, onCancel, calculatedDistance }: CostInputModalProps) {
  const { t } = useTranslation();
  const [kostprijs, setKostprijs] = useState('');
  const [afstand, setAfstand] = useState('');
  const [error, setError] = useState('');

  // Pre-fill calculated distance when modal opens
  useEffect(() => {
    if (open && calculatedDistance !== undefined && calculatedDistance > 0) {
      setAfstand(calculatedDistance.toString().replace('.', ','));
    }
  }, [open, calculatedDistance]);

  const handleSubmit = () => {
    setError('');

    const kostprijsNum = parseFloat(kostprijs.replace(',', '.'));
    const afstandNum = parseFloat(afstand.replace(',', '.'));

    if (isNaN(kostprijsNum) || kostprijsNum < 0) {
      setError(t('driver.costModal.invalidCost'));
      return;
    }

    if (isNaN(afstandNum) || afstandNum < 0) {
      setError(t('driver.costModal.invalidDistance'));
      return;
    }

    onSubmit(kostprijsNum, afstandNum);
    setKostprijs('');
    setAfstand('');
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('driver.costModal.title')}</DialogTitle>
          <DialogDescription>
            {t('driver.costModal.description')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="kostprijs" className="flex items-center gap-2">
              <Euro className="h-4 w-4" />
              {t('driver.costModal.costLabel')}
            </Label>
            <Input
              id="kostprijs"
              type="text"
              inputMode="decimal"
              value={kostprijs}
              onChange={(e) => setKostprijs(e.target.value)}
              placeholder="0,00"
              className="h-14 text-xl text-center"
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="afstand" className="flex items-center gap-2">
              <Navigation className="h-4 w-4" />
              {t('driver.costModal.distanceLabel')}
              {calculatedDistance !== undefined && calculatedDistance > 0 && (
                <span className="text-xs text-muted-foreground ml-auto flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {t('driver.costModal.gpsCalculated')}
                </span>
              )}
            </Label>
            <Input
              id="afstand"
              type="text"
              inputMode="decimal"
              value={afstand}
              onChange={(e) => setAfstand(e.target.value)}
              placeholder="0,0"
              className="h-14 text-xl text-center"
            />
          </div>

          {error && (
            <p className="text-sm text-destructive text-center">{error}</p>
          )}
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button
            onClick={handleSubmit}
            className="w-full h-12 bg-destructive hover:bg-destructive/90"
          >
            {t('driver.costModal.submitButton')}
          </Button>
          <Button
            variant="outline"
            onClick={onCancel}
            className="w-full h-12"
          >
            {t('common.cancel')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}