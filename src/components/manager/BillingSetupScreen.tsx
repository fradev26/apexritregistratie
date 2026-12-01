import { WhatsAppLink } from "@/components/WhatsAppLink";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { CreditCard, LogOut } from 'lucide-react';
import { PricingPlanSelector } from './PricingPlanSelector';
import { BillingAddressTab } from './tabs/BillingAddressTab';
import type { BillingGate } from '@/hooks/useBillingGate';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

export function BillingSetupScreen({ companyId, gate, onLater, onLogout }: { companyId: string; gate: BillingGate; onLater?: () => void; onLogout: () => void }) {
  const { t, i18n } = useTranslation();
  const [addressOpen, setAddressOpen] = useState(false);
  const deadline = gate.deadline ? new Date(gate.deadline).toLocaleString(i18n.language, { timeZone: 'Europe/Brussels', dateStyle: 'long', timeStyle: 'short' }) : null;
  return <div className="min-h-screen bg-background">
    <header className="border-b flex justify-between items-center p-4"><span className="font-semibold">APEX Tracker</span><div className="flex items-center gap-2"><LanguageSwitcher /><Button variant="ghost" onClick={onLogout}><LogOut className="h-4 w-4 mr-2" />{t('common.logout')}</Button></div></header>
    <main className="max-w-3xl mx-auto p-4 sm:p-8 space-y-5">
      <CreditCard className="h-8 w-8 text-primary" />
      <h1 className="text-2xl font-semibold">{t('billingGate.title')}</h1>
      <p className="text-muted-foreground">{t('billingGate.explanation')}</p>
      <p className={gate.state === 'blocked' ? 'text-destructive text-lg font-semibold' : 'text-lg font-semibold'}>{deadline ? t('billingGate.deadline', { deadline }) : t('billingGate.noDeadline')}</p>
      {gate.state === 'blocked' && <p role="alert">{t('billingGate.blocked')}</p>}
      <PricingPlanSelector companyId={companyId} onPlanSelected={() => {}} billingRemediation />
      <Button variant="outline" onClick={() => setAddressOpen(v => !v)}>{t('billingGate.billingDetails')}</Button>
      {addressOpen && <BillingAddressTab companyId={companyId} showOnboardingCard={false} onStepComplete={() => setAddressOpen(false)} />}
      <div className="flex flex-wrap gap-3 items-center">
        {gate.state === 'grace' && onLater && <Button variant="secondary" onClick={onLater}>{t('billingGate.later')}</Button>}
        <Button variant="ghost" asChild><WhatsAppLink topic="billing"><WhatsAppIcon className="h-4 w-4 mr-2" />{t('billingGate.contact')}</WhatsAppLink></Button>
      </div>
    </main>
  </div>;
}