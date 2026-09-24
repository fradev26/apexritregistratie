import { AlertTriangle, RefreshCw, LifeBuoy, Mail } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { getChironErrorInfo } from '@/lib/chiron-error-codes';
import { supabase } from '@/integrations/supabase/client';
import { useEffect } from 'react';

interface SmartErrorProps {
  /** Vrije foutboodschap (bv. uit een edge function response). */
  message?: string;
  /** Chiron-foutcode(s) zoals CH1304. */
  errorCodes?: string[] | null;
  /** Optioneel: contextuele acties. */
  onRetry?: () => void;
  /** Toont een "Vraag hulp" knop die de Help-tab opent. */
  onAskSupport?: () => void;
  /** Stabiele key voor analytics (bv. "chiron_proxy_failure"). */
  context: string;
  /** Extra route-info voor logging. */
  routeHint?: string;
}

/**
 * Begrijpelijke foutweergave (Sprint 3). Vertaalt Chiron-codes naar NL,
 * geeft actiegerichte hints (bv. CH1304 → contacteer MOW) en logt elke
 * weergave in `ux_events` zodat we tegen welke fouten klanten aanlopen.
 */
export function SmartError({
  message,
  errorCodes,
  onRetry,
  onAskSupport,
  context,
  routeHint,
}: SmartErrorProps) {
  const firstCode = errorCodes?.[0];
  const info = firstCode ? getChironErrorInfo(firstCode) : null;
  const title = info?.message ?? message ?? 'Er ging iets mis';
  const hint = info?.hint;

  useEffect(() => {
    const log = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        await supabase.from('ux_events').insert({
          user_id: data.session?.user?.id ?? null,
          event_name: 'smart_error_shown',
          payload: { context, codes: errorCodes ?? [], message: message ?? null },
          route: routeHint ?? (typeof window !== 'undefined' ? window.location.pathname : null),
        });
      } catch {
        /* never block UI */
      }
    };
    void log();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Specifieke fix-acties per code
  const showMowContact = firstCode === 'CH0106' || firstCode === 'CH1400' || firstCode === 'CH1406';
  const showCredCheck = firstCode === 'CH1301' || firstCode === 'CH1302' || firstCode === 'CH1305';

  return (
    <Alert variant="destructive" className="space-y-3">
      <div className="flex items-start gap-2">
        <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
        <div className="flex-1 space-y-1">
          <AlertTitle>{title}</AlertTitle>
          {hint && <AlertDescription>{hint}</AlertDescription>}
          {!hint && message && info && (
            <AlertDescription className="text-xs opacity-80">Details: {message}</AlertDescription>
          )}
          {firstCode && (
            <p className="text-xs opacity-70">Foutcode: {errorCodes!.join(', ')}</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        {onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry}>
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
            Opnieuw proberen
          </Button>
        )}
        {onAskSupport && (
          <Button size="sm" variant="outline" onClick={onAskSupport}>
            <LifeBuoy className="h-3.5 w-3.5 mr-1.5" />
            Vraag hulp
          </Button>
        )}
        {showMowContact && (
          <Button size="sm" variant="outline" asChild>
            <a href="mailto:taxi@vlaanderen.be">
              <Mail className="h-3.5 w-3.5 mr-1.5" />
              Mail MOW
            </a>
          </Button>
        )}
        {showCredCheck && (
          <Button size="sm" variant="outline" asChild>
            <a href="/manager?tab=api">Credentials controleren</a>
          </Button>
        )}
      </div>
    </Alert>
  );
}
