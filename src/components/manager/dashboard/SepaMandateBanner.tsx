import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CreditCard, ArrowRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useBillingProvider } from '@/hooks/useBillingProvider';

interface Props {
  companyId?: string | null;
  onNavigate?: (view: string) => void;
}

/**
 * Toont een waarschuwing zolang de company nog geen actief SEPA-mandaat heeft.
 * Volledig verborgen in Stripe-modus — SEPA is dan niet van toepassing.
 */
export function SepaMandateBanner({ companyId, onNavigate }: Props) {
  const { t } = useTranslation();
  const { provider } = useBillingProvider();
  const [show, setShow] = useState(false);

  useEffect(() => {
    let active = true;
    if (!companyId || companyId === 'DEV_MODE' || provider !== 'billit') { setShow(false); return; }
    (async () => {
      const [{ data: company }, { data: mandate }] = await Promise.all([
        supabase.from('companies').select('is_internal, default_payment_method').eq('id', companyId).maybeSingle(),
        supabase.from('sepa_mandates').select('id').eq('company_id', companyId).eq('status', 'active').maybeSingle(),
      ]);
      if (!active) return;
      if (company?.is_internal) { setShow(false); return; }
      if (company?.default_payment_method !== 'sepa_direct_debit') { setShow(false); return; }
      setShow(!mandate);
    })();
    return () => { active = false; };
  }, [companyId, provider]);

  if (!show) return null;

  return (
    <Alert className="border-amber-500/50 bg-amber-500/5">
      <CreditCard className="h-4 w-4 text-amber-600" />
      <AlertTitle>{t('manager.healthBanners.mandateMissing.title')}</AlertTitle>
      <AlertDescription className="flex items-center justify-between gap-3 flex-wrap">
        <span>{t('manager.healthBanners.mandateMissing.description')}</span>
        <Button size="sm" onClick={() => onNavigate?.('billing')}>
          {t('manager.healthBanners.mandateMissing.cta')} <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
        </Button>
      </AlertDescription>
    </Alert>
  );
}
