import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, AlertTriangle, Pause, TrendingDown, Phone, Sparkles, ArrowLeft, ArrowRight } from 'lucide-react';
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

type OfferType = 'annual_50' | 'downgrade' | 'support_call' | 'pause' | null;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  onCancelled: () => void;
  isDevMode?: boolean;
}

const OFFER_BY_REASON: Record<ReasonCode, OfferType[]> = {
  too_expensive: ['annual_50', 'downgrade'],
  too_few_rides: ['pause'],
  technical_issues: ['support_call'],
  missing_feature: ['support_call'],
  switching_competitor: ['annual_50', 'support_call'],
  business_closed: ['pause'],
  other: ['support_call'],
};

export function CancelSubscriptionWizard({ open, onOpenChange, companyId, onCancelled, isDevMode }: Props) {
  const { t } = useTranslation();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [reason, setReason] = useState<ReasonCode | ''>('');
  const [comment, setComment] = useState('');
  const [contactConsent, setContactConsent] = useState(false);
  const [acceptingOffer, setAcceptingOffer] = useState<OfferType>(null);
  const [pauseMonths, setPauseMonths] = useState<1 | 2 | 3>(1);
  const [confirmCountdown, setConfirmCountdown] = useState(3);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setStep(1);
      setReason('');
      setComment('');
      setContactConsent(false);
      setAcceptingOffer(null);
      setPauseMonths(1);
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

  const offers = reason ? OFFER_BY_REASON[reason] : [];

  const logReason = async (offerShown: OfferType, offerAccepted: boolean, acceptedOfferType: OfferType, cancelled: boolean) => {
    if (isDevMode || !reason) return;
    await supabase.from('cancellation_reasons').insert({
      company_id: companyId,
      reason_code: reason,
      comment: comment.trim() || null,
      contact_consent: contactConsent,
      offer_shown: offerShown,
      offer_accepted: offerAccepted,
      accepted_offer_type: acceptedOfferType,
      cancelled_at: cancelled ? new Date().toISOString() : null,
    });
  };

  const handleAcceptOffer = async (offer: OfferType) => {
    if (!offer) return;
    setAcceptingOffer(offer);
    setSubmitting(true);
    try {
      if (isDevMode) {
        toast.success(t('manager.cancelWizard.offerAcceptedDemo', 'Aanbod aanvaard (demo)'));
        await new Promise((r) => setTimeout(r, 400));
        onOpenChange(false);
        return;
      }

      if (offer === 'pause') {
        const { data, error } = await supabase.rpc('pause_my_subscription', {
          _company_id: companyId,
          _months: pauseMonths,
          _reason: reason || 'retention_pause',
        });
        if (error) throw error;
        const result = data as { ok: boolean; reason?: string; resume_at?: string };
        if (!result?.ok) {
          toast.error(t('manager.cancelWizard.pauseFailed', 'Pauzeren mislukt: {{reason}}', { reason: result?.reason ?? '' }));
          return;
        }
        await logReason(offer, true, offer, false);
        await supabase.rpc('apply_retention_offer', {
          _company_id: companyId,
          _offer_type: 'pause',
          _payload: { months: pauseMonths, resume_at: result.resume_at } as never,
        });
        toast.success(t('manager.cancelWizard.pauseSuccess', 'Abonnement gepauzeerd. Hervat automatisch op {{date}}.', {
          date: result.resume_at ? new Date(result.resume_at).toLocaleDateString() : '',
        }));
        onCancelled();
        onOpenChange(false);
        return;
      }

      if (offer === 'support_call') {
        // log + open support — actual ticket handled by support system
        await logReason(offer, true, offer, false);
        await supabase.rpc('apply_retention_offer', {
          _company_id: companyId,
          _offer_type: 'support_call',
          _payload: { reason, comment } as never,
        });
        toast.success(t('manager.cancelWizard.supportRequested', 'We nemen binnen 24u contact met u op.'));
        onOpenChange(false);
        return;
      }

      // annual_50 / downgrade — log offer + show toast; manager finalises plan via UI
      await logReason(offer, true, offer, false);
      await supabase.rpc('apply_retention_offer', {
        _company_id: companyId,
        _offer_type: offer === 'annual_50' ? 'annual_50' : 'downgrade',
        _payload: { reason } as never,
      });
      toast.success(
        offer === 'annual_50'
          ? t('manager.cancelWizard.annualAccepted', 'Geweldig! Ons team activeert de korting binnen 1 werkdag.')
          : t('manager.cancelWizard.downgradeAccepted', 'Geweldig! Ons team neemt contact op voor de downgrade.'),
      );
      onOpenChange(false);
    } catch (e) {
      const err = e as { message?: string };
      toast.error(err.message ?? 'error');
    } finally {
      setSubmitting(false);
      setAcceptingOffer(null);
    }
  };

  const handleFinalCancel = async () => {
    setSubmitting(true);
    try {
      if (isDevMode) {
        toast.success(t('manager.subscription.cancelledDemo', 'Abonnement geannuleerd (demo)'));
        onOpenChange(false);
        onCancelled();
        return;
      }
      const offerShown = offers[0] ?? null;
      await logReason(offerShown, false, null, true);
      const { error } = await supabase.rpc('cancel_my_subscription', {
        _company_id: companyId,
        _reason: reason || 'user_self_cancel',
      });
      if (error) throw error;
      toast.success(t('manager.subscription.cancelledSuccess', 'Uw abonnement is geannuleerd.'));
      onOpenChange(false);
      onCancelled();
    } catch (e) {
      const err = e as { message?: string };
      toast.error(err.message ?? 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const renderOffer = (offer: OfferType) => {
    if (!offer) return null;
    const card = (icon: React.ReactNode, title: string, desc: string, cta: string, extra?: React.ReactNode) => (
      <Card key={offer} className="p-4 space-y-3 border-primary/30">
        <div className="flex items-start gap-3">
          <div className="rounded-full bg-primary/10 p-2 text-primary">{icon}</div>
          <div className="flex-1">
            <h4 className="font-semibold">{title}</h4>
            <p className="text-sm text-muted-foreground">{desc}</p>
          </div>
        </div>
        {extra}
        <Button
          className="w-full"
          onClick={() => void handleAcceptOffer(offer)}
          disabled={submitting}
        >
          {acceptingOffer === offer && submitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
          {cta}
        </Button>
      </Card>
    );

    switch (offer) {
      case 'annual_50':
        return card(
          <Sparkles className="h-5 w-5" />,
          t('manager.cancelWizard.offer.annual_50.title', 'Jaarabonnement met 50% korting'),
          t('manager.cancelWizard.offer.annual_50.desc', 'Eenmalige aanbieding: betaal slechts de helft voor uw volgend jaar.'),
          t('manager.cancelWizard.offer.annual_50.cta', 'Ja, ik wil deze korting'),
        );
      case 'downgrade':
        return card(
          <TrendingDown className="h-5 w-5" />,
          t('manager.cancelWizard.offer.downgrade.title', 'Overstappen naar een kleiner plan'),
          t('manager.cancelWizard.offer.downgrade.desc', 'Verlaag uw maandelijkse kost zonder de dienst te verliezen.'),
          t('manager.cancelWizard.offer.downgrade.cta', 'Help me bij downgrade'),
        );
      case 'pause':
        return card(
          <Pause className="h-5 w-5" />,
          t('manager.cancelWizard.offer.pause.title', 'Abonnement tijdelijk pauzeren'),
          t('manager.cancelWizard.offer.pause.desc', 'Geen kosten tijdens de pauze. Hervat automatisch.'),
          t('manager.cancelWizard.offer.pause.cta', 'Ja, pauzeer mijn abonnement'),
          <RadioGroup
            value={String(pauseMonths)}
            onValueChange={(v) => setPauseMonths(Number(v) as 1 | 2 | 3)}
            className="grid grid-cols-3 gap-2"
          >
            {[1, 2, 3].map((m) => (
              <Label
                key={m}
                htmlFor={`pause-${m}`}
                className={cn(
                  'flex items-center justify-center rounded-md border p-2 cursor-pointer text-sm',
                  pauseMonths === m && 'border-primary bg-primary/5',
                )}
              >
                <RadioGroupItem value={String(m)} id={`pause-${m}`} className="sr-only" />
                {t('manager.cancelWizard.offer.pause.months', '{{count}} maand', { count: m })}
              </Label>
            ))}
          </RadioGroup>,
        );
      case 'support_call':
        return card(
          <Phone className="h-5 w-5" />,
          t('manager.cancelWizard.offer.support_call.title', 'Gratis support-gesprek'),
          t('manager.cancelWizard.offer.support_call.desc', 'Een expert lost uw probleem persoonlijk op binnen 24 uur.'),
          t('manager.cancelWizard.offer.support_call.cta', 'Plan mijn gratis call'),
        );
      default:
        return null;
    }
  };

  const canProceedFrom1 = reason !== '';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {step === 4
              ? t('manager.cancelWizard.step4Title', 'Definitief annuleren?')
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
              {t('manager.cancelWizard.offerIntro', 'Voor uw situatie hebben we een mogelijke oplossing — wilt u die proberen?')}
            </p>
            <div className="space-y-3">{offers.map(renderOffer)}</div>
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
            <div className="rounded-md border border-destructive/40 bg-destructive/5 p-4 space-y-2">
              <div className="flex items-center gap-2 text-destructive font-semibold">
                <AlertTriangle className="h-5 w-5" />
                {t('manager.cancelWizard.warningTitle', 'Wat gebeurt er na annulering')}
              </div>
              <ul className="text-sm space-y-1 list-disc pl-5">
                <li>{t('manager.cancelWizard.warning1', 'Je behoudt toegang tot het einde van de huidige facturatieperiode.')}</li>
                <li>{t('manager.cancelWizard.warning2', 'Daarna stopt de ritregistratie en kunnen chauffeurs geen nieuwe ritten meer aanmaken.')}</li>
                <li>{t('manager.cancelWizard.warning3', 'Ritgegevens blijven 12 maanden bewaard voor Chiron-compliance.')}</li>
                <li>{t('manager.cancelWizard.warning4', 'Je kan op elk moment terugkomen — je bedrijfsgegevens en instellingen blijven bestaan.')}</li>
                <li>{t('manager.cancelWizard.warning5', 'Reeds gefactureerde periodes worden niet terugbetaald.')}</li>
              </ul>
            </div>
            {reason && (
              <p className="text-xs text-muted-foreground">
                {t('manager.cancelWizard.recordedReason', 'Reden die wordt vastgelegd:')}{' '}
                <span className="font-medium text-foreground">{reasons.find((r) => r.code === reason)?.label}</span>
              </p>
            )}
          </div>
        )}

        <DialogFooter className="flex-row gap-2 sm:justify-between">
          <div>
            {step > 1 && (
              <Button
                variant="ghost"
                onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
                disabled={submitting}
              >
                <ArrowLeft className="h-4 w-4 mr-1" />
                {t('common.back', 'Terug')}
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
              {t('manager.cancelWizard.keepSubscription', 'Behoud mijn abonnement')}
            </Button>
            {step < 4 && (
              <Button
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
