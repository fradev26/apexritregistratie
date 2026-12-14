import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageSquareWarning, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { ComplaintFields } from '@/components/manager/dialogs/DocumentFieldsDialog';

export interface ComplaintFormValues {
  municipality: string;
  municipalityPhone: string;
  phone: string;
  intermediary: string;
}

const EMPTY: ComplaintFormValues = { municipality: '', municipalityPhone: '', phone: '', intermediary: '' };

/** Event zodat de dashboardmelding meteen verdwijnt na opslaan. */
export const COMPLAINT_UPDATED_EVENT = 'apex:complaint-details-updated';
export const COMPLAINT_CARD_ID = 'klachtgegevens';

/** Verplichte velden: allemaal ingevuld, of allemaal leeg (= klachtvermelding wissen). */
export function complaintFormState(v: ComplaintFormValues): 'complete' | 'empty' | 'incomplete' {
  const required = [v.municipality, v.municipalityPhone, v.phone].map((s) => s.trim());
  if (required.every((s) => s !== '')) return 'complete';
  if (required.every((s) => s === '') && v.intermediary.trim() === '') return 'empty';
  return 'incomplete';
}

export function toComplaintPatch(v: ComplaintFormValues) {
  const clean = (s: string) => s.trim() || null;
  return {
    licensing_municipality: clean(v.municipality),
    licensing_municipality_phone: clean(v.municipalityPhone),
    complaint_phone: clean(v.phone),
    complaint_intermediary: clean(v.intermediary),
  };
}

/** Klachtvermelding op het vervoersbewijs (art. 35, §1, 12° Besluit IBP), wijzigbaar in Instellingen. */
export function ComplaintSettingsCard({ companyId }: { companyId: string }) {
  const { t } = useTranslation();
  const isDevMode = companyId === 'DEV_MODE';
  const [values, setValues] = useState<ComplaintFormValues>(EMPTY);
  const [saved, setSaved] = useState<ComplaintFormValues>(EMPTY);
  const [loading, setLoading] = useState(!isDevMode);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isDevMode) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from('companies')
        .select('licensing_municipality, licensing_municipality_phone, complaint_phone, complaint_intermediary')
        .eq('id', companyId)
        .maybeSingle();
      if (cancelled) return;
      if (error) toast.error(t('manager.company.loadError'));
      if (data) {
        const loaded: ComplaintFormValues = {
          municipality: data.licensing_municipality ?? '',
          municipalityPhone: data.licensing_municipality_phone ?? '',
          phone: data.complaint_phone ?? '',
          intermediary: data.complaint_intermediary ?? '',
        };
        setValues(loaded);
        setSaved(loaded);
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [companyId, isDevMode, t]);

  const state = complaintFormState(values);
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);
  const savedComplete = complaintFormState(saved) === 'complete';

  const handleSave = async () => {
    if (state === 'incomplete') {
      toast.error('Vul gemeente, telefoon gemeente en telefoon klachtenorgaan allemaal in (of maak ze allemaal leeg).');
      return;
    }
    if (isDevMode) {
      setSaved(values);
      toast.success(t('manager.company.saved'));
      return;
    }
    setSaving(true);
    const { error } = await supabase.from('companies').update(toComplaintPatch(values)).eq('id', companyId);
    setSaving(false);
    if (error) {
      toast.error(t('manager.company.saveError'));
      return;
    }
    setSaved(values);
    window.dispatchEvent(new Event(COMPLAINT_UPDATED_EVENT));
    toast.success(t('manager.company.saved'));
  };

  const set = (key: keyof ComplaintFormValues) => (v: string) => setValues((prev) => ({ ...prev, [key]: v }));

  return (
    <Card id={COMPLAINT_CARD_ID} className="scroll-mt-20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageSquareWarning className="h-5 w-5" />
          Klachten op het vervoersbewijs
          {!loading && !savedComplete && <Badge variant="outline" className="ml-2">Niet ingevuld</Badge>}
        </CardTitle>
        <CardDescription>
          Deze gegevens staan onder "Klachten" op elk vervoersbewijs voor uw klanten (verplicht zodra u een vergunning heeft).
          Niet nodig voor de documenten van de vergunningsaanvraag.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <p className="text-muted-foreground">{t('common.loading')}</p>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <ComplaintFields
                idPrefix="settings"
                values={values}
                onChange={{
                  setMunicipality: set('municipality'),
                  setMunicipalityPhone: set('municipalityPhone'),
                  setPhone: set('phone'),
                  setIntermediary: set('intermediary'),
                }}
              />
            </div>
            {state === 'incomplete' && (
              <p className="text-xs text-destructive">
                Vul alle velden met * in. Laat alles leeg als u de klachtvermelding wilt wissen.
              </p>
            )}
            <Button onClick={handleSave} disabled={saving || !dirty || state === 'incomplete'}>
              <Save className="h-4 w-4 mr-1" />
              {saving ? t('common.saving') : t('common.save')}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
