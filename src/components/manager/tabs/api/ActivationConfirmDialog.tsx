import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, Receipt, CalendarClock, AlertTriangle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { supabase } from '@/integrations/supabase/client';

interface Props {
  open: boolean;
  companyId: string;
  /** Wordt aangeroepen wanneer de gebruiker bevestigt — pas dan slaan we de credentials op. */
  onConfirm: () => void;
  onCancel: () => void;
}

interface BillingPreview {
  planName: string | null;
  vehicleCount: number;
  billingCycle: 'monthly' | 'yearly';
  pricePerVehicle: number;
  amountExcl: number;
  vatAmount: number;
  amountIncl: number;
  nextInvoiceDate: Date;
}

const VAT_RATE = 0.21;
const YEARLY_DISCOUNT = 0.10;

/**
 * Sprint 3.6 — verplichte bevestigingsstap vóór het opslaan van productie-credentials.
 * Maakt het billing-moment expliciet: gebruiker ziet plan, prijs, BTW en eerste factuurdatum,
 * en moet bewust akkoord gaan voordat het abonnement automatisch geactiveerd wordt.
 */
export function ActivationConfirmDialog({ open, companyId, onConfirm, onCancel }: Props) {
  const { t, i18n } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<BillingPreview | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setAgreed(false);
      setPreview(null);
      setError(null);
      setLoading(true);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const { data, error: subErr } = await supabase
          .from('subscriptions')
          .select(
            'vehicle_count, billing_cycle, pricing_plans:plan_id(name, price_per_vehicle)'
          )
          .eq('company_id', companyId)
          .eq('status', 'active')
          .order('started_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (cancelled) return;

        if (subErr || !data) {
          setError(t(
            'manager.activationConfirm.noSubscription',
            'Geen actief abonnement gevonden. Kies eerst een plan onder Instellingen vooraleer u uw productie-credentials opslaat.'
          ));
          setLoading(false);
          return;
        }

        const plan = (data as { pricing_plans?: { name?: string; price_per_vehicle?: number | string } | null }).pricing_plans ?? null;
        const pricePerVehicle = Number(plan?.price_per_vehicle ?? 0);
        const cycle = (data.billing_cycle ?? 'monthly') as 'monthly' | 'yearly';
        const vehicles = Number(data.vehicle_count ?? 1);

        // Maandbedrag → bij yearly toepassen 10% korting × 12
        const monthly = pricePerVehicle * vehicles;
        const amountExcl = cycle === 'yearly'
          ? +(monthly * 12 * (1 - YEARLY_DISCOUNT)).toFixed(2)
          : +monthly.toFixed(2);
        const vatAmount = +(amountExcl * VAT_RATE).toFixed(2);
        const amountIncl = +(amountExcl + vatAmount).toFixed(2);

        setPreview({
          planName: plan?.name ?? 'APEX Plan',
          vehicleCount: vehicles,
          billingCycle: cycle,
          pricePerVehicle,
          amountExcl,
          vatAmount,
          amountIncl,
          nextInvoiceDate: new Date(),
        });
        setLoading(false);
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : 'Onbekende fout');
        setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [open, companyId, t]);

  const locale = i18n.language === 'nl' ? 'nl-BE' : i18n.language === 'fr' ? 'fr-BE' : 'en-GB';
  const fmtEur = (n: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(n);
  const fmtDate = (d: Date) => d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl">
            {t('manager.activationConfirm.title', 'Abonnement starten en factureren?')}
          </DialogTitle>
          <DialogDescription>
            {t(
              'manager.activationConfirm.description',
              'Bij het opslaan van uw productie-credentials wordt uw abonnement onmiddellijk geactiveerd en wordt de eerste factuur aangemaakt. Lees onderstaande gegevens zorgvuldig na.',
            )}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : error ? (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : preview ? (
          <>
            <div className="rounded-lg border bg-muted/30 p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('manager.activationConfirm.plan', 'Plan')}</span>
                <span className="font-medium">{preview.planName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('manager.activationConfirm.vehicles', 'Voertuigen')}</span>
                <span>{preview.vehicleCount} × {fmtEur(preview.pricePerVehicle)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('manager.activationConfirm.cycle', 'Facturatiecyclus')}</span>
                <span className="capitalize">
                  {preview.billingCycle === 'yearly'
                    ? t('manager.activationConfirm.yearly', 'Jaarlijks (−10%)')
                    : t('manager.activationConfirm.monthly', 'Maandelijks')}
                </span>
              </div>
              <Separator className="my-2" />
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('manager.activationConfirm.amountExcl', 'Bedrag excl. BTW')}</span>
                <span>{fmtEur(preview.amountExcl)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('manager.activationConfirm.vat', 'BTW (21%)')}</span>
                <span>{fmtEur(preview.vatAmount)}</span>
              </div>
              <div className="flex justify-between font-semibold text-base pt-1">
                <span>{t('manager.activationConfirm.amountIncl', 'Totaal incl. BTW')}</span>
                <span>{fmtEur(preview.amountIncl)}</span>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
              <Receipt className="h-4 w-4 text-primary mt-0.5 shrink-0" />
              <div>
                <p className="font-medium">{t('manager.activationConfirm.firstInvoiceTitle', 'Eerste factuur')}</p>
                <p className="text-muted-foreground">
                  {t('manager.activationConfirm.firstInvoiceDate', 'Wordt vandaag aangemaakt: {{date}}', { date: fmtDate(preview.nextInvoiceDate) })}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-lg border bg-muted/20 p-3 text-sm">
              <CalendarClock className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <p className="text-muted-foreground">
                {t(
                  'manager.activationConfirm.cancelInfo',
                  'U kunt uw abonnement op elk moment opzeggen of pauzeren via Instellingen. Reeds aangemaakte facturen worden niet terugbetaald.',
                )}
              </p>
            </div>

            <div className="flex items-start gap-2 pt-1">
              <Checkbox id="activation-agree" checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} />
              <Label htmlFor="activation-agree" className="text-sm leading-snug cursor-pointer">
                {t(
                  'manager.activationConfirm.agreement',
                  'Ik begrijp dat mijn abonnement nu start en dat de bovenstaande factuur vandaag wordt aangemaakt.',
                )}
              </Label>
            </div>
          </>
        ) : null}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={onCancel}>
            {t('common.cancel', 'Annuleren')}
          </Button>
          <Button
            onClick={onConfirm}
            disabled={!agreed || loading || !!error || !preview}
          >
            {t('manager.activationConfirm.confirm', 'Activeer abonnement en start facturatie')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
