import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { TIER_LIST, YEARLY_DISCOUNT, type TierKey } from '@/config/pricing';
import { formatPrice } from '@/lib/signupPlan';
import { cn } from '@/lib/utils';
import { CheckList } from './CheckList';
import { SectionHeading } from './SectionHeading';

interface PricingSectionProps {
  onSelectPlan: (plan?: TierKey, billing?: 'monthly' | 'yearly') => void;
  initialBilling?: 'monthly' | 'yearly';
}

const RECOMMENDED: TierKey = 'team';

const PricingSection = ({ onSelectPlan, initialBilling = 'monthly' }: PricingSectionProps) => {
  const { t, i18n } = useTranslation();
  const switchId = useId();
  const [isYearly, setIsYearly] = useState(initialBilling === 'yearly');

  return (
    <section id="pricing" className="scroll-mt-16 bg-muted px-5 py-16 sm:px-8 md:py-24">
      <div className="mx-auto max-w-7xl">
        <SectionHeading title={t('pricing.uspHighlight.title')} subtitle={t('pricing.uspHighlight.description')} />

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <label htmlFor={switchId} className={cn('text-sm', isYearly ? 'text-muted-foreground' : 'font-medium')}>
            {t('pricing.monthly')}
          </label>
          <Switch id={switchId} checked={isYearly} onCheckedChange={setIsYearly} aria-label={t('pricing.yearly')} />
          <span className={cn('text-sm', isYearly ? 'font-medium' : 'text-muted-foreground')}>{t('pricing.yearly')}</span>
          <Badge variant="outline" className="border-success/30 bg-success/10 text-success">{t('pricing.savePercent')}</Badge>
        </div>
        {isYearly && (
          <p className="mt-4 max-w-2xl text-sm text-muted-foreground" data-testid="yearly-cancellation-note">
            {t('pricing.yearlyCancellationNote')}
          </p>
        )}

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
          {TIER_LIST.map((tier) => {
            const vehicles = t(`pricing.plans.${tier.key}.vehicles`);
            const recommended = tier.key === RECOMMENDED;
            const price = isYearly ? tier.monthly * (1 - YEARLY_DISCOUNT) : tier.monthly;
            return (
              <Card key={tier.key} className={cn('flex flex-col p-6', recommended && 'border-primary ring-1 ring-primary')}>
                <div className="flex min-h-6 items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold">{t(`pricing.plans.${tier.key}.name`)}</h3>
                  {recommended && <Badge>{t('pricing.recommended')}</Badge>}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {vehicles} {vehicles === '1' ? t('pricing.vehicleSingular') : t('pricing.vehicleCount')}
                </p>
                <p className="mt-5 text-4xl font-bold tabular-nums tracking-tight">€{formatPrice(price, i18n.language)}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t('pricing.perVehicle')}, {t('manager.pricing.exclVat')}
                </p>
                {isYearly && (
                  <p className="mt-1 text-sm font-medium text-success">
                    {t('pricing.savePerYear', { amount: formatPrice(tier.monthly * 12 * YEARLY_DISCOUNT, i18n.language) })}
                  </p>
                )}
                <CheckList
                  items={t(`pricing.plans.${tier.key}.features`, { returnObjects: true }) as string[]}
                  className="mt-6 hidden space-y-2 text-sm sm:block"
                />
                <div className="mt-6 flex flex-1 items-end">
                  <Button
                    size="lg"
                    variant={recommended ? 'default' : 'outline'}
                    className="w-full"
                    onClick={() => onSelectPlan(tier.key, isYearly ? 'yearly' : 'monthly')}
                  >
                    {t('pricing.startNow')}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
        {/* Op gsm staan de prijzen compact onder elkaar en volgt één gedeelde lijst. */}
        <CheckList
          items={t('pricing.plans.starter.features', { returnObjects: true }) as string[]}
          className="mt-8 sm:hidden"
        />
      </div>
    </section>
  );
};

export default PricingSection;
