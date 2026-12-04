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

type CompanyPatch = Pick<CompanyDocumentInfo, 'complaint_authority' | 'complaint_phone' | 'exploitatievergunning_nummer'>;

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
  const [licence, setLicence] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAuthority(company.complaint_authority ?? '');
    setPhone(company.complaint_phone ?? '');
    setLicence(company.exploitatievergunning_nummer ?? '');
  }, [open, company]);

  const askComplaint = fields.includes('klachteninstantie');
  const askLicence = fields.includes('vergunningsnummer');
  const complete =
    (!askComplaint || (authority.trim() !== '' && phone.trim() !== '')) &&
    (!askLicence || licence.trim() !== '');

  const handleSave = async () => {
    if (!complete) return;
    const patch: CompanyPatch = {};
    if (askComplaint) {
      patch.complaint_authority = authority.trim();
      patch.complaint_phone = phone.trim();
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
              ? 'Op het vervoersbewijs staat waar klanten een klacht kunnen indienen. Vul de klachteninstantie en het telefoonnummer in; dit wordt bewaard bij uw Bedrijf-instellingen.'
              : 'Vul de ontbrekende gegevens in; dit wordt bewaard bij uw Bedrijf-instellingen.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {askComplaint && (
            <>
              <div className="space-y-2">
                <Label htmlFor="doc-complaint-authority">Klachteninstantie</Label>
                <Input id="doc-complaint-authority" value={authority} onChange={(e) => setAuthority(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="doc-complaint-phone">Telefoon klachteninstantie</Label>
                <Input id="doc-complaint-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
            </>
          )}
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
