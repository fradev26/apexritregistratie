import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertTriangle, CreditCard, FileText, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthContext } from '@/contexts/AuthContext';
import { toast } from 'sonner';

type Provider = 'stripe' | 'billit';

export function BillingProviderTab() {
  const { user } = useAuthContext();
  const [provider, setProvider] = useState<Provider>('stripe');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void supabase
      .from('site_settings')
      .select('value, updated_at')
      .eq('key', 'billing_provider')
      .maybeSingle()
      .then(({ data }) => {
        const v = (data?.value as { provider?: string } | null)?.provider;
        setProvider(v === 'billit' ? 'billit' : 'stripe');
        setLoading(false);
      });
  }, []);

  const handleToggle = async (checked: boolean) => {
    const next: Provider = checked ? 'billit' : 'stripe';
    setSaving(true);
    const { error } = await supabase
      .from('site_settings')
      .upsert(
        {
          key: 'billing_provider',
          value: { provider: next },
          updated_by: user?.id ?? null,
        },
        { onConflict: 'key' },
      );
    setSaving(false);
    if (error) {
      toast.error(`Kon instelling niet opslaan: ${error.message}`);
      return;
    }
    setProvider(next);
    toast.success(
      next === 'billit'
        ? 'Billit is nu de actieve facturatieprovider. Stripe checkout is uitgeschakeld voor nieuwe klanten.'
        : 'Stripe is nu de actieve facturatieprovider. Billit-dispatch staat uit.',
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  const billitActive = provider === 'billit';

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Facturatieprovider
          </CardTitle>
          <CardDescription>
            Kies welke provider verantwoordelijk is voor checkout, abonnementen en facturatie van nieuwe klanten.
            Bestaande Stripe-abonnementen lopen door, ongeacht deze instelling.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between rounded-lg border p-4">
            <div className="space-y-1">
              <Label htmlFor="provider-toggle" className="text-base font-medium">
                {billitActive ? 'Billit actief' : 'Stripe actief'}
              </Label>
              <p className="text-sm text-muted-foreground">
                {billitActive
                  ? 'Stripe checkout, trial-flow en Stripe-webhook-dispatch zijn uitgeschakeld voor nieuwe klanten.'
                  : 'Billit-dispatch en Peppol-verzending zijn uitgeschakeld.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <CreditCard className={`h-4 w-4 ${billitActive ? 'text-muted-foreground' : 'text-primary'}`} />
              <Switch
                id="provider-toggle"
                checked={billitActive}
                disabled={saving}
                onCheckedChange={handleToggle}
              />
              <FileText className={`h-4 w-4 ${billitActive ? 'text-primary' : 'text-muted-foreground'}`} />
            </div>
          </div>

          {billitActive && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Billit-modus: Stripe staat uit voor nieuwe klanten</AlertTitle>
              <AlertDescription>
                Nieuwe klanten kunnen geen trial-checkout starten zolang Billit actief is. Zorg dat de Billit-onboarding-flow
                volledig getest en productie-klaar is voor je deze modus laat staan.
              </AlertDescription>
            </Alert>
          )}

          <div className="grid gap-3 text-sm md:grid-cols-2">
            <div className="rounded-lg border p-3">
              <div className="flex items-center gap-2 font-medium">
                <CreditCard className="h-4 w-4" /> Stripe-modus
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
                <li><code>create-trial-checkout</code> actief</li>
                <li>Stripe-webhook stuurt géén Billit-dispatch</li>
                <li>Klanten ontvangen Stripe-factuur per e-mail</li>
              </ul>
            </div>
            <div className="rounded-lg border p-3">
              <div className="flex items-center gap-2 font-medium">
                <FileText className="h-4 w-4" /> Billit-modus
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
                <li><code>create-trial-checkout</code> geeft 503</li>
                <li>Stripe-webhook triggert Billit-Peppol-dispatch</li>
                <li>Admin-knop “Verzend naar Billit” actief</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
