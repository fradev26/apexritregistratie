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

/**
 * Sanitizes raw price input: keeps only digits + one separator, max 2 decimals.
 * Never auto-fills — empty stays empty.
 */
function sanitizePriceInput(raw: string): string {
  if (!raw) return '';
  // Strip everything except digits, comma, dot
  let v = raw.replace(/[^\d.,]/g, '');
  if (v === '') return '';

  // Find first separator, strip all subsequent separators
  const firstSepMatch = v.match(/[.,]/);
  if (firstSepMatch) {
    const sep = firstSepMatch[0];
    const idx = firstSepMatch.index!;
    const intPart = v.slice(0, idx).replace(/[.,]/g, '');
    const decPart = v.slice(idx + 1).replace(/[.,]/g, '');
    v = intPart + sep + decPart.slice(0, 2); // max 2 decimals
  }

  return v;
}

/**
 * Parses sanitized price string to number. Empty/invalid → null.
 */
function parsePrice(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  const normalized = trimmed.replace(',', '.');
  // A trailing separator (e.g. "10,") should not be considered fully valid yet
  if (normalized.endsWith('.')) {
    const n = parseFloat(normalized);
    return isNaN(n) ? null : n;
  }
  const n = parseFloat(normalized);
  return isNaN(n) ? null : n;
}

/**
 * Formats a sanitized price string to display form with comma + 2 decimals.
 * Empty stays empty.
 */
function formatPriceOnBlur(value: string): string {
  if (value.trim() === '') return '';
  const n = parsePrice(value);
  if (n === null) return value; // leave invalid as-is so error shows
  return n.toFixed(2).replace('.', ',');
}

function formatDistanceDisplay(km: number): string {
  if (!km || km <= 0) return '';
  return km.toFixed(3).replace('.', ',');
}

export function TripCompletionModal({
  open,
  onClose,
  onConfirm,
  estimatedDistanceKm,
}: TripCompletionModalProps) {
  const { t } = useTranslation();
  const [kostprijs, setKostprijs] = useState('');
  const [isContract, setIsContract] = useState(false);
  const [contractnummer, setContractnummer] = useState('');
  const [contractant, setContractant] = useState('');
  const [error, setError] = useState<string | null>(null);

  const distanceAvailable = estimatedDistanceKm > 0;
  const distanceDisplay = formatDistanceDisplay(estimatedDistanceKm);

  const trimmedKostprijs = kostprijs.trim();
  const parsedPrice = parsePrice(trimmedKostprijs);
  const priceValid = parsedPrice !== null && parsedPrice >= 0;
  const canSubmit = distanceAvailable && trimmedKostprijs !== '' && priceValid;

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setKostprijs(sanitizePriceInput(e.target.value));
    if (error) setError(null);
  };

  const handlePriceBlur = () => {
    setKostprijs((prev) => formatPriceOnBlur(prev));
  };

  const handleConfirm = () => {
    if (!distanceAvailable) {
      setError('GPS-tracking niet beschikbaar — neem contact op met uw manager');
      return;
    }
    if (trimmedKostprijs === '') {
      setError('Kostprijs is verplicht voor Chiron (CH1109)');
      return;
    }
    if (parsedPrice === null) {
      setError('Voer een geldig bedrag in');
      return;
    }
    if (parsedPrice < 0) {
      setError('Bedrag moet 0 of meer zijn');
      return;
    }
    if ((isContract || parsedPrice === 0) && (!contractnummer.trim() || !contractant.trim())) {
      setError('Bij contractrit (of kostprijs €0) zijn contractnummer en contractant verplicht (CH1110)');
      return;
    }

    setError(null);
    onConfirm({
      afstandKm: estimatedDistanceKm,
      kostprijsEur: parsedPrice,
      contractnummer: isContract || parsedPrice === 0 ? contractnummer.trim() : undefined,
      contractant: isContract || parsedPrice === 0 ? contractant.trim() : undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md max-h-safe-dialog overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Rit afronden</DialogTitle>
          <DialogDescription>
            Vul de kostprijs in. De afstand is automatisch via GPS berekend.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="afstand" className="flex items-center gap-2">
              <MapPin className="h-4 w-4" /> Afstand (km)
            </Label>
            <Input
              id="afstand"
              type="text"
              inputMode="none"
              readOnly
              tabIndex={-1}
              value={distanceAvailable ? distanceDisplay : ''}
              placeholder={distanceAvailable ? '' : 'Niet beschikbaar'}
              className="text-lg h-12 bg-muted cursor-not-allowed"
            />
            <p className="text-xs text-muted-foreground">
              {distanceAvailable
                ? 'Automatisch berekend via GPS — niet aanpasbaar.'
                : 'GPS-tracking niet beschikbaar. Neem contact op met uw manager.'}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="kostprijs" className="flex items-center gap-2">
              <Euro className="h-4 w-4" /> Kostprijs (€)
            </Label>
            <Input
              id="kostprijs"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              required
              placeholder="Verplicht (0 = contractrit)"
              value={kostprijs}
              onChange={handlePriceChange}
              onBlur={handlePriceBlur}
              className="text-lg h-12"
            />
            <p className="text-xs text-muted-foreground">
              Komma of punt toegestaan, max 2 decimalen (bv. 10,50 of 10.50).
            </p>
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              <Label htmlFor="contract">Contractrit (factuur)</Label>
            </div>
            <Switch id="contract" checked={isContract} onCheckedChange={setIsContract} />
          </div>

          {(isContract || parsedPrice === 0) && (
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
