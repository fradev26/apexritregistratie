import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { CheckCircle2, ExternalLink, Loader2, PlayCircle, RefreshCw, XCircle } from 'lucide-react';

type EventType =
  | 'checkout.session.completed'
  | 'customer.subscription.created'
  | 'customer.subscription.trial_will_end'
  | 'invoice.paid'
  | 'invoice.payment_failed';

interface SimulateResult {
  ok: boolean;
  event_id: string;
  webhook_status: number;
  webhook_response: string;
  logged_event: { event_id: string; event_type: string; processed_at: string } | null;
  recent_emails: Array<{
    template_name: string;
    recipient_email: string;
    status: string;
    error_message: string | null;
    created_at: string;
  }>;
}

interface RecentActivity {
  events: Array<{ event_id: string; event_type: string; processed_at: string }>;
  emails: Array<{ template_name: string; recipient_email: string; status: string; created_at: string }>;
}

const EVENT_OPTIONS: { value: EventType; label: string; expectsEmail: string | null }[] = [
  { value: 'checkout.session.completed', label: 'Checkout voltooid', expectsEmail: null },
  { value: 'customer.subscription.created', label: 'Subscription gestart (trialing)', expectsEmail: null },
  { value: 'customer.subscription.trial_will_end', label: 'Trial eindigt binnenkort', expectsEmail: 'trial-ending-soon' },
  { value: 'invoice.paid', label: 'Factuur betaald', expectsEmail: 'invoice-paid' },
  { value: 'invoice.payment_failed', label: 'Factuur betaling mislukt', expectsEmail: 'invoice-payment-failed' },
];

const ensureActiveSession = async () => {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    await supabase.auth.signOut({ scope: 'local' });
    throw new Error('Je sessie is verlopen. Log opnieuw in als admin en probeer opnieuw.');
  }
};

interface TestPrice {
  id: string;
  product_name: string;
  unit_amount: number;
  currency: string;
  interval: string | null;
}

export function StripeTestPanel() {
  const [companies, setCompanies] = useState<Array<{ id: string; name: string }>>([]);
  const [companyId, setCompanyId] = useState<string>('');
  const [eventType, setEventType] = useState<EventType>('invoice.paid');
  const [amount, setAmount] = useState<string>('188.76');
  const [priceId, setPriceId] = useState<string>('');
  const [customPriceId, setCustomPriceId] = useState<string>('');
  const [useCustomPrice, setUseCustomPrice] = useState(false);
  const [prices, setPrices] = useState<TestPrice[]>([]);
  const [stripeMode, setStripeMode] = useState<'test' | 'live' | null>(null);
  const [loadingPrices, setLoadingPrices] = useState(false);
  const [running, setRunning] = useState(false);
  const [creatingCheckout, setCreatingCheckout] = useState(false);
  const [result, setResult] = useState<SimulateResult | null>(null);
  const [activity, setActivity] = useState<RecentActivity | null>(null);
  const [loadingActivity, setLoadingActivity] = useState(false);

  useEffect(() => {
    void supabase
      .from('companies')
      .select('id, name')
      .order('name')
      .limit(200)
      .then(({ data }) => setCompanies((data as any[]) ?? []));
    void loadActivity();
    void loadPrices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadPrices = async () => {
    setLoadingPrices(true);
    try {
      await ensureActiveSession();
      const { data, error } = await supabase.functions.invoke('stripe-test-scenario', {
        body: { action: 'list_test_prices' },
      });
      if (error) throw error;
      const payload = data as { stripe_mode: 'test' | 'live'; prices: TestPrice[] };
      setPrices(payload.prices ?? []);
      setStripeMode(payload.stripe_mode);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingPrices(false);
    }
  };

  const loadActivity = async () => {
    setLoadingActivity(true);
    try {
      await ensureActiveSession();
      const { data, error } = await supabase.functions.invoke('stripe-test-scenario', {
        body: { action: 'recent_activity' },
      });
      if (error) throw error;
      setActivity(data as RecentActivity);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingActivity(false);
    }
  };

  const simulate = async () => {
    if (!companyId) {
      toast.error('Kies eerst een bedrijf');
      return;
    }
    setRunning(true);
    setResult(null);
    try {
      await ensureActiveSession();
      const { data, error } = await supabase.functions.invoke('stripe-test-scenario', {
        body: {
          action: 'simulate_webhook',
          company_id: companyId,
          event_type: eventType,
          amount_eur: Number(amount) || undefined,
        },
      });
      if (error) throw error;
      setResult(data as SimulateResult);
      const opt = EVENT_OPTIONS.find((o) => o.value === eventType);
      const found = (data as SimulateResult).recent_emails.find((e) => e.template_name === opt?.expectsEmail);
      if (opt?.expectsEmail && !found) {
        toast.warning(`Webhook verwerkt maar geen ${opt.expectsEmail} email gevonden — check billing_email op company`);
      } else if ((data as SimulateResult).ok) {
        toast.success('Webhook succesvol verwerkt');
      }
      await loadActivity();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  };

  const createCheckout = async () => {
    const effectivePriceId = useCustomPrice ? customPriceId.trim() : priceId;
    if (!effectivePriceId) {
      toast.error('Kies of geef een Stripe price-ID op');
      return;
    }
    if (!/^price_[A-Za-z0-9]{6,}$/.test(effectivePriceId)) {
      toast.error("Ongeldige price-ID — moet beginnen met 'price_' gevolgd door minstens 6 tekens");
      return;
    }
    setCreatingCheckout(true);
    try {
      await ensureActiveSession();
      const { data, error } = await supabase.functions.invoke('stripe-test-scenario', {
        body: { action: 'create_trial_checkout', price_id: effectivePriceId, company_id: companyId || undefined },
      });
      if (error) {
        // Edge function returned non-2xx; try to read the body for a friendly message.
        const body = (error as { context?: { body?: unknown } }).context?.body;
        let parsed: { error?: string; code?: string; stripe_mode?: string } | null = null;
        if (typeof body === 'string') {
          try { parsed = JSON.parse(body); } catch { /* ignore */ }
        } else if (body && typeof body === 'object') {
          parsed = body as typeof parsed;
        }
        if (parsed?.code === 'resource_missing') {
          toast.error(`Price-ID bestaat niet in Stripe ${parsed.stripe_mode ?? ''} mode`);
          return;
        }
        throw new Error(parsed?.error ?? error.message);
      }
      const url = (data as { checkout_url?: string }).checkout_url;
      if (url) window.open(url, '_blank');
      else toast.error('Geen checkout URL teruggekregen');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setCreatingCheckout(false);
    }
  };

  const formatPrice = (p: TestPrice) => {
    const amount = (p.unit_amount / 100).toFixed(2);
    const cur = p.currency.toUpperCase();
    const intv = p.interval ? `/${p.interval}` : '';
    return `${p.product_name} — ${amount} ${cur}${intv}`;
  };

  const expectsEmail = EVENT_OPTIONS.find((o) => o.value === eventType)?.expectsEmail;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">End-to-end testflow (test mode)</CardTitle>
          <CardDescription>
            Simuleer een Stripe-event met geldige signature en verifieer of het door <code>stripe-webhook</code> verwerkt wordt en of de juiste e-mailtemplate wordt aangemaakt.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <Label>Bedrijf (voor metadata.company_id)</Label>
              <Select value={companyId} onValueChange={setCompanyId}>
                <SelectTrigger><SelectValue placeholder="Kies bedrijf" /></SelectTrigger>
                <SelectContent>
                  {companies.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Event type</Label>
              <Select value={eventType} onValueChange={(v) => setEventType(v as EventType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {EVENT_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Bedrag (EUR, incl. BTW)</Label>
              <Input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
          </div>

          {expectsEmail && (
            <div className="text-xs text-muted-foreground flex items-center gap-1 flex-wrap">
              <span>Verwachte email-template:</span>
              <Badge variant="outline">{expectsEmail}</Badge>
              <span>— vereist <code>companies.billing_email</code> ingevuld.</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button onClick={simulate} disabled={running || !companyId}>
              {running ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <PlayCircle className="h-4 w-4 mr-2" />}
              Simuleer webhook
            </Button>
            <Button variant="outline" onClick={loadActivity} disabled={loadingActivity}>
              {loadingActivity ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
              Vernieuw activiteit
            </Button>
          </div>

          {result && (
            <div className="mt-2 rounded-md border p-3 space-y-2 bg-muted/30">
              <div className="flex items-center gap-2 text-sm">
                {result.ok ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <XCircle className="h-4 w-4 text-destructive" />
                )}
                <span>Webhook HTTP {result.webhook_status}</span>
                <Badge variant="outline">{result.event_id}</Badge>
              </div>
              <div className="text-xs">
                Gelogd in <code>stripe_webhook_events</code>:{' '}
                {result.logged_event ? (
                  <Badge variant="secondary">{result.logged_event.event_type}</Badge>
                ) : (
                  <Badge variant="destructive">niet gevonden</Badge>
                )}
              </div>
              <div className="text-xs">
                Verse email-rijen ({result.recent_emails.length}):
                <ul className="mt-1 space-y-1">
                  {result.recent_emails.map((e, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <Badge variant={e.status === 'sent' || e.status === 'pending' ? 'secondary' : 'destructive'}>
                        {e.status}
                      </Badge>
                      <span className="font-mono">{e.template_name}</span>
                      <span className="text-muted-foreground">→ {e.recipient_email}</span>
                    </li>
                  ))}
                  {result.recent_emails.length === 0 && (
                    <li className="text-muted-foreground">Geen nieuwe email-triggers (verwacht voor sommige events).</li>
                  )}
                </ul>
              </div>
              <pre className="text-[10px] bg-background p-2 rounded overflow-x-auto">{result.webhook_response}</pre>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <CardTitle className="text-base">Live test-mode checkout</CardTitle>
            {stripeMode && (
              <Badge variant={stripeMode === 'test' ? 'secondary' : 'destructive'}>
                Stripe {stripeMode} mode
              </Badge>
            )}
          </div>
          <CardDescription>
            Maak een echte Stripe Checkout-sessie met 7-daagse trial. Kies een price uit Stripe of geef een custom ID op. Betaal met <code>4242 4242 4242 4242</code> of <code>BE68 5390 0754 7034</code> (SEPA).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {!useCustomPrice ? (
            <div className="flex flex-col sm:flex-row gap-2">
              <Select value={priceId} onValueChange={setPriceId} disabled={loadingPrices || prices.length === 0}>
                <SelectTrigger>
                  <SelectValue placeholder={
                    loadingPrices ? 'Prices laden…'
                    : prices.length === 0 ? 'Geen actieve recurring prices in Stripe'
                    : 'Kies een price'
                  } />
                </SelectTrigger>
                <SelectContent>
                  {prices.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{formatPrice(p)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={createCheckout} disabled={creatingCheckout || !priceId}>
                {creatingCheckout ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ExternalLink className="h-4 w-4 mr-2" />}
                Open checkout
              </Button>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2">
              <Input placeholder="price_..." value={customPriceId} onChange={(e) => setCustomPriceId(e.target.value)} />
              <Button onClick={createCheckout} disabled={creatingCheckout || !customPriceId}>
                {creatingCheckout ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ExternalLink className="h-4 w-4 mr-2" />}
                Open checkout
              </Button>
            </div>
          )}
          <div className="flex items-center gap-2 text-xs">
            <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => setUseCustomPrice(v => !v)}>
              {useCustomPrice ? '← Kies uit Stripe' : 'Custom price-ID gebruiken'}
            </Button>
            <Button variant="ghost" size="sm" className="h-7 px-2" onClick={loadPrices} disabled={loadingPrices}>
              <RefreshCw className={`h-3 w-3 mr-1 ${loadingPrices ? 'animate-spin' : ''}`} />
              Vernieuw prices
            </Button>
          </div>
        </CardContent>
      </Card>


      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recente webhook-events</CardTitle>
        </CardHeader>
        <CardContent>
          {activity?.events.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Event ID</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Verwerkt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activity.events.map((e) => (
                  <TableRow key={e.event_id}>
                    <TableCell className="font-mono text-xs">{e.event_id}</TableCell>
                    <TableCell><Badge variant="outline">{e.event_type}</Badge></TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(e.processed_at).toLocaleString('nl-BE')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-sm text-muted-foreground">Nog geen events.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recente e-mails (email_send_log)</CardTitle>
        </CardHeader>
        <CardContent>
          {activity?.emails.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Template</TableHead>
                  <TableHead>Ontvanger</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Tijd</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activity.emails.map((e, i) => (
                  <TableRow key={i}>
                    <TableCell className="font-mono text-xs">{e.template_name}</TableCell>
                    <TableCell className="text-xs">{e.recipient_email}</TableCell>
                    <TableCell>
                      <Badge variant={e.status === 'sent' || e.status === 'pending' ? 'secondary' : 'destructive'}>
                        {e.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(e.created_at).toLocaleString('nl-BE')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-sm text-muted-foreground">Geen e-mails.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
