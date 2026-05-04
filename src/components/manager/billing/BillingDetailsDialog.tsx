import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Info } from 'lucide-react';
import { toast } from 'sonner';

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';

import { billingDetailsSchema, type BillingDetailsInput, type StoredBillingDetails } from '@/lib/billingDetails';
import { useBillingDetails } from '@/hooks/useBillingDetails';

interface BillingDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  fallback?: {
    company_name?: string;
    vat_number?: string | null;
    billing_email?: string;
    contact_name?: string;
  };
  onSaved?: (details: StoredBillingDetails) => void | Promise<void>;
}

const EU = ['BE','NL','FR','DE','LU','IT','ES','PT','AT','IE','FI','SE','DK','PL','CZ','SK','HU','RO','BG','GR','HR','SI','EE','LV','LT','MT','CY'];

export function BillingDetailsDialog({ open, onOpenChange, companyId, fallback, onSaved }: BillingDetailsDialogProps) {
  const { t } = useTranslation();
  const { data, isLoading, upsert } = useBillingDetails(companyId);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<BillingDetailsInput>({
    resolver: zodResolver(billingDetailsSchema),
    defaultValues: {
      company_name: '',
      vat_number: '',
      address_line1: '',
      address_line2: '',
      postal_code: '',
      city: '',
      country: 'BE',
      billing_email: '',
      contact_name: '',
      peppol_id: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    reset({
      company_name: data?.company_name ?? fallback?.company_name ?? '',
      vat_number: data?.vat_number ?? fallback?.vat_number ?? '',
      address_line1: data?.address_line1 ?? '',
      address_line2: data?.address_line2 ?? '',
      postal_code: data?.postal_code ?? '',
      city: data?.city ?? '',
      country: data?.country ?? 'BE',
      billing_email: data?.billing_email ?? fallback?.billing_email ?? '',
      contact_name: data?.contact_name ?? fallback?.contact_name ?? '',
      peppol_id: data?.peppol_id ?? '',
    });
  }, [open, data, fallback, reset]);

  const onSubmit = async (values: BillingDetailsInput) => {
    const parsed = billingDetailsSchema.parse(values);
    const result = await upsert(parsed);
    if (!result.ok) {
      toast.error(t('manager.billingDetails.saveError', { defaultValue: 'Kon facturatiegegevens niet opslaan' }));
      return;
    }
    toast.success(t('manager.billingDetails.saved', { defaultValue: 'Facturatiegegevens opgeslagen' }));
    if (onSaved) {
      // refetch already happened inside upsert
      const { data: refreshed } = await import('@/integrations/supabase/client').then(({ supabase }) =>
        supabase.from('company_billing_details').select('*').eq('company_id', companyId).maybeSingle()
      );
      if (refreshed) await onSaved(refreshed as StoredBillingDetails);
    }
    onOpenChange(false);
  };

  const errLabel = (key?: string) => key ? t(`manager.billingDetails.errors.${key}`, { defaultValue: key }) : '';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('manager.billingDetails.title', { defaultValue: 'Facturatiegegevens' })}</DialogTitle>
          <DialogDescription>
            {t('manager.billingDetails.description', { defaultValue: 'Vereist voor automatische facturatie en Peppol.' })}
          </DialogDescription>
        </DialogHeader>

        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            {t('manager.billingDetails.requiredBanner', {
              defaultValue: 'Facturatiegegevens zijn vereist voor automatische facturatie, ook tijdens uw gratis proefperiode.',
            })}
          </AlertDescription>
        </Alert>

        {isLoading ? (
          <div className="py-8 flex items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <Label htmlFor="company_name">{t('manager.billingDetails.companyName', { defaultValue: 'Bedrijfsnaam' })} *</Label>
                <Input id="company_name" {...register('company_name')} />
                {errors.company_name && <p className="text-xs text-destructive mt-1">{errLabel(errors.company_name.message)}</p>}
              </div>

              <div>
                <Label htmlFor="vat_number">{t('manager.billingDetails.vatNumber', { defaultValue: 'BTW-nummer' })}</Label>
                <Input id="vat_number" placeholder="BE0123456789" {...register('vat_number')} />
                {errors.vat_number && <p className="text-xs text-destructive mt-1">{errLabel(errors.vat_number.message)}</p>}
              </div>

              <div>
                <Label htmlFor="contact_name">{t('manager.billingDetails.contactName', { defaultValue: 'Contactpersoon' })} *</Label>
                <Input id="contact_name" {...register('contact_name')} />
                {errors.contact_name && <p className="text-xs text-destructive mt-1">{errLabel(errors.contact_name.message)}</p>}
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="billing_email">{t('manager.billingDetails.billingEmail', { defaultValue: 'Facturatie e-mail' })} *</Label>
                <Input id="billing_email" type="email" {...register('billing_email')} />
                {errors.billing_email && <p className="text-xs text-destructive mt-1">{errLabel(errors.billing_email.message)}</p>}
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="address_line1">{t('manager.billingDetails.addressLine1', { defaultValue: 'Straat en nummer' })} *</Label>
                <Input id="address_line1" {...register('address_line1')} />
                {errors.address_line1 && <p className="text-xs text-destructive mt-1">{errLabel(errors.address_line1.message)}</p>}
              </div>

              <div className="md:col-span-2">
                <Label htmlFor="address_line2">{t('manager.billingDetails.addressLine2', { defaultValue: 'Adres regel 2 (optioneel)' })}</Label>
                <Input id="address_line2" {...register('address_line2')} />
              </div>

              <div>
                <Label htmlFor="postal_code">{t('manager.billingDetails.postalCode', { defaultValue: 'Postcode' })} *</Label>
                <Input id="postal_code" {...register('postal_code')} />
                {errors.postal_code && <p className="text-xs text-destructive mt-1">{errLabel(errors.postal_code.message)}</p>}
              </div>

              <div>
                <Label htmlFor="city">{t('manager.billingDetails.city', { defaultValue: 'Stad' })} *</Label>
                <Input id="city" {...register('city')} />
                {errors.city && <p className="text-xs text-destructive mt-1">{errLabel(errors.city.message)}</p>}
              </div>

              <div>
                <Label htmlFor="country">{t('manager.billingDetails.country', { defaultValue: 'Land' })} *</Label>
                <select
                  id="country"
                  {...register('country')}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {EU.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                {errors.country && <p className="text-xs text-destructive mt-1">{errLabel(errors.country.message)}</p>}
              </div>

              <div>
                <Label htmlFor="peppol_id">
                  {t('manager.billingDetails.peppolId', { defaultValue: 'Peppol ID (optioneel)' })}
                </Label>
                <Input id="peppol_id" placeholder="0208:0123456789" {...register('peppol_id')} />
                {errors.peppol_id && <p className="text-xs text-destructive mt-1">{errLabel(errors.peppol_id.message)}</p>}
                <p className="text-xs text-muted-foreground mt-1">
                  {t('manager.billingDetails.peppolHelp', { defaultValue: 'Bijv. 0208:KBO-nummer voor Belgische e-invoicing.' })}
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
                {t('common.cancel', { defaultValue: 'Annuleren' })}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />{t('common.saving', { defaultValue: 'Opslaan...' })}</>
                ) : (
                  t('manager.billingDetails.submit', { defaultValue: 'Opslaan en doorgaan' })
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
