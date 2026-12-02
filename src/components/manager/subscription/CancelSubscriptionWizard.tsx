import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, AlertTriangle, ArrowLeft, ArrowRight } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { WhatsAppLink } from '@/components/WhatsAppLink';
import { WhatsAppIcon } from '@/components/WhatsAppIcon';
import { Card } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

type ReasonCode =
  | 'too_expensive'
  | 'too_few_rides'
  | 'technical_issues'
  | 'missing_feature'
  | 'switching_competitor'
  | 'business_closed'
  | 'other';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  /** Called after a confirmed cancellation with the end date (ISO) when known. */
  onCancelled: (endsAt?: string | null) => void;
  isDevMode?: boolean;
  /** 'trial' = stop the free trial before the first charge. */
  mode?: 'subscription' | 'trial';
}

type CancelResult = { ok?: boolean; ends_at?: string | null; reason?: string };

const BTN = 'w-full sm:w-auto whitespace-normal h-auto min-h-10 text-center';

export function CancelSubscriptionWizard({ open, onOpenChange, companyId, onCancelled, isDevMode, mode = 'subscription' }: Props) {
  const { t, i18n } = useTranslation();
  const isTrial = mode === 'trial';
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [reason, setReason] = useState<ReasonCode | ''>('');
  const [comment, setComment] = useState('');
  const [contactConsent, setContactConsent] = useState(false);
  const [confirmCountdown, setConfirmCountdown] = useState(3);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setStep(1);
      setReason('');
      setComment('');
      setContactConsent(false);
      setConfirmCountdown(3);
    }
  }, [open]);

  useEffect(() => {
    if (step !== 4) return;
    setConfirmCountdown(3);
    const interval = setInterval(() => {
      setConfirmCountdown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [step]);

  const reasons: { code: ReasonCode; label: string }[] = [
    { code: 'too_expensive', label: t('manager.cancelWizard.reason.too_expensive', 'Te duur') },
    { code: 'too_few_rides', label: t('manager.cancelWizard.reason.too_few_rides', 'Te weinig ritten') },
    { code: 'technical_issues', label: t('manager.cancelWizard.reason.technical_issues', 'Technische problemen') },
    { code: 'missing_feature', label: t('manager.cancelWizard.reason.missing_feature', 'Ontbrekende functie') },
    { code: 'switching_competitor', label: t('manager.cancelWizard.reason.switching_competitor', 'Overstap naar concurrent') },
    { code: 'business_closed', label: t('manager.cancelWizard.reason.business_closed', 'Bedrijf gestopt') },
    { code: 'other', label: t('manager.cancelWizard.reason.other', 'Andere reden') },
  ];

  const logReason = async (cancelled: boolean) => {
    if (isDevMode || !reason) return;
    await supabase.from('cancellation_reasons').insert({
      company_id: companyId,
      reason_code: reason,
      comment: comment.trim() || null,
      contact_consent: contactConsent,
      offer_shown: 'whatsapp',
      offer_accepted: false,
      accepted_offer_type: null,
      cancelled_at: cancelled ? new Date().toISOString() : null,
    });
  };

  const formatDate = (iso: string) =>
    new Intl.DateTimeFormat(i18n?.language?.startsWith('fr') ? 'fr-BE' : i18n?.language?.startsWith('en') ? 'en-GB' : 'nl-BE', {
      day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Brussels',
    }).format(new Date(iso));

  const handleFinalCancel = async () => {
    setSubmitting(true);
    try {
      if (isDevMode) {
        toast.success(t('manager.subscription.cancelledDemo', 'Abonnement geannuleerd (demo)'));
        onOpenChange(false);
        onCancelled(null);
        return;
      }
      // Server cancels in Stripe (at period end) or, for manual billing, via cancel_my_subscription.
      const { data, error } = await supabase.functions.invoke('cancel-subscription', {
        body: { company_id: companyId, reason: reason || 'user_self_cancel' },
      });
      let result = data as CancelResult | null;
      if (error) {
        const body = (error as { context?: { body?: string } }).context?.body;
        try { result = body ? (JSON.parse(body) as CancelResult) : null; } catch { result = null; }
      }
      if (!result?.ok) {
        toast.error(
          result?.reason === 'unpaid_invoice'
            ? t('manager.cancelWizard.errorUnpaid', 'Opzeggen kan pas nadat de openstaande factuur betaald is.')
            : t('manager.cancelWizard.errorGeneric', 'Opzeggen is niet gelukt. Er is niets gewijzigd. Stuur ons een WhatsApp-bericht, dan helpen we meteen.'),
        );
        return;
      }
      await logReason(true);
      const endsAt = result.ends_at ?? null;
      toast.success(
        endsAt
          ? isTrial
            ? t('manager.cancelWizard.trialStopped', 'Uw proef stopt op {{date}}. Er wordt niets afgeschreven.', { date: formatDate(endsAt) })
            : t('manager.cancelWizard.cancelledUntil', 'Opgezegd. Uw abonnement loopt tot {{date}}; daarna wordt niets meer afgeschreven.', { date: formatDate(endsAt) })
          : t('manager.subscription.cancelledSuccess', 'Uw abonnement is geannuleerd.'),
      );
      onOpenChange(false);
      onCancelled(endsAt);
    } catch {
      toast.error(t('manager.cancelWizard.errorGeneric', 'Opzeggen is niet gelukt. Er is niets gewijzigd. Stuur ons een WhatsApp-bericht, dan helpen we meteen.'));
    } finally {
      setSubmitting(false);
    }
  };

  const canProceedFrom1 = reason !== '';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] max-w-lg max-h-[90vh] overflow-y-auto overflow-x-hidden [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>
            {step === 4
              ? t('manager.cancelWizard.step4Title', 'Definitief annuleren?')
              : isTrial
                ? t('manager.cancelWizard.trialTitle', 'Proef stoppen')
                : t('manager.cancelWizard.title', 'Abonnement annuleren')}
          </DialogTitle>
          <DialogDescription className="flex items-center gap-2">
            <span>{t('manager.cancelWizard.stepLabel', 'Stap {{current}} van 4', { current: step })}</span>
            <span className="flex items-center gap-1" aria-hidden="true">
              {[1, 2, 3, 4].map((n) => (
                <span
                  key={n}
                  className={cn(
                    'h-1.5 w-6 rounded-full transition-colors',
                    n <= step ? 'bg-primary' : 'bg-muted',
                  )}
                />
              ))}
            </span>
          </DialogDescription>
        </DialogHeader>

        {step === 1 && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {t('manager.cancelWizard.reasonIntro', 'We willen graag begrijpen waarom. Uw antwoord helpt ons verbeteren.')}
            </p>
            <RadioGroup value={reason} onValueChange={(v) => setReason(v as ReasonCode)} className="space-y-2">
              {reasons.map((r) => (
                <Label
                  key={r.code}
                  htmlFor={`reason-${r.code}`}
                  className={cn(
                    'flex items-center gap-3 rounded-md border p-3 cursor-pointer hover:bg-muted/50',
                    reason === r.code && 'border-primary bg-primary/5',
                  )}
                >
                  <RadioGroupItem value={r.code} id={`reason-${r.code}`} />
                  <span className="text-sm">{r.label}</span>
                </Label>
              ))}
            </RadioGroup>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <Label htmlFor="cancel-comment">
              {t('manager.cancelWizard.commentLabel', 'Wilt u iets toelichten? (optioneel)')}
            </Label>
            <Textarea
              id="cancel-comment"
              value={comment}
              onChange={(e) => setComment(e.target.value.slice(0, 1000))}
              maxLength={1000}
              rows={5}
              placeholder={t('manager.cancelWizard.commentPlaceholder', 'Bijvoorbeeld: welke functie ontbreekt, welk probleem speelt...')}
            />
            <p className="text-xs text-muted-foreground text-right">{comment.length}/1000</p>
            <div className="flex items-center gap-2">
              <Checkbox
                id="contact-consent"
                checked={contactConsent}
                onCheckedChange={(c) => setContactConsent(c === true)}
              />
              <Label htmlFor="contact-consent" className="text-sm font-normal cursor-pointer">
                {t('manager.cancelWizard.contactConsent', 'Ons team mag contact opnemen om te helpen')}
              </Label>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {t('manager.cancelWizard.helpIntro', 'Kunnen we het eerst samen oplossen? Stuur ons een WhatsApp-bericht; u krijgt zo snel mogelijk antwoord.')}
            </p>
            <Card className="p-4 border-primary/30">
              <WhatsAppLink topic="question" className="flex items-center justify-center gap-2 font-medium text-primary hover:underline">
                <WhatsAppIcon className="h-5 w-5" />
                {t('manager.cancelWizard.helpCta', 'Stuur ons een WhatsApp-bericht')}
              </WhatsAppLink>
            </Card>
            <button
              type="button"
              onClick={() => setStep(4)}
              className="text-sm text-muted-foreground underline hover:text-foreground w-full text-center pt-2"
            >
              {t('manager.cancelWizard.skipOffer', 'Nee bedankt, ga verder met annuleren')}
            </button>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3">
            <div className="min-w-0 break-words rounded-md border border-destructive/40 bg-destructive/5 p-4 space-y-2">
              <div className="flex items-center gap-2 text-destructive font-semibold">
                <AlertTriangle className="h-5 w-5" />
                {t('manager.cancelWizard.warningTitle', 'Wat gebeurt er na annulering')}
              </div>
              {isTrial ? (
                <ul className="text-sm space-y-1 list-disc pl-5">
                  <li>{t('manager.cancelWizard.trialWarning1', 'Uw proef stopt op de einddatum van de proefperiode. Er wordt niets afgeschreven.')}</li>
                  <li>{t('manager.cancelWizard.warning2', 'Daarna stopt de ritregistratie en kunnen chauffeurs geen nieuwe ritten meer aanmaken.')}</li>
                  <li>{t('manager.cancelWizard.warning4', 'Je kan op elk moment terugkomen — je bedrijfsgegevens en instellingen blijven bestaan.')}</li>
                </ul>
              ) : (
                <ul className="text-sm space-y-1 list-disc pl-5">
                  <li>{t('manager.cancelWizard.warning1', 'Je behoudt toegang tot het einde van de huidige facturatieperiode.')}</li>
                  <li>{t('manager.cancelWizard.warning2', 'Daarna stopt de ritregistratie en kunnen chauffeurs geen nieuwe ritten meer aanmaken.')}</li>
                  <li>{t('manager.cancelWizard.warning3', 'Ritgegevens blijven 12 maanden bewaard voor Chiron-compliance.')}</li>
                  <li>{t('manager.cancelWizard.warning4', 'Je kan op elk moment terugkomen — je bedrijfsgegevens en instellingen blijven bestaan.')}</li>
                  <li>{t('manager.cancelWizard.warning5', 'Reeds gefactureerde periodes worden niet terugbetaald.')}</li>
                </ul>
              )}
            </div>
            {reason && (
              <p className="text-xs text-muted-foreground">
                {t('manager.cancelWizard.recordedReason', 'Reden die wordt vastgelegd:')}{' '}
                <span className="font-medium text-foreground">{reasons.find((r) => r.code === reason)?.label}</span>
              </p>
            )}
          </div>
        )}

        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-between sm:space-x-0">
          <div className="flex sm:block">
            {step > 1 && (
              <Button
                variant="ghost"
                className={BTN}
                onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
                disabled={submitting}
              >
                <ArrowLeft className="h-4 w-4 mr-1" />
                {t('common.back', 'Terug')}
              </Button>
            )}
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
            <Button variant="outline" className={BTN} onClick={() => onOpenChange(false)} disabled={submitting}>
              {t('manager.cancelWizard.keepSubscription', 'Behoud mijn abonnement')}
            </Button>
            {step < 4 && (
              <Button
                className={BTN}
                onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
                disabled={step === 1 && !canProceedFrom1}
              >
                {t('common.next', 'Verder')}
                <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            )}
            {step === 4 && (
              <Button
                variant="destructive"
                className={BTN}
                onClick={() => void handleFinalCancel()}
                disabled={submitting || confirmCountdown > 0}
              >
                {submitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                {confirmCountdown > 0
                  ? t('manager.cancelWizard.confirmCountdown', 'Ja, definitief annuleren ({{n}})', { n: confirmCountdown })
                  : t('manager.cancelWizard.confirmFinal', 'Ja, definitief annuleren')}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
