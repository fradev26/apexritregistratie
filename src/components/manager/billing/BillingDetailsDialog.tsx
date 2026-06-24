import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Info, Pencil, Lock } from 'lucide-react';
import { toast } from 'sonner';

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';

import { billingDetailsSchema, type BillingDetailsInput, type StoredBillingDetails } from '@/lib/billingDetails';
import { useBillingDetails } from '@/hooks/useBillingDetails';
import { supabase } from '@/integrations/supabase/client';

interface BillingDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  onSaved?: (details: StoredBillingDetails) => void | Promise<void>;
}

const EU = ['BE','NL','FR','DE','LU','IT','ES','PT','AT','IE','FI','SE','DK','PL','CZ','SK','HU','RO','BG','GR','HR','SI','EE','LV','LT','MT','CY'];

interface CompanySource {
  name: string;
  btw_number: string | null;
  contact_email: string;
  contact_name: string | null;
}

export function BillingDetailsDialog({ open, onOpenChange, companyId, onSaved }: BillingDetailsDialogProps) {
  const { t } = useTranslation();
  const { data, isLoading, upsert } = useBillingDetails(companyId);
  const [company, setCompany] = useState<CompanySource | null>(null);
  const [showOverrides, setShowOverrides] = useState(false);

  // Load companies row (source of truth)
  useEffect(() => {
    if (!open || !companyId) return;
    void supabase
      .from('companies')
      .select('name, btw_number, contact_email, contact_name')
      .eq('id', companyId)
      .maybeSingle()
      .then(({ data: c }) => setCompany((c as CompanySource | null) ?? null));
  }, [open, companyId]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<BillingDetailsInput>({
    resolver: zodResolver(billingDetailsSchema),
    defaultValues: {
      company_name: '',
      vat_number: '',
      billing_email: '',
      contact_name: '',
      address_line1: '',
      address_line2: '',
      postal_code: '',
      city: '',
      country: 'BE',
      peppol_id: '',
      peppol_scheme_id: '0208',
      peppol_endpoint_id: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    const hasAnyOverride =
      !!data?.has_company_override ||
      !!data?.has_vat_override ||
      !!data?.has_email_override ||
      !!data?.has_contact_override;
    setShowOverrides(hasAnyOverride);
    reset({
      // Empty by default → upsert clears overrides → view falls back to companies
      company_name: data?.has_company_override ? (data.company_name ?? '') : '',
      vat_number: data?.has_vat_override ? (data.vat_number ?? '') : '',
      billing_email: data?.has_email_override ? (data.billing_email ?? '') : '',
      contact_name: data?.has_contact_override ? (data.contact_name ?? '') : '',
      address_line1: data?.address_line1 ?? '',
      address_line2: data?.address_line2 ?? '',
      postal_code: data?.postal_code ?? '',
      city: data?.city ?? '',
      country: data?.country ?? 'BE',
      peppol_id: data?.peppol_id ?? '',
      peppol_scheme_id: ((data as { peppol_scheme_id?: string } | null)?.peppol_scheme_id as '0208' | '9925' | '0088' | '0192' | 'GLN' | 'VAT' | undefined) ?? '0208',
      peppol_endpoint_id: (data as { peppol_endpoint_id?: string } | null)?.peppol_endpoint_id ?? '',
    });
  }, [open, data, reset]);

  const onSubmit = async (values: BillingDetailsInput) => {
    const parsed = billingDetailsSchema.parse(values);
    const result = await upsert(parsed);
    if (!result.ok) {
      toast.error(t('manager.billingDetails.saveError', { defaultValue: 'Kon facturatiegegevens niet opslaan' }));
      return;
    }
    toast.success(t('manager.billingDetails.saved', { defaultValue: 'Facturatiegegevens opgeslagen' }));
    if (onSaved && data) {
      await onSaved(data);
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
            {t('manager.billingDetails.descriptionShort', {
              defaultValue: 'We hergebruiken uw accountgegevens. Vul enkel het facturatieadres aan.',
            })}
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

        {isLoading || !company ? (
          <div className="py-8 flex items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            {/* Read-only identity block from companies (source of truth) */}
            <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                  {t('manager.billingDetails.fromAccount', { defaultValue: 'Uit accountgegevens' })}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setShowOverrides((v) => !v)}
                >
                  <Pencil className="h-3 w-3 mr-1" />
                  {showOverrides
                    ? t('manager.billingDetails.hideOverrides', { defaultValue: 'Verbergen' })
                    : t('manager.billingDetails.useOverrides', { defaultValue: 'Andere facturatiegegevens' })}
                </Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <div>
                  <div className="text-xs text-muted-foreground">{t('manager.billingDetails.companyName', { defaultValue: 'Bedrijfsnaam' })}</div>
                  <div className="font-medium">{watch('company_name') || company.name}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">{t('manager.billingDetails.vatNumber', { defaultValue: 'BTW-nummer' })}</div>
                  <div className="font-medium">{watch('vat_number') || company.btw_number || '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">{t('manager.billingDetails.contactName', { defaultValue: 'Contactpersoon' })}</div>
                  <div className="font-medium">{watch('contact_name') || company.contact_name || '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">{t('manager.billingDetails.billingEmail', { defaultValue: 'Facturatie e-mail' })}</div>
                  <div className="font-medium truncate">{watch('billing_email') || company.contact_email}</div>
                </div>
              </div>

              {showOverrides && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-border/60">
                  <div>
                    <Label htmlFor="company_name" className="text-xs">{t('manager.billingDetails.companyName', { defaultValue: 'Bedrijfsnaam' })}</Label>
                    <Input id="company_name" placeholder={company.name} {...register('company_name')} />
                  </div>
                  <div>
                    <Label htmlFor="vat_number" className="text-xs">{t('manager.billingDetails.vatNumber', { defaultValue: 'BTW-nummer' })}</Label>
                    <Input id="vat_number" placeholder={company.btw_number ?? 'BE0123456789'} {...register('vat_number')} />
                    {errors.vat_number && <p className="text-xs text-destructive mt-1">{errLabel(errors.vat_number.message)}</p>}
                  </div>
                  <div>
                    <Label htmlFor="contact_name" className="text-xs">{t('manager.billingDetails.contactName', { defaultValue: 'Contactpersoon' })}</Label>
                    <Input id="contact_name" placeholder={company.contact_name ?? ''} {...register('contact_name')} />
                  </div>
                  <div>
                    <Label htmlFor="billing_email" className="text-xs">{t('manager.billingDetails.billingEmail', { defaultValue: 'Facturatie e-mail' })}</Label>
                    <Input id="billing_email" type="email" placeholder={company.contact_email} {...register('billing_email')} />
                    {errors.billing_email && <p className="text-xs text-destructive mt-1">{errLabel(errors.billing_email.message)}</p>}
                  </div>
                  <p className="md:col-span-2 text-xs text-muted-foreground">
                    {t('manager.billingDetails.overrideHint', { defaultValue: 'Laat leeg om accountgegevens te gebruiken.' })}
                  </p>
                </div>
              )}
            </div>

            {/* Address (required, unique to billing) */}
            <div className="space-y-3">
              <div className="text-sm font-medium">
                {t('manager.billingDetails.addressSection', { defaultValue: 'Facturatieadres' })}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                </div>

                <div>
                  <Label htmlFor="peppol_scheme_id">
                    {t('manager.billingDetails.peppolScheme', { defaultValue: 'Peppol scheme' })} *
                  </Label>
                  <select
                    id="peppol_scheme_id"
                    {...register('peppol_scheme_id')}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="0208">0208 — KBO (BE)</option>
                    <option value="9925">9925 — BE VAT</option>
                    <option value="0088">0088 — GLN</option>
                    <option value="0192">0192 — NO ORG</option>
                    <option value="GLN">GLN</option>
                    <option value="VAT">VAT (generic)</option>
                  </select>
                </div>

                <div>
                  <Label htmlFor="peppol_endpoint_id">
                    {t('manager.billingDetails.peppolEndpoint', { defaultValue: 'Peppol endpoint ID' })} *
                  </Label>
                  <Input
                    id="peppol_endpoint_id"
                    placeholder="0123456789"
                    {...register('peppol_endpoint_id')}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('manager.billingDetails.peppolHint', {
                      defaultValue: 'Wordt gebruikt om uw e-facturen via het Peppol-netwerk te routeren.',
                    })}
                  </p>
                </div>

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
