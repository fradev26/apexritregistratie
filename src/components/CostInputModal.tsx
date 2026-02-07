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
import { Separator } from '@/components/ui/separator';
import { 
  Euro, 
  MapPin, 
  Navigation, 
  Calculator, 
  Pencil, 
  Moon, 
  Clock, 
  Calendar, 
  Loader2 
} from 'lucide-react';
import { calculateRidePrice, formatPriceForInput, type PriceCalculation } from '@/lib/pricing';

interface CostInputModalProps {
  open: boolean;
  onSubmit: (kostprijs: number, afstand: number) => void;
  onCancel: () => void;
  calculatedDistance?: number;
  durationMinutes?: number;
  startTime?: string;
  endTime?: string;
}

// Sanitize decimal input - removes invalid characters and limits decimals
// Keeps comma as decimal separator for display (Belgian locale)
const sanitizeDecimalInput = (value: string, decimals: number): string => {
  if (!value) return '';
  
  // Remove all characters except digits, dots and commas
  let cleaned = value.replace(/[^0-9.,]/g, '');
  
  // Normalize: replace dot with comma for consistent display
  cleaned = cleaned.replace('.', ',');
  
  // Prevent multiple commas
  const parts = cleaned.split(',');
  if (parts.length > 2) {
    cleaned = parts[0] + ',' + parts.slice(1).join('');
  }
  
  // Limit decimal places
  const [integerPart, decimalPart] = cleaned.split(',');
  if (decimalPart && decimalPart.length > decimals) {
    cleaned = integerPart + ',' + decimalPart.slice(0, decimals);
  }
  
  return cleaned;
};

// Parse localized number - returns null for invalid/empty, distinguishes from 0
const parseLocalizedNumber = (value: string): number | null => {
  if (!value || value.trim() === '') return null;
  
  const sanitized = value.replace(',', '.').trim();
  const parsed = parseFloat(sanitized);
  
  return isNaN(parsed) ? null : parsed;
};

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
  const [hasInitialized, setHasInitialized] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Calculate initial price - memoized to prevent recalculation
  const initialPriceCalculation = useMemo<PriceCalculation | null>(() => {
    if (!calculatedDistance || !durationMinutes || !startTime) {
      return null;
    }
    
    const start = new Date(startTime);
    const end = endTime ? new Date(endTime) : new Date();
    
    return calculateRidePrice(calculatedDistance, durationMinutes, start, end);
  }, [calculatedDistance, durationMinutes, startTime, endTime]);

  // Pre-fill fields ONLY when modal opens (stable dependency array)
  useEffect(() => {
    if (open && !hasInitialized) {
      // Reset states
      setIsManualPrice(false);
      setError('');
      setIsSubmitting(false);
      
      // Pre-fill distance
      if (calculatedDistance !== undefined && calculatedDistance > 0) {
        setAfstand(calculatedDistance.toFixed(1).replace('.', ','));
      } else {
        setAfstand('');
      }
      
      // Pre-fill price from calculation
      if (initialPriceCalculation) {
        setKostprijs(formatPriceForInput(initialPriceCalculation.totalPrice));
      } else {
        setKostprijs('');
      }
      
      setHasInitialized(true);
    }
    
    // Reset hasInitialized when modal closes
    if (!open) {
      setHasInitialized(false);
    }
  }, [open, hasInitialized, calculatedDistance, initialPriceCalculation]);

  const handlePriceChange = (value: string) => {
    const sanitized = sanitizeDecimalInput(value, 2);
    setKostprijs(sanitized);
    setError(''); // Clear error on input change
    
    // Mark as manual if user changes the calculated price
    if (initialPriceCalculation && sanitized !== formatPriceForInput(initialPriceCalculation.totalPrice)) {
      setIsManualPrice(true);
    }
  };

  const handleDistanceChange = (value: string) => {
    const sanitized = sanitizeDecimalInput(value, 2);
    setAfstand(sanitized);
    setError(''); // Clear error on input change
  };

  const handleResetToCalculated = () => {
    if (initialPriceCalculation) {
      setKostprijs(formatPriceForInput(initialPriceCalculation.totalPrice));
      setIsManualPrice(false);
      setError('');
    }
  };

  const handleSubmit = () => {
    // Prevent double submission
    if (isSubmitting) return;
    
    setError('');

    const kostprijsNum = parseLocalizedNumber(kostprijs);
    const afstandNum = parseLocalizedNumber(afstand);

    // Check for null (invalid input) vs 0 (valid value)
    if (kostprijsNum === null) {
      setError(t('driver.costModal.invalidCost'));
      return;
    }

    if (kostprijsNum < 0) {
      setError(t('driver.costModal.invalidCost'));
      return;
    }

    // Minimum €5,00 only applies when NOT manually adjusted
    if (!isManualPrice && kostprijsNum < 5) {
      setError(t('driver.costModal.minimumPrice', { min: '5,00' }));
      return;
    }

    if (afstandNum === null || afstandNum < 0) {
      setError(t('driver.costModal.invalidDistance'));
      return;
    }

    setIsSubmitting(true);
    
    // Call onSubmit - parent handles async logic
    onSubmit(kostprijsNum, afstandNum);
    
    // Reset state after successful submit
    setKostprijs('');
    setAfstand('');
    setIsManualPrice(false);
    setIsSubmitting(false);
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
        {initialPriceCalculation && (
          <div className="bg-muted/50 rounded-lg p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground mb-3">
              <Calculator className="h-4 w-4 text-primary" />
              {t('driver.pricing.calculatedPrice')}
            </div>
            
            {/* Breakdown items */}
            <div className="space-y-1.5 text-sm">
              {initialPriceCalculation.breakdown.map((item, index) => (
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
              <span className="text-lg">€{initialPriceCalculation.totalPrice.toFixed(2).replace('.', ',')}</span>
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
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              value={kostprijs}
              onChange={(e) => handlePriceChange(e.target.value)}
              placeholder="0,00"
              className="flex h-14 w-full rounded-md border border-input bg-background px-3 py-2 text-xl text-center ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 flex-1 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              autoFocus
              disabled={isSubmitting}
            />
            {isManualPrice && initialPriceCalculation && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-14 w-14"
                onClick={handleResetToCalculated}
                title={t('driver.pricing.resetToCalculated')}
                disabled={isSubmitting}
              >
                <Calculator className="h-5 w-5" />
              </Button>
            )}
          </div>
          {initialPriceCalculation && (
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
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              value={afstand}
              onChange={(e) => handleDistanceChange(e.target.value)}
              placeholder="0,0"
              className="flex h-14 w-full rounded-md border border-input bg-background px-3 py-2 text-xl text-center ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              disabled={isSubmitting}
            />
          </div>

          {error && (
            <p className="text-sm text-destructive text-center">{error}</p>
          )}
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="w-full h-12 bg-destructive hover:bg-destructive/90"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                {t('common.processing')}
              </>
            ) : (
              t('driver.costModal.submitButton')
            )}
          </Button>
          <Button
            variant="outline"
            onClick={onCancel}
            disabled={isSubmitting}
            className="w-full h-12"
          >
            {t('common.cancel')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
