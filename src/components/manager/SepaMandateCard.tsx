import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle2, ShieldCheck, CreditCard } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { formatIban, isValidIban, maskIban, normalizeIban, SEPA_COUNTRIES } from '@/lib/iban';

interface MandateRow {
  id: string;
  status: 'pending_activation' | 'active' | 'revoked' | 'failed';
  mandate_reference: string;
  iban: string;
  account_holder_name: string;
  account_country: string;
  signed_at: string | null;
}

interface Props {
  companyId: string;
  defaultCompanyName?: string | null;
  source?: 'apex_onboarding_ui' | 'apex_settings_ui';
  onActivated?: () => void;
}

export function SepaMandateCard({ companyId, defaultCompanyName, source = 'apex_settings_ui', onActivated }: Props) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [mandate, setMandate] = useState<MandateRow | null>(null);
  const [mode, setMode] = useState<'manual' | 'sepa'>('manual');
  const [iban, setIban] = useState('');
  const [holder, setHolder] = useState(defaultCompanyName ?? '');
  const [country, setCountry] = useState('BE');
  const [consent1, setConsent1] = useState(false);
  const [consent2, setConsent2] = useState(false);
  const [consent3, setConsent3] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [prefix, setPrefix] = useState('');
  const [prefixSaved, setPrefixSaved] = useState('');
  const [savingPrefix, setSavingPrefix] = useState(false);

  const countries = useMemo(() => Array.from(SEPA_COUNTRIES).sort(), []);
  const PREFIX_REGEX = /^[A-Z0-9]([A-Z0-9-]{0,26})$/;
  const prefixValid = PREFIX_REGEX.test(prefix);
  const prefixDirty = prefix !== prefixSaved;
  const nextCounter = 1; // preview placeholder before activation
  const previewReference = prefixValid
    ? `${prefix}-${String(nextCounter).padStart(6, '0')}`
    : '';

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const [mandateRes, companyRes] = await Promise.all([
        supabase
          .from('sepa_mandates')
          .select('id, status, mandate_reference, iban, account_holder_name, account_country, signed_at')
          .eq('company_id', companyId)
          .eq('status', 'active')
          .maybeSingle(),
        supabase
          .from('companies')
          .select('sepa_mandate_ref_prefix')
          .eq('id', companyId)
          .maybeSingle(),
      ]);
      if (!active) return;
      setMandate((mandateRes.data as MandateRow | null) ?? null);
      const p = (companyRes.data?.sepa_mandate_ref_prefix ?? '') as string;
      setPrefix(p);
      setPrefixSaved(p);
      setLoading(false);
    })();
    return () => { active = false; };
  }, [companyId]);

  const handleSavePrefix = async () => {
    if (!prefixValid) {
      toast.error(t('manager.sepaMandate.reference.errors.prefixInvalid'));
      return;
    }
    setSavingPrefix(true);
    try {
      // Beschermd veld: enkel via de servercontrole
      const { error } = await (supabase.rpc as any)('set_sepa_mandate_ref_prefix', {
        p_company_id: companyId,
        p_prefix: prefix,
      });
      if (error) throw error;
      setPrefixSaved(prefix);
      toast.success(t('manager.sepaMandate.reference.savedToast'));
    } catch {
      toast.error(t('manager.sepaMandate.errors.generic'));
    } finally {
      setSavingPrefix(false);
    }
  };

  const canSubmit =
    !submitting &&
    !!prefixSaved &&
    isValidIban(iban) &&
    holder.trim().length >= 2 &&
    SEPA_COUNTRIES.has(country) &&
    consent1 && consent2 && consent3;

  const handleSubmit = async () => {
    if (!prefixSaved) { toast.error(t('manager.sepaMandate.reference.errors.prefixRequired')); return; }
    if (!isValidIban(iban)) { toast.error(t('manager.sepaMandate.errors.invalidIban')); return; }
    if (holder.trim().length < 2) { toast.error(t('manager.sepaMandate.errors.holderRequired')); return; }
    if (!consent1 || !consent2 || !consent3) { toast.error(t('manager.sepaMandate.errors.consentRequired')); return; }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-sepa-mandate', {
        body: {
          company_id: companyId,
          iban: normalizeIban(iban),
          account_holder_name: holder.trim(),
          account_country: country,
          accept_terms: true,
          source,
        },
      });
      if (error) throw error;
      const result = data as { ok: boolean; mandate: MandateRow };
      if (!result?.ok) throw new Error('activation_failed');
      toast.success(t('manager.sepaMandate.successToast'));
      setMandate(result.mandate);
      onActivated?.();
    } catch {
      toast.error(t('manager.sepaMandate.errors.generic'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async () => {
    if (!mandate) return;
    setRevoking(true);
    try {
      const { error } = await supabase.functions.invoke('revoke-sepa-mandate', {
        body: { mandate_id: mandate.id },
      });
      if (error) throw error;
      toast.success(t('manager.sepaMandate.revokedToast'));
      setMandate(null);
      setMode('manual');
      setIban(''); setHolder(defaultCompanyName ?? ''); setConsent1(false); setConsent2(false); setConsent3(false);
    } catch {
      toast.error(t('manager.sepaMandate.errors.generic'));
    } finally {
      setRevoking(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="h-5 w-5" />
          {t('manager.sepaMandate.title')}
          {mandate && <Badge variant="secondary" className="ml-2">{t('manager.sepaMandate.activeTitle')}</Badge>}
        </CardTitle>
        <CardDescription>{t('manager.sepaMandate.intro')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {loading ? (
          <p className="text-muted-foreground text-sm">…</p>
        ) : mandate ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-4 rounded-lg bg-primary/5 border border-primary/20">
              <CheckCircle2 className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="font-medium">{t('manager.sepaMandate.activeTitle')}</p>
                <p className="text-sm text-muted-foreground">{t('manager.sepaMandate.activeDesc')}</p>
              </div>
            </div>
            <div className="grid gap-2 text-sm">
              <div className="flex justify-between border-b py-2">
                <span className="text-muted-foreground">IBAN</span>
                <span className="font-mono">{maskIban(mandate.iban)}</span>
              </div>
              <div className="flex justify-between border-b py-2">
                <span className="text-muted-foreground">{t('manager.sepaMandate.holder')}</span>
                <span>{mandate.account_holder_name}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-muted-foreground">{t('manager.sepaMandate.mandateRef')}</span>
                <span className="font-mono text-xs">{mandate.mandate_reference}</span>
              </div>
            </div>
            {prefixSaved && (
              <p className="text-xs text-muted-foreground">
                {t('manager.sepaMandate.reference.referenceLockedHint', { prefix: prefixSaved })}
              </p>
            )}

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline">{t('manager.sepaMandate.revoke')}</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t('manager.sepaMandate.revokeConfirmTitle')}</AlertDialogTitle>
                  <AlertDialogDescription>{t('manager.sepaMandate.revokeConfirmDesc')}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
                  <AlertDialogAction onClick={handleRevoke} disabled={revoking}>
                    {t('manager.sepaMandate.revokeConfirm')}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        ) : (
          <>
            <RadioGroup value={mode} onValueChange={(v) => setMode(v as 'manual' | 'sepa')} className="space-y-2">
              <Label className="flex items-start gap-3 p-3 border rounded-lg cursor-pointer hover:bg-muted/50">
                <RadioGroupItem value="manual" className="mt-0.5" />
                <span className="text-sm">{t('manager.sepaMandate.modeManual')}</span>
              </Label>
              <Label className="flex items-start gap-3 p-3 border rounded-lg cursor-pointer hover:bg-muted/50">
                <RadioGroupItem value="sepa" className="mt-0.5" />
                <span className="text-sm font-medium">{t('manager.sepaMandate.modeSepa')}</span>
              </Label>
            </RadioGroup>

            {mode === 'manual' && (
              <div className="rounded-lg border border-dashed bg-muted/30 p-3 text-sm text-muted-foreground">
                {t('manager.sepaMandate.switchToSepaHint')}
              </div>
            )}

            {mode === 'sepa' && (
              <div className="space-y-4 pt-2">
                <div className="space-y-2 p-3 rounded-lg border bg-muted/30">
                  <Label htmlFor="sepa-prefix" className="font-medium">
                    {t('manager.sepaMandate.reference.prefixLabel')}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {t('manager.sepaMandate.reference.prefixHelp')}
                  </p>
                  <div className="flex gap-2">
                    <Input
                      id="sepa-prefix"
                      value={prefix}
                      onChange={(e) => setPrefix(e.target.value.toUpperCase().replace(/\s+/g, '-').replace(/[^A-Z0-9-]/g, ''))}
                      placeholder={t('manager.sepaMandate.reference.prefixPlaceholder')}
                      className="font-mono"
                      maxLength={27}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleSavePrefix}
                      disabled={!prefixDirty || !prefixValid || savingPrefix}
                    >
                      {t('common.save')}
                    </Button>
                  </div>
                  {prefix && !prefixValid && (
                    <p className="text-xs text-destructive">
                      {t('manager.sepaMandate.reference.errors.prefixInvalid')}
                    </p>
                  )}
                  {previewReference && (
                    <p className="text-xs text-muted-foreground">
                      {t('manager.sepaMandate.reference.previewLabel')}:{' '}
                      <span className="font-mono">{previewReference}</span>
                    </p>
                  )}
                </div>


                <div className="space-y-2">
                  <Label htmlFor="sepa-iban">{t('manager.sepaMandate.iban')}</Label>
                  <Input
                    id="sepa-iban"
                    value={iban}
                    onChange={(e) => setIban(formatIban(e.target.value))}
                    placeholder={t('manager.sepaMandate.ibanPlaceholder')}
                    autoComplete="off"
                    className="font-mono"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sepa-holder">{t('manager.sepaMandate.holder')}</Label>
                  <Input id="sepa-holder" value={holder} onChange={(e) => setHolder(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sepa-country">{t('manager.sepaMandate.country')}</Label>
                  <Select value={country} onValueChange={setCountry}>
                    <SelectTrigger id="sepa-country"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {countries.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-3 pt-2">
                  <label className="flex items-start gap-2 text-sm">
                    <Checkbox checked={consent1} onCheckedChange={(v) => setConsent1(v === true)} className="mt-0.5" />
                    <span>{t('manager.sepaMandate.consent1')}</span>
                  </label>
                  <label className="flex items-start gap-2 text-sm">
                    <Checkbox checked={consent2} onCheckedChange={(v) => setConsent2(v === true)} className="mt-0.5" />
                    <span>{t('manager.sepaMandate.consent2')}</span>
                  </label>
                  <label className="flex items-start gap-2 text-sm">
                    <Checkbox checked={consent3} onCheckedChange={(v) => setConsent3(v === true)} className="mt-0.5" />
                    <span>{t('manager.sepaMandate.consent3')}</span>
                  </label>
                </div>

                <Button onClick={handleSubmit} disabled={!canSubmit} className="w-full sm:w-auto">
                  <ShieldCheck className="h-4 w-4 mr-2" />
                  {submitting ? t('manager.sepaMandate.submitting') : t('manager.sepaMandate.submit')}
                </Button>

                <div className="rounded-lg border bg-muted/30 p-3 text-sm space-y-1">
                  <p className="font-medium">{t('manager.sepaMandate.afterTitle')}</p>
                  <ul className="list-disc pl-5 text-muted-foreground space-y-0.5">
                    <li>{t('manager.sepaMandate.after1')}</li>
                    <li>{t('manager.sepaMandate.after2')}</li>
                    <li>{t('manager.sepaMandate.after3')}</li>
                  </ul>
                </div>

                <p className="text-xs text-muted-foreground">{t('manager.sepaMandate.legalDisclaimer')}</p>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
