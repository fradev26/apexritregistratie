import { useState } from 'react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Euro, MapPin, FileText } from 'lucide-react';

export interface TripCompletionData {
  afstandKm: number;
  kostprijsEur: number;
  contractnummer?: string;
  contractant?: string;
}

interface TripCompletionModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (data: TripCompletionData) => void;
  estimatedDistanceKm: number;
}

export function TripCompletionModal({
  open,
  onClose,
  onConfirm,
  estimatedDistanceKm,
}: TripCompletionModalProps) {
  const { t } = useTranslation();
  const [afstand, setAfstand] = useState(estimatedDistanceKm > 0 ? estimatedDistanceKm.toFixed(3) : '');
  const [kostprijs, setKostprijs] = useState('');
  const [isContract, setIsContract] = useState(false);
  const [contractnummer, setContractnummer] = useState('');
  const [contractant, setContractant] = useState('');
  const [error, setError] = useState<string | null>(null);

  const trimmedAfstand = afstand.trim();
  const trimmedKostprijs = kostprijs.trim();
  const canSubmit = trimmedAfstand !== '' && trimmedKostprijs !== '';

  const handleConfirm = () => {
    if (!trimmedAfstand) {
      setError('Afstand is verplicht voor Chiron (CH1108)');
      return;
    }
    if (!trimmedKostprijs) {
      setError('Kostprijs is verplicht voor Chiron (CH1109)');
      return;
    }

    const km = parseFloat(trimmedAfstand.replace(',', '.'));
    const eur = parseFloat(trimmedKostprijs.replace(',', '.'));

    if (isNaN(km) || km <= 0) {
      setError('Afstand moet groter zijn dan 0 km');
      return;
    }
    if (isNaN(eur) || eur < 0) {
      setError('Kostprijs moet 0 of meer zijn');
      return;
    }
    if ((isContract || eur === 0) && (!contractnummer.trim() || !contractant.trim())) {
      setError('Bij contractrit (of kostprijs €0) zijn contractnummer en contractant verplicht (CH1110)');
      return;
    }

    setError(null);
    onConfirm({
      afstandKm: km,
      kostprijsEur: eur,
      contractnummer: isContract || eur === 0 ? contractnummer.trim() : undefined,
      contractant: isContract || eur === 0 ? contractant.trim() : undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Rit afronden</DialogTitle>
          <DialogDescription>
            Vul afstand en kostprijs in. Deze gegevens zijn verplicht voor Chiron.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="afstand" className="flex items-center gap-2">
              <MapPin className="h-4 w-4" /> Afstand (km)
            </Label>
            <Input
              id="afstand"
              type="number"
              step="0.001"
              min="0"
              inputMode="decimal"
              required
              placeholder="Verplicht"
              value={afstand}
              onChange={(e) => setAfstand(e.target.value)}
              className="text-lg h-12"
            />
            {estimatedDistanceKm > 0 && (
              <p className="text-xs text-muted-foreground">
                Automatisch berekend via GPS-tracking ({estimatedDistanceKm.toFixed(3)} km). Pas aan indien nodig.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="kostprijs" className="flex items-center gap-2">
              <Euro className="h-4 w-4" /> Kostprijs (€)
            </Label>
            <Input
              id="kostprijs"
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              required
              placeholder="Verplicht (0 = contractrit)"
              value={kostprijs}
              onChange={(e) => setKostprijs(e.target.value)}
              className="text-lg h-12"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              <Label htmlFor="contract">Contractrit (factuur)</Label>
            </div>
            <Switch id="contract" checked={isContract} onCheckedChange={setIsContract} />
          </div>

          {(isContract || parseFloat(kostprijs.replace(',', '.')) === 0) && (
            <div className="space-y-3 rounded-lg bg-muted/40 p-3">
              <div className="space-y-2">
                <Label htmlFor="contractnummer">Contractnummer</Label>
                <Input
                  id="contractnummer"
                  value={contractnummer}
                  onChange={(e) => setContractnummer(e.target.value)}
                  placeholder="bv. 123ABC"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="contractant">Contractant</Label>
                <Input
                  id="contractant"
                  value={contractant}
                  onChange={(e) => setContractant(e.target.value)}
                  placeholder="bv. Ziekenhuis ABC"
                />
              </div>
            </div>
          )}

          {error && (
            <p className="text-sm text-destructive bg-destructive/10 rounded p-2">{error}</p>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>
            Annuleren
          </Button>
          <Button onClick={handleConfirm} className="flex-1" disabled={!canSubmit}>
            Bevestigen & versturen
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
