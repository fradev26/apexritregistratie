import { Receipt, ShieldCheck, FileCheck, CreditCard } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useBillingProvider } from "@/hooks/useBillingProvider";

const featureIcons = [ShieldCheck, FileCheck, Receipt, CreditCard];

const BillingPeppolSection = () => {
  const { t } = useTranslation();
  const { provider } = useBillingProvider();
  const invoicesFeature =
    provider === 'billit'
      ? t('billingPeppol.features.billitInvoices', 'Facturen via Billit-Peppol — conform e-invoicing 2026')
      : t('billingPeppol.features.stripeInvoicesNeutral', 'Conforme e-facturatie — klaar voor e-invoicing 2026');
  const featureKeys = ['mandatory', 'vat', 'peppolId'] as const;

  return (
    <section className="px-4 sm:px-6 py-16 md:py-24">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-full text-sm font-medium mb-4">
            <Receipt className="w-4 h-4" />
            {t('billingPeppol.badge')}
          </span>
          <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold mb-4">
            {t('billingPeppol.title')}
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            {t('billingPeppol.subtitle')}
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {featureKeys.map((key, i) => {
            const Icon = featureIcons[i];
            return (
              <div
                key={key}
                className="flex items-start gap-3 p-5 rounded-xl bg-card border border-border/50"
              >
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-5 h-5 text-primary" />
                </div>
                <p className="text-sm md:text-base text-foreground">
                  {t(`billingPeppol.features.${key}`)}
                </p>
              </div>
            );
          })}
          <div className="flex items-start gap-3 p-5 rounded-xl bg-card border border-border/50">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
              <CreditCard className="w-5 h-5 text-primary" />
            </div>
            <p className="text-sm md:text-base text-foreground">{invoicesFeature}</p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default BillingPeppolSection;
