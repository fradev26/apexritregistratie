import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Sparkles, Rocket, Receipt } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useLifecycleState } from '@/hooks/useLifecycleState';
import { supabase } from '@/integrations/supabase/client';

interface ActivationSuccessModalProps {
  companyId: string;
  onGoToInvoices?: () => void;
  onGoToRides?: () => void;
}

const STORAGE_PREFIX = 'apex:activation_seen:';

/**
 * Sprint 3.5 — success-modal die verschijnt op het exacte moment dat
 * lifecycle_state transitionneert naar active_paid_subscription.
 * Triggert één keer per activatie (gekoppeld aan billingActivatedAt).
 */
export function ActivationSuccessModal({ companyId, onGoToInvoices, onGoToRides }: ActivationSuccessModalProps) {
  const { t } = useTranslation();
  const { lifecycleState, billingActivatedAt, activationSource, isLoading } = useLifecycleState(companyId);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isLoading) return;
    if (lifecycleState !== 'active_paid_subscription') return;
    if (!billingActivatedAt) return;
    // Sprint 4 (C4) — modal alléén tonen na een echte API-completion activatie.
    // Admin-grants of internal-flips mogen géén "Je bent live!" pop-up triggeren.
    if (activationSource && activationSource !== 'api_completion') return;

    const key = `${STORAGE_PREFIX}${companyId}`;
    const seenAt = localStorage.getItem(key);
    if (seenAt === billingActivatedAt) return;

    setOpen(true);
    // log UX event (fire-and-forget)
    void supabase.from('ux_events').insert({
      company_id: companyId,
      event_name: 'activation_success_modal_shown',
      payload: { billing_activated_at: billingActivatedAt },
    });

    // Sprint 3.6 fase 4 (D6) — verstuur activation-receipt e-mail. Idempotent
    // op (company_id, billing_activated_at) zodat retries/refresh geen dupes triggeren.
    void (async () => {
      const { data: company } = await supabase
        .from('companies')
        .select('name, contact_email, billing_cycle, selected_plan_id')
        .eq('id', companyId)
        .maybeSingle();
      if (!company?.contact_email) return;

      const { count: vehicleCount } = await supabase
        .from('vehicles')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', companyId);

      await supabase.functions.invoke('send-transactional-email', {
        body: {
          templateName: 'activation-receipt',
          recipientEmail: company.contact_email,
          idempotencyKey: `activation-${companyId}-${billingActivatedAt}`,
          templateData: {
            companyName: company.name ?? 'Uw bedrijf',
            planName: company.selected_plan_id ?? 'Plan',
            vehicleCount: vehicleCount ?? 0,
            billingCycle: company.billing_cycle ?? 'monthly',
            activatedAt: new Date(billingActivatedAt).toLocaleDateString('nl-BE'),
          },
        },
      });
    })();
  }, [lifecycleState, billingActivatedAt, isLoading, companyId]);

  const handleClose = () => {
    if (billingActivatedAt) {
      localStorage.setItem(`${STORAGE_PREFIX}${companyId}`, billingActivatedAt);
    }
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) handleClose(); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <DialogTitle className="text-center text-2xl">
            {t('manager.activationSuccess.title', 'Je bent live! 🚀')}
          </DialogTitle>
          <DialogDescription className="text-center">
            {t(
              'manager.activationSuccess.description',
              'Je Chiron API-integratie is volledig actief en je abonnement loopt vanaf nu. Welkom als betalende klant!',
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="my-4 space-y-3 rounded-lg border bg-muted/30 p-4 text-sm">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>{t('manager.activationSuccess.bullet1', 'Alle ritten worden vanaf nu live naar Chiron verstuurd.')}</span>
          </div>
          <div className="flex items-start gap-3">
            <Receipt className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>{t('manager.activationSuccess.bullet2', 'Je eerste factuur is aangemaakt en zichtbaar onder Abonnement.')}</span>
          </div>
          <div className="flex items-start gap-3">
            <Rocket className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>{t('manager.activationSuccess.bullet3', 'Nodig je chauffeurs uit en start meteen met dispatch.')}</span>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={handleClose}>
            {t('common.close', 'Sluiten')}
          </Button>
          {onGoToInvoices && (
            <Button variant="secondary" onClick={() => { handleClose(); onGoToInvoices(); }}>
              {t('manager.activationSuccess.viewInvoice', 'Bekijk factuur')}
            </Button>
          )}
          <Button onClick={() => { handleClose(); onGoToRides?.(); }}>
            {t('manager.activationSuccess.startRides', 'Naar dispatch')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
