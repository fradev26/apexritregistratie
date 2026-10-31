import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/integrations/supabase/client';
import { onAppReturn } from '@/lib/native';
import { formatArrivalDeadline, validateArrival, type ArrivalResult } from '@/lib/driverArrival';
import type { Place } from '@/lib/mapsClient';
import { AddressAutocomplete } from '@/components/ui/address-autocomplete';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PriceInput } from '@/components/ui/price-input';
import { parsePriceInput } from '@/lib/priceInput';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { toast } from 'sonner';

interface MissingRide {
  id: string;
  start_time: string | null;
  pickup_address: string | null;
  price_eur: number | null;
  deadline: string;
}

function ArrivalForm({ ride, onSubmitted }: { ride: MissingRide; onSubmitted: () => void }) {
  const { t, i18n } = useTranslation();
  const [arrival, setArrival] = useState('');
  const [place, setPlace] = useState<Place | null>(null);
  const [km, setKm] = useState('');
  const [price, setPrice] = useState('');
  const [needsPrice, setNeedsPrice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const submit = async () => {
    const timestamp = new Date(arrival).getTime();
    const distance = km.trim() ? Number(km.replace(',', '.')) : NaN;
    const invalid = validateArrival(ride.start_time, timestamp, place?.lat ?? NaN, place?.lng ?? NaN, distance);
    if (invalid) { setErrorMessage(t(`driver.missingArrival.errors.${invalid}`)); return; }
    let suppliedPrice: number | undefined;
    if (needsPrice) {
      const parsed = parsePriceInput(price);
      if (!price.trim() || !parsed.ok) { setErrorMessage(t('driver.missingArrival.errors.PRICE_MISSING')); return; }
      suppliedPrice = parsed.value;
    }
    if (!place) return;
    setBusy(true);
    setErrorMessage('');
    try {
      const { data, error } = await supabase.rpc('driver_submit_arrival', {
        _ride_id: ride.id, _ts: new Date(timestamp).toISOString(), _lat: place.lat,
        _lng: place.lng, _afstand_km: distance,
        ...(suppliedPrice === undefined ? {} : { _prijs_eur: suppliedPrice }),
      });
      if (error) {
        if (error.message.includes('DEADLINE_PASSED')) {
          toast.error(t('driver.missingArrival.errors.DEADLINE_PASSED'));
          onSubmitted();
          return;
        }
        const code = ['INVALID_TIME', 'INVALID_DISTANCE', 'INVALID_LOCATION', 'FORBIDDEN', 'INVALID_STATE', 'MESSAGE_BUSY', 'ARRIVAL_MESSAGE_NOT_FOUND'].find(c => error.message.includes(c));
        setErrorMessage(t(`driver.missingArrival.errors.${code ?? 'GENERAL'}`));
        return;
      }
      const result = data as { result?: ArrivalResult; error?: string } | null;
      if (result?.error === 'PRICE_MISSING') {
        setNeedsPrice(true);
        setErrorMessage(t('driver.missingArrival.errors.PRICE_MISSING'));
        return;
      }
      if (!result?.result) { setErrorMessage(t('driver.missingArrival.errors.GENERAL')); return; }
      toast.success(t(`driver.missingArrival.results.${result.result}`));
      onSubmitted();
    } catch {
      setErrorMessage(t('driver.missingArrival.errors.GENERAL'));
    } finally { setBusy(false); }
  };
  return <section className="space-y-3 border-b border-border pb-6 last:border-b-0">
    <h3 className="font-semibold">{ride.start_time ? new Date(ride.start_time).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }) : '–'}</h3>
    <p className="text-sm text-muted-foreground break-words">{ride.pickup_address ?? '–'} · {ride.price_eur == null ? '–' : new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'EUR' }).format(ride.price_eur)}</p>
    <p className="text-sm font-medium">{t('driver.missingArrival.deadline', { deadline: formatArrivalDeadline(ride.deadline, i18n.language) })}</p>
    <div className="space-y-2">
      <Label htmlFor={`arrival-${ride.id}`}>{t('driver.missingArrival.time')}</Label>
      <Input id={`arrival-${ride.id}`} type="datetime-local" value={arrival} onChange={e => setArrival(e.target.value)} disabled={busy} />
    </div>
    <div className="space-y-2">
      <Label htmlFor={`place-${ride.id}`}>{t('driver.missingArrival.address')}</Label>
      <AddressAutocomplete id={`place-${ride.id}`} value={place} onChange={setPlace} showMyLocation={false} />
    </div>
    <div className="space-y-2">
      <Label htmlFor={`km-${ride.id}`}>{t('driver.missingArrival.km')}</Label>
      <Input id={`km-${ride.id}`} inputMode="decimal" value={km} onChange={e => setKm(e.target.value)} disabled={busy} />
    </div>
    {needsPrice && <div className="space-y-2">
      <Label htmlFor={`price-${ride.id}`}>{t('driver.newRide.ridePrice')}</Label>
      <PriceInput id={`price-${ride.id}`} value={price} onChange={setPrice} disabled={busy} />
    </div>}
    {errorMessage && <p role="alert" className="text-sm text-destructive">{errorMessage}</p>}
    <Button className="w-full" onClick={submit} disabled={busy}>{busy ? t('common.saving') : t('driver.missingArrival.submit')}</Button>
  </section>;
}

export function MissingArrivals({ driverId, companyId, onUpdated }: { driverId: string; companyId: string; onUpdated: () => void }) {
  const { t } = useTranslation();
  const [rides, setRides] = useState<MissingRide[]>([]);
  const [open, setOpen] = useState(false);
  const generation = useRef(0);
  const load = useCallback(async (show: boolean) => {
    const request = ++generation.current;
    const { data, error } = await supabase.rpc('get_my_pending_arrivals');
    if (request !== generation.current) return;
    if (error) { toast.error(t('driver.missingArrival.errors.LOAD')); return; }
    setRides(data ?? []);
    if (!data?.length) setOpen(false);
    else if (show) setOpen(true);
  }, [driverId, companyId, t]);
  useEffect(() => {
    void load(true);
    const remove = onAppReturn(() => { void load(true); });
    return () => { generation.current++; remove(); };
  }, [load]);
  useEffect(() => {
    if (!rides.length) return;
    const nearest = Math.min(...rides.map(ride => Date.parse(ride.deadline)));
    // Also update the banner after Later; expiry never clears stored request markers.
    const timer = window.setTimeout(() => { void load(false); }, Math.max(0, nearest - Date.now()) + 50);
    return () => window.clearTimeout(timer);
  }, [rides, load]);
  if (!rides.length) return null;
  return <>
    <div role="status" className="flex flex-wrap items-center justify-between gap-2 border border-border bg-muted p-3 text-sm">
      <span>{t('driver.missingArrival.pending', { count: rides.length })}</span>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>{t('driver.missingArrival.open')}</Button>
    </div>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-safe-dialog flex flex-col max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('driver.missingArrival.title')}</DialogTitle>
          <DialogDescription>{t('driver.missingArrival.explanation')}</DialogDescription>
        </DialogHeader>
        <div className="space-y-6 overflow-y-auto min-h-0 -mx-2 px-2">
          {rides.map(ride => <ArrivalForm key={ride.id} ride={ride} onSubmitted={() => { void load(false); onUpdated(); }} />)}
        </div>
        <DialogFooter><Button variant="secondary" onClick={() => setOpen(false)}>{t('driver.missingArrival.later')}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}