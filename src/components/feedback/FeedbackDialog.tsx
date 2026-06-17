import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { Loader2, Lightbulb, Bug, Sparkles, MessageSquare } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

type FeedbackType = 'feature_request' | 'bug' | 'csat';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialType?: FeedbackType;
  companyId?: string | null;
  contextNote?: string;
}

export function FeedbackDialog({ open, onOpenChange, initialType, companyId, contextNote }: Props) {
  const { t } = useTranslation();
  const location = useLocation();
  const [type, setType] = useState<FeedbackType>(initialType ?? 'feature_request');
  const [comment, setComment] = useState('');
  const [csatScore, setCsatScore] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setType(initialType ?? 'feature_request');
      setComment('');
      setCsatScore(null);
    }
  }, [open, initialType]);

  const types: { id: FeedbackType; label: string; icon: typeof Lightbulb; desc: string }[] = [
    {
      id: 'feature_request',
      label: t('feedback.type.feature', 'Feature-verzoek'),
      desc: t('feedback.type.featureDesc', 'Wat zou u graag toegevoegd zien?'),
      icon: Sparkles,
    },
    {
      id: 'bug',
      label: t('feedback.type.bug', 'Bug melden'),
      desc: t('feedback.type.bugDesc', 'Iets werkt niet zoals verwacht?'),
      icon: Bug,
    },
    {
      id: 'csat',
      label: t('feedback.type.csat', 'Tevredenheid'),
      desc: t('feedback.type.csatDesc', 'Hoe tevreden bent u vandaag?'),
      icon: MessageSquare,
    },
  ];

  const handleSubmit = async () => {
    if (type === 'csat' && csatScore === null) {
      toast.error(t('feedback.csatRequired', 'Kies een score'));
      return;
    }
    if (type !== 'csat' && comment.trim().length < 5) {
      toast.error(t('feedback.commentRequired', 'Schrijf minstens 5 tekens'));
      return;
    }

    setSubmitting(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      if (!user) throw new Error('not_authenticated');

      const { error } = await supabase.from('user_feedback').insert({
        user_id: user.id,
        company_id: companyId ?? null,
        feedback_type: type,
        score: type === 'csat' ? csatScore : null,
        comment: comment.trim() || null,
        route: location.pathname,
        context: contextNote ? { note: contextNote } : {},
      });
      if (error) throw error;

      toast.success(t('feedback.thanks', 'Bedankt voor uw feedback!'));
      onOpenChange(false);
    } catch (e) {
      const err = e as { message?: string };
      toast.error(err.message ?? 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lightbulb className="h-5 w-5" />
            {t('feedback.title', 'Geef ons feedback')}
          </DialogTitle>
          <DialogDescription>
            {t('feedback.subtitle', 'Uw mening helpt ons APEX Tracker beter te maken.')}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-2">
          {types.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setType(t.id)}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-md border p-3 text-xs transition',
                  type === t.id ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/50',
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="font-medium">{t.label}</span>
              </button>
            );
          })}
        </div>

        {type === 'csat' && (
          <div className="space-y-2">
            <Label>{t('feedback.csat.label', 'Hoe tevreden bent u vandaag?')}</Label>
            <div className="flex gap-2 justify-between">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCsatScore(n)}
                  className={cn(
                    'flex-1 rounded-md border py-3 text-lg transition',
                    csatScore === n ? 'border-primary bg-primary/10 font-semibold' : 'border-border hover:bg-muted/50',
                  )}
                  aria-label={`Score ${n}`}
                >
                  {['😞', '😕', '😐', '🙂', '😍'][n - 1]}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="feedback-comment">
            {type === 'csat'
              ? t('feedback.csat.commentLabel', 'Wilt u iets toelichten? (optioneel)')
              : t('feedback.commentLabel', 'Vertel ons meer')}
          </Label>
          <Textarea
            id="feedback-comment"
            value={comment}
            onChange={(e) => setComment(e.target.value.slice(0, 1500))}
            rows={4}
            maxLength={1500}
            placeholder={
              type === 'bug'
                ? t('feedback.placeholderBug', 'Wat gebeurde er? Welke stappen heeft u gevolgd?')
                : type === 'feature_request'
                  ? t('feedback.placeholderFeature', 'Welke functie zou u graag zien?')
                  : t('feedback.placeholderCsat', 'Wat kunnen we beter doen?')
            }
          />
          <p className="text-xs text-muted-foreground text-right">{comment.length}/1500</p>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={submitting}>
            {t('common.cancel', 'Annuleren')}
          </Button>
          <Button onClick={() => void handleSubmit()} disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {t('feedback.submit', 'Verstuur')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
