import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Euro, Navigation, Clock, MapPin } from 'lucide-react';

interface TripConfirmationData {
  ritnummer: string;
  kostprijs: number;
  afstand: number;
  startTime: string;
  endTime: string;
  startLocation?: { latitude: number; longitude: number };
  endLocation?: { latitude: number; longitude: number };
}

interface TripConfirmationModalProps {
  open: boolean;
  onClose: () => void;
  data: TripConfirmationData | null;
}

export function TripConfirmationModal({ open, onClose, data }: TripConfirmationModalProps) {
  const { t, i18n } = useTranslation();

  if (!data) return null;

  const formatTime = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleTimeString(i18n.language === 'nl' ? 'nl-BE' : i18n.language === 'fr' ? 'fr-BE' : 'en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatPrice = (price: number) => {
    return price.toFixed(2).replace('.', ',');
  };

  const formatDistance = (distance: number) => {
    return distance.toFixed(1).replace('.', ',');
  };

  // Calculate duration
  const startDate = new Date(data.startTime);
  const endDate = new Date(data.endTime);
  const durationMinutes = Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60));

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-primary/10">
              <CheckCircle2 className="h-6 w-6 text-primary" />
            </div>
            <div>
              <DialogTitle>{t('driver.confirmation.title')}</DialogTitle>
              <DialogDescription>
                {t('driver.confirmation.description')}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Trip Number */}
          <div className="bg-muted/50 rounded-lg p-4">
            <p className="text-sm text-muted-foreground mb-1">{t('driver.confirmation.tripNumber')}</p>
            <p className="text-lg font-mono font-bold">{data.ritnummer}</p>
          </div>

          {/* Summary Grid */}
          <div className="grid grid-cols-2 gap-3">
            {/* Price */}
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <Euro className="h-4 w-4" />
                <span className="text-sm">{t('driver.confirmation.price')}</span>
              </div>
              <p className="text-xl font-bold">€{formatPrice(data.kostprijs)}</p>
            </div>

            {/* Distance */}
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <Navigation className="h-4 w-4" />
                <span className="text-sm">{t('driver.confirmation.distance')}</span>
              </div>
              <p className="text-xl font-bold">{formatDistance(data.afstand)} km</p>
            </div>

            {/* Duration */}
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <Clock className="h-4 w-4" />
                <span className="text-sm">{t('driver.confirmation.duration')}</span>
              </div>
              <p className="text-xl font-bold">{durationMinutes} min</p>
            </div>

            {/* Time */}
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <MapPin className="h-4 w-4" />
                <span className="text-sm">{t('driver.confirmation.time')}</span>
              </div>
              <p className="text-lg font-bold">
                {formatTime(data.startTime)} - {formatTime(data.endTime)}
              </p>
            </div>
          </div>

          {/* Success Message */}
          <div className="bg-primary/10 border border-primary/30 rounded-lg p-3 text-center">
            <p className="text-sm text-primary font-medium">
              {t('driver.confirmation.sentToChiron')}
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button onClick={onClose} className="w-full h-12">
            {t('driver.confirmation.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
