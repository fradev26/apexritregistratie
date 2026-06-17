import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { X, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface Props {
  companyId: string | null;
}

/**
 * Slide-in NPS prompt shown to managers ≥30 days after onboarding,
 * then every 90 days. Dismissals back off (7d × dismiss count).
 * Backend logic: should_show_nps_prompt() RPC.
 */
export function NpsPromptBanner({ companyId }: Props) {
  const { t } = useTranslation();
  const location = useLocation();
  const [show, setShow] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!companyId || companyId === 'DEV_MODE' || checked) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase.rpc('should_show_nps_prompt');
      const result = data as { show?: boolean } | null;
      if (cancelled) return;
      setChecked(true);
      if (result?.show) {
        // mark as shown
        const { data: userData } = await supabase.auth.getUser();
        if (userData.user) {
          await supabase.from('feedback_prompts_state').upsert({
            user_id: userData.user.id,
            last_nps_shown_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
        }
        // small delay so it doesn't slam the user
        setTimeout(() => !cancelled && setShow(true), 4000);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [companyId, checked]);

  const handleDismiss = async () => {
    setShow(false);
    const { data: userData } = await supabase.auth.getUser();
    if (userData.user) {
      const { data: existing } = await supabase
        .from('feedback_prompts_state')
        .select('nps_dismissed_count')
        .eq('user_id', userData.user.id)
        .maybeSingle();
      await supabase.from('feedback_prompts_state').upsert({
        user_id: userData.user.id,
        nps_dismissed_count: (existing?.nps_dismissed_count ?? 0) + 1,
        updated_at: new Date().toISOString(),
      });
    }
  };

  const handleSubmit = async () => {
    if (score === null) return;
    setSubmitting(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      if (!user) return;

      const { error } = await supabase.from('user_feedback').insert({
        user_id: user.id,
        company_id: companyId,
        feedback_type: 'nps',
        score,
        comment: comment.trim() || null,
        route: location.pathname,
      });
      if (error) throw error;

      await supabase.from('feedback_prompts_state').upsert({
        user_id: user.id,
        last_nps_answered_at: new Date().toISOString(),
        nps_dismissed_count: 0,
        updated_at: new Date().toISOString(),
      });

      toast.success(t('nps.thanks', 'Bedankt! Uw feedback is verstuurd.'));
      setShow(false);
    } catch (e) {
      const err = e as { message?: string };
      toast.error(err.message ?? 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!show) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 w-full max-w-sm animate-in slide-in-from-bottom-5">
      <Card className="p-4 shadow-lg border-primary/30">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <h3 className="font-semibold text-sm">
              {t('nps.question', 'Hoe waarschijnlijk is het dat u APEX Tracker aanbeveelt?')}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {t('nps.scale', '0 = zeer onwaarschijnlijk, 10 = zeer waarschijnlijk')}
            </p>
          </div>
          <button
            onClick={() => void handleDismiss()}
            className="text-muted-foreground hover:text-foreground"
            aria-label="Sluiten"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-11 gap-1 mb-3">
          {Array.from({ length: 11 }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setScore(i)}
              className={cn(
                'aspect-square rounded text-xs font-medium border transition',
                score === i
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'border-border hover:bg-muted',
              )}
            >
              {i}
            </button>
          ))}
        </div>

        {score !== null && (
          <div className="space-y-2 animate-in fade-in">
            <Textarea
              value={comment}
              onChange={(e) => setComment(e.target.value.slice(0, 500))}
              rows={2}
              placeholder={
                score <= 6
                  ? t('nps.placeholderDetractor', 'Wat zouden we kunnen verbeteren?')
                  : score <= 8
                    ? t('nps.placeholderPassive', 'Wat ontbreekt voor u?')
                    : t('nps.placeholderPromoter', 'Wat waardeert u het meest?')
              }
              className="text-sm"
            />
            <Button
              onClick={() => void handleSubmit()}
              disabled={submitting}
              size="sm"
              className="w-full"
            >
              {submitting && <Loader2 className="h-3 w-3 mr-2 animate-spin" />}
              {t('nps.submit', 'Verstuur')}
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
