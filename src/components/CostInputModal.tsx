import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Euro, MapPin, Navigation, Calculator, Pencil, Moon, Clock, Calendar } from 'lucide-react';
import { calculateRidePrice, formatPriceForInput, PriceCalculation } from '@/lib/pricing';
import { Separator } from '@/components/ui/separator';

interface CostInputModalProps {
  open: boolean;
  onSubmit: (kostprijs: number, afstand: number) => void;
  onCancel: () => void;
  calculatedDistance?: number;
  durationMinutes?: number;
  startTime?: string;
  endTime?: string;
}

export function CostInputModal({ 
  open, 
  onSubmit, 
  onCancel, 
  calculatedDistance,
  durationMinutes,
  startTime,
  endTime
}: CostInputModalProps) {
  const { t } = useTranslation();
  const [kostprijs, setKostprijs] = useState('');
  const [afstand, setAfstand] = useState('');
  const [error, setError] = useState('');
  const [isManualPrice, setIsManualPrice] = useState(false);

  // Helper to limit decimal places and normalize comma to dot
  const limitDecimals = (value: string, decimals: number) => {
    if (!value) return value;
    // Replace comma with dot for consistency
    const normalized = value.replace(',', '.');
    const [integerPart, decimalPart] = normalized.split('.') || [];
    if (!decimalPart) return normalized;
    return integerPart + '.' + decimalPart.slice(0, decimals);
  };

  // Parse localized number (handles both comma and dot as decimal separator)
  const parseLocalizedNumber = (value: string): number => {
    if (!value || value === '') return 0;
    // Replace comma with dot and parse
    const normalized = value.replace(',', '.');
    const parsed = parseFloat(normalized);
    return isNaN(parsed) ? 0 : parsed;
  };

  // Calculate price based on ride data
  const priceCalculation = useMemo<PriceCalculation | null>(() => {
    if (!calculatedDistance || !durationMinutes || !startTime) {
      return null;
    }
    
    const start = new Date(startTime);
    const end = endTime ? new Date(endTime) : new Date();
    
    return calculateRidePrice(calculatedDistance, durationMinutes, start, end);
  }, [calculatedDistance, durationMinutes, startTime, endTime]);

  // Track if modal was just opened (to prevent re-filling on every priceCalculation change)
  const [hasInitialized, setHasInitialized] = useState(false);

  // Pre-fill fields ONLY when modal opens (not on subsequent prop changes)
  useEffect(() => {
    if (open && !hasInitialized) {
      // Reset manual override state
      setIsManualPrice(false);
      setError('');
      
      // Pre-fill distance
      if (calculatedDistance !== undefined && calculatedDistance > 0) {
        setAfstand(calculatedDistance.toFixed(1).replace('.', ','));
      }
      
      // Pre-fill price from calculation
      if (priceCalculation) {
        setKostprijs(formatPriceForInput(priceCalculation.totalPrice));
      } else {
        setKostprijs('');
      }
      
      setHasInitialized(true);
    }
    
    // Reset hasInitialized when modal closes
    if (!open) {
      setHasInitialized(false);
    }
  }, [open, hasInitialized, calculatedDistance, priceCalculation]);

  const handlePriceChange = (value: string) => {
    // Limit to 2 decimal places
    const limited = limitDecimals(value, 2);
    setKostprijs(limited);
    // Mark as manual if user changes the calculated price
    if (priceCalculation && limited !== formatPriceForInput(priceCalculation.totalPrice)) {
      setIsManualPrice(true);
    }
  };

  const handleResetToCalculated = () => {
    if (priceCalculation) {
      setKostprijs(formatPriceForInput(priceCalculation.totalPrice));
      setIsManualPrice(false);
    }
  };

  const handleSubmit = () => {
    setError('');

    const kostprijsNum = parseLocalizedNumber(kostprijs);
    const afstandNum = parseLocalizedNumber(afstand);

    if (isNaN(kostprijsNum) || kostprijsNum < 0) {
      setError(t('driver.costModal.invalidCost'));
      return;
    }

    // Minimum €5,00 only applies when NOT manually adjusted
    // Manual overrides can be €0,00 or higher (e.g., for Uber rides)
    if (!isManualPrice && kostprijsNum < 5) {
      setError(t('driver.costModal.minimumPrice', { min: '5,00' }));
      return;
    }

    if (isNaN(afstandNum) || afstandNum < 0) {
      setError(t('driver.costModal.invalidDistance'));
      return;
    }

    onSubmit(kostprijsNum, afstandNum);
    setKostprijs('');
    setAfstand('');
    setIsManualPrice(false);
  };

  // Get surcharge icon based on type
  const getSurchargeIcon = (labelKey: string) => {
    if (labelKey.includes('night')) return <Moon className="h-3 w-3" />;
    if (labelKey.includes('peakHour')) return <Clock className="h-3 w-3" />;
    if (labelKey.includes('weekend')) return <Calendar className="h-3 w-3" />;
    return null;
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
          {/* Price Breakdown Section */}
          {priceCalculation && (
            <div className="bg-muted/50 rounded-lg p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-foreground mb-3">
                <Calculator className="h-4 w-4 text-primary" />
                {t('driver.pricing.calculatedPrice')}
              </div>
              
              {/* Breakdown items */}
              <div className="space-y-1.5 text-sm">
                {priceCalculation.breakdown.map((item, index) => (
                  <div 
                    key={index} 
                    className={`flex justify-between items-center ${item.isSurcharge ? 'text-primary' : 'text-muted-foreground'}`}
                  >
                    <span className="flex items-center gap-1.5">
                      {item.isSurcharge && getSurchargeIcon(item.labelKey)}
                      {t(item.labelKey, item.labelParams)}
                    </span>
                    <span className={item.isSurcharge ? 'font-medium' : ''}>
                      {item.isSurcharge ? '+' : ''}€{item.amount.toFixed(2).replace('.', ',')}
                    </span>
                  </div>
                ))}
              </div>
              
              <Separator className="my-2" />
              
              {/* Total */}
              <div className="flex justify-between items-center font-bold text-foreground">
                <span>{t('common.total').toUpperCase()}</span>
                <span className="text-lg">€{priceCalculation.totalPrice.toFixed(2).replace('.', ',')}</span>
              </div>
            </div>
          )}

          {/* Price Input */}
          <div className="space-y-2">
            <Label htmlFor="kostprijs" className="flex items-center gap-2">
              <Euro className="h-4 w-4" />
              {t('driver.costModal.costLabel')}
              {isManualPrice && (
                <span className="text-xs text-warning ml-auto flex items-center gap-1">
                  <Pencil className="h-3 w-3" />
                  {t('driver.pricing.manuallyAdjusted')}
                </span>
              )}
            </Label>
            <div className="flex gap-2">
              <input
                id="kostprijs"
                type="text"
                inputMode="decimal"
                pattern="[0-9]*[.,]?[0-9]*"
                value={kostprijs}
                onChange={(e) => handlePriceChange(e.target.value)}
                placeholder="0,00"
                className="flex h-14 w-full rounded-md border border-input bg-background px-3 py-2 text-xl text-center ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 flex-1 [appearance:textfield]"
                autoFocus
              />
              {isManualPrice && priceCalculation && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-14 w-14"
                  onClick={handleResetToCalculated}
                  title={t('driver.pricing.resetToCalculated')}
                >
                  <Calculator className="h-5 w-5" />
                </Button>
              )}
            </div>
            {priceCalculation && (
              <p className="text-xs text-muted-foreground">
                {t('driver.pricing.adjustHint')}
              </p>
            )}
          </div>

          {/* Distance Input */}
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
            <input
              id="afstand"
              type="text"
              inputMode="decimal"
              pattern="[0-9]*[.,]?[0-9]*"
              value={afstand}
              onChange={(e) => setAfstand(limitDecimals(e.target.value, 2))}
              placeholder="0,0"
              className="flex h-14 w-full rounded-md border border-input bg-background px-3 py-2 text-xl text-center ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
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
