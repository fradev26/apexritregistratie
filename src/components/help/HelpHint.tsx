import { HelpCircle } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

interface HelpHintProps {
  /** Stabiele key voor analytics (bv. "onboarding.api.client_secret"). */
  topic: string;
  title?: string;
  children: React.ReactNode;
  className?: string;
  /** Optionele link naar uitgebreide documentatie. */
  learnMoreHref?: string;
  learnMoreLabel?: string;
}

/**
 * Contextuele hulp-icon (Sprint 3). Toont een korte uitleg in een popover en
 * registreert het gebruik in `ux_events` zodat we kunnen zien welke topics
 * onduidelijk zijn voor klanten.
 */
export function HelpHint({
  topic,
  title,
  children,
  className,
  learnMoreHref,
  learnMoreLabel = 'Meer info',
}: HelpHintProps) {
  const logOpen = async (open: boolean) => {
    if (!open) return;
    try {
      const { data } = await supabase.auth.getSession();
      const userId = data.session?.user?.id ?? null;
      await supabase.from('ux_events').insert({
        user_id: userId,
        event_name: 'help_hint_opened',
        payload: { topic },
        route: typeof window !== 'undefined' ? window.location.pathname : null,
      });
    } catch {
      /* fail silently — analytics never blocks UI */
    }
  };

  return (
    <Popover onOpenChange={logOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Help: ${title ?? topic}`}
          className={cn(
            'inline-flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors',
            className,
          )}
        >
          <HelpCircle className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" className="w-80 text-sm space-y-2">
        {title && <p className="font-semibold text-foreground">{title}</p>}
        <div className="text-muted-foreground leading-relaxed">{children}</div>
        {learnMoreHref && (
          <a
            href={learnMoreHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block text-primary hover:underline text-xs font-medium"
          >
            {learnMoreLabel} →
          </a>
        )}
      </PopoverContent>
    </Popover>
  );
}
