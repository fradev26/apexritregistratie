import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Save, MapPin, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { OnboardingStepCard } from '../OnboardingStepCard';
import { OnboardingStep } from '@/hooks/useOnboardingProgress';
import { useBillingDetails } from '@/hooks/useBillingDetails';
import { SepaMandateCard } from '../SepaMandateCard';
import { supabase } from '@/integrations/supabase/client';
import { EU_COUNTRIES } from '@/lib/billingDetails';
import { useBillingProvider } from '@/hooks/useBillingProvider';

interface BillingAddressTabProps {
  companyId: string;
  onStepComplete?: () => void;
  onNextStep?: () => void;
  showOnboardingCard?: boolean;
  step?: OnboardingStep;
}

// MUST-HAVE only: 5 strict-mandatory fields for a valid B2B invoice
const minimalAddressSchema = z.object({
  address_line1: z.string().trim().min(1, 'address_required').max(200),
  postal_code: z.string().trim().min(1, 'postal_required').max(20),
  city: z.string().trim().min(1, 'city_required').max(100),
  country: z.string().trim().length(2).default('BE'),
  billing_email: z.string().trim().email('email_invalid').max(255),
});

type MinimalAddressInput = z.infer<typeof minimalAddressSchema>;

export function BillingAddressTab({
  companyId,
  onStepComplete,
  onNextStep,
  showOnboardingCard,
  step,
}: BillingAddressTabProps) {
  const { t } = useTranslation();
  const { provider: billingProvider } = useBillingProvider();
  const billitMode = billingProvider === 'billit';
  const isDevMode = companyId === 'DEV_MODE';
  const { data, isLoading, upsert, refetch } = useBillingDetails(isDevMode ? null : companyId);
  const [paymentMode, setPaymentMode] = useState<'manual' | 'sepa_direct_debit'>('manual');

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<MinimalAddressInput>({
    resolver: zodResolver(minimalAddressSchema),
    defaultValues: {
      address_line1: '',
      postal_code: '',
      city: '',
      country: 'BE',
      billing_email: '',
    },
  });

  useEffect(() => {
    if (isDevMode || !companyId) return;
    void supabase
      .from('companies')
      .select('default_payment_method')
      .eq('id', companyId)
      .maybeSingle()
      .then(({ data: c }) => {
        const v = (c as { default_payment_method?: 'manual' | 'sepa_direct_debit' } | null)?.default_payment_method;
        if (v) setPaymentMode(v);
      });
  }, [companyId, isDevMode]);

  useEffect(() => {
    if (data) {
      reset({
        address_line1: data.address_line1 ?? '',
        postal_code: data.postal_code ?? '',
        city: data.city ?? '',
        country: data.country ?? 'BE',
        billing_email: data.billing_email ?? '',
      });
    }
  }, [data, reset]);

  const onSubmit = async (input: MinimalAddressInput) => {
    if (isDevMode) {
      toast.success(t('manager.billingAddress.saved'));
      onStepComplete?.();
      return;
    }
    const result = await upsert({
      ...input,
      // identity overrides intentionally left empty — falls back to companies row
      company_name: '',
      vat_number: '',
      contact_name: '',
      address_line2: '',
      peppol_id: '',
      peppol_scheme_id: '',
      peppol_endpoint_id: '',
    });
    if (!result.ok) {
      toast.error(t('manager.billingAddress.saveError'));
      return;
    }
    toast.success(t('manager.billingAddress.saved'));
    onStepComplete?.();
  };

  const handlePaymentModeChange = async (val: 'manual' | 'sepa_direct_debit') => {
    setPaymentMode(val);
    if (isDevMode) return;
    const { error } = await supabase
      .from('companies')
      .update({ default_payment_method: val })
      .eq('id', companyId);
    if (error) {
      toast.error(t('manager.billingAddress.paymentModeSaveError'));
    } else {
      toast.success(t('manager.billingAddress.paymentModeSaved'));
    }
  };

  const hasAddress = !!(data?.address_line1 && data?.postal_code && data?.city && (data?.billing_email || data?.country));
  const isStepComplete = hasAddress;

  if (isLoading && !isDevMode) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <Loader2 className="h-6 w-6 animate-spin mx-auto" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      {showOnboardingCard && step && (
        <OnboardingStepCard
          stepNumber={step.id}
          totalSteps={4}
          title={step.title}
          description={step.description}
          checklist={[
            { label: t('manager.billingAddress.checklistAddress'), isComplete: !!data?.address_line1 && !!data?.postal_code && !!data?.city },
            { label: t('manager.billingAddress.checklistEmail'), isComplete: !!data?.billing_email },
          ]}
          isComplete={isStepComplete}
          onNextStep={onNextStep}
          nextStepLabel={t('manager.billingAddress.goToSubscription')}
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            {t('manager.billingAddress.title')}
          </CardTitle>
          <CardDescription>{t('manager.billingAddress.intro')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="address_line1">{t('manager.billingAddress.streetLabel')} *</Label>
              <Input id="address_line1" {...register('address_line1')} placeholder={t('manager.billingAddress.streetPlaceholder')} />
              <p className="text-xs text-muted-foreground">{t('manager.billingAddress.streetWhy')}</p>
              {errors.address_line1 && <p className="text-xs text-destructive">{t('manager.billingAddress.errors.addressRequired')}</p>}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="postal_code">{t('manager.billingAddress.postalLabel')} *</Label>
                <Input id="postal_code" {...register('postal_code')} placeholder="1000" />
                {errors.postal_code && <p className="text-xs text-destructive">{t('manager.billingAddress.errors.postalRequired')}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="city">{t('manager.billingAddress.cityLabel')} *</Label>
                <Input id="city" {...register('city')} placeholder={t('manager.billingAddress.cityPlaceholder')} />
                {errors.city && <p className="text-xs text-destructive">{t('manager.billingAddress.errors.cityRequired')}</p>}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="country">{t('manager.billingAddress.countryLabel')} *</Label>
              <Select value={watch('country') || 'BE'} onValueChange={(v) => setValue('country', v, { shouldDirty: true })}>
                <SelectTrigger id="country"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {EU_COUNTRIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{t('manager.billingAddress.countryWhy')}</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="billing_email">{t('manager.billingAddress.emailLabel')} *</Label>
              <Input id="billing_email" type="email" {...register('billing_email')} placeholder="facturen@bedrijf.be" />
              <p className="text-xs text-muted-foreground">{t('manager.billingAddress.emailWhy')}</p>
              {errors.billing_email && <p className="text-xs text-destructive">{t('manager.billingAddress.errors.emailInvalid')}</p>}
            </div>

            <Button type="submit" disabled={isSubmitting}>
              <Save className="h-4 w-4 mr-2" />
              {isSubmitting ? t('common.saving') : t('common.save')}
            </Button>
          </form>
        </CardContent>
      </Card>

      {billitMode && (
        <Card>
          <CardHeader>
            <CardTitle>{t('manager.billingAddress.paymentMethodTitle')}</CardTitle>
            <CardDescription>{t('manager.billingAddress.paymentMethodIntro')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="flex items-start gap-3 p-3 border rounded-lg cursor-pointer hover:bg-muted/50">
              <input
                type="radio"
                className="mt-1"
                checked={paymentMode === 'manual'}
                onChange={() => handlePaymentModeChange('manual')}
              />
              <div className="space-y-1">
                <p className="text-sm font-medium">{t('manager.billingAddress.paymentManualLabel')}</p>
                <p className="text-xs text-muted-foreground">{t('manager.billingAddress.paymentManualDesc')}</p>
              </div>
            </label>
            <label className="flex items-start gap-3 p-3 border rounded-lg cursor-pointer hover:bg-muted/50">
              <input
                type="radio"
                className="mt-1"
                checked={paymentMode === 'sepa_direct_debit'}
                onChange={() => handlePaymentModeChange('sepa_direct_debit')}
              />
              <div className="space-y-1">
                <p className="text-sm font-medium">{t('manager.billingAddress.paymentSepaLabel')}</p>
                <p className="text-xs text-muted-foreground">{t('manager.billingAddress.paymentSepaDesc')}</p>
              </div>
            </label>
          </CardContent>
        </Card>
      )}

      {billitMode && paymentMode === 'sepa_direct_debit' && (
        <SepaMandateCard
          companyId={companyId}
          source="apex_onboarding_ui"
          onActivated={async () => {
            await refetch();
          }}
        />
      )}
    </div>
  );
}
