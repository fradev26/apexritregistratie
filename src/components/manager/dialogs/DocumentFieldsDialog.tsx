import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import type { CompanyDocumentInfo } from '@/lib/rideDocuments';

/** Velden die de manager hier zelf kan aanvullen (kolom-GRANT op companies). */
export type DocumentField = 'klachteninstantie' | 'vergunningsnummer';

type CompanyPatch = Pick<CompanyDocumentInfo, 'complaint_authority' | 'complaint_phone' | 'licensing_municipality' | 'licensing_municipality_phone' | 'complaint_intermediary' | 'exploitatievergunning_nummer'>;

interface DocumentFieldsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyId: string;
  company: CompanyDocumentInfo;
  fields: DocumentField[];
  documentLabel: string;
  /** Toon "Downloaden zonder" — alleen waar het veld niet verplicht is (vergunningsaanvraag). */
  allowSkip?: boolean;
  onSaved: (patch: CompanyPatch) => void;
  onSkip?: () => void;
}

export function DocumentFieldsDialog({
  open,
  onOpenChange,
  companyId,
  company,
  fields,
  documentLabel,
  allowSkip = false,
  onSaved,
  onSkip,
}: DocumentFieldsDialogProps) {
  const [authority, setAuthority] = useState('');
  const [phone, setPhone] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [municipalityPhone, setMunicipalityPhone] = useState('');
  const [intermediary, setIntermediary] = useState('');
  const [licence, setLicence] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAuthority(company.complaint_authority ?? '');
    setPhone(company.complaint_phone ?? '');
    setMunicipality(company.licensing_municipality ?? '');
    setMunicipalityPhone(company.licensing_municipality_phone ?? '');
    setIntermediary(company.complaint_intermediary ?? '');
    setLicence(company.exploitatievergunning_nummer ?? '');
  }, [open, company]);

  const askComplaint = fields.includes('klachteninstantie');
  const askLicence = fields.includes('vergunningsnummer');
  const complete =
    (!askComplaint || [authority, phone, municipality, municipalityPhone].every((v) => v.trim() !== '')) &&
    (!askLicence || licence.trim() !== '');

  const handleSave = async () => {
    if (!complete) return;
    const patch: CompanyPatch = {};
    if (askComplaint) {
      patch.complaint_authority = authority.trim();
      patch.complaint_phone = phone.trim();
      patch.licensing_municipality = municipality.trim();
      patch.licensing_municipality_phone = municipalityPhone.trim();
      patch.complaint_intermediary = intermediary.trim() || null;
    }
    if (askLicence) patch.exploitatievergunning_nummer = licence.trim();

    setSaving(true);
    try {
      if (companyId !== 'DEV_MODE') {
        const { error } = await supabase.from('companies').update(patch).eq('id', companyId);
        if (error) throw error;
      }
      toast.success('Bedrijfsgegevens opgeslagen');
      onOpenChange(false);
      onSaved(patch);
    } catch {
      toast.error('Opslaan mislukt. Probeer opnieuw of vul het aan bij Bedrijf-instellingen.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Gegevens voor {documentLabel}</DialogTitle>
          <DialogDescription>
            {askComplaint
              ? 'Op het vervoersbewijs moet onder "Klachten" de vergunningverlenende gemeente en het klachtenorgaan staan (en de tussenpersoon, als u er een gebruikt). Dit wordt bewaard bij uw Bedrijf-instellingen.'
              : 'Vul de ontbrekende gegevens in; dit wordt bewaard bij uw Bedrijf-instellingen.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {askComplaint && <ComplaintFields
            values={{ municipality, municipalityPhone, authority, phone, intermediary }}
            onChange={{ setMunicipality, setMunicipalityPhone, setAuthority, setPhone, setIntermediary }}
          />}
          {askLicence && (
            <div className="space-y-2">
              <Label htmlFor="doc-licence">Exploitatievergunningsnummer</Label>
              <Input id="doc-licence" value={licence} onChange={(e) => setLicence(e.target.value)} />
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          {allowSkip && onSkip && (
            <Button
              variant="outline"
              disabled={saving}
              onClick={() => {
                onOpenChange(false);
                onSkip();
              }}
            >
              Downloaden zonder
            </Button>
          )}
          <Button onClick={handleSave} disabled={!complete || saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Opslaan &amp; downloaden
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ComplaintValues { municipality: string; municipalityPhone: string; authority: string; phone: string; intermediary: string }
interface ComplaintSetters {
  setMunicipality: (v: string) => void; setMunicipalityPhone: (v: string) => void;
  setAuthority: (v: string) => void; setPhone: (v: string) => void; setIntermediary: (v: string) => void;
}

/** Klachtvermelding op het vervoerbewijs (art. 35, §1, 12° Besluit IBP). Ook gebruikt in Bedrijf-instellingen. */
export function ComplaintFields({ values, onChange, idPrefix = 'doc' }: { values: ComplaintValues; onChange: ComplaintSetters; idPrefix?: string }) {
  const field = (id: string, label: string, value: string, set: (v: string) => void, type = 'text', required = true) => (
    <div className="space-y-2">
      <Label htmlFor={`${idPrefix}-${id}`}>{label}{required ? ' *' : ''}</Label>
      <Input id={`${idPrefix}-${id}`} type={type} value={value} onChange={(e) => set(e.target.value)} />
    </div>
  );
  return (
    <>
      {field('licensing-municipality', 'Vergunningverlenende gemeente', values.municipality, onChange.setMunicipality)}
      {field('licensing-municipality-phone', 'Telefoon gemeente', values.municipalityPhone, onChange.setMunicipalityPhone, 'tel')}
      {field('complaint-authority', 'Klachtenorgaan', values.authority, onChange.setAuthority)}
      {field('complaint-phone', 'Telefoon klachtenorgaan', values.phone, onChange.setPhone, 'tel')}
      {field('complaint-intermediary', 'Tussenpersoon (naam en contactgegevens, alleen indien van toepassing)', values.intermediary, onChange.setIntermediary, 'text', false)}
    </>
  );
}
