import { useEffect, useState } from 'react';
import { MessageSquareWarning, ArrowRight } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { hasComplaintAuthority } from '@/lib/rideDocuments';
import { COMPLAINT_CARD_ID, COMPLAINT_UPDATED_EVENT } from './ComplaintSettingsCard';

interface Props {
  companyId?: string | null;
  onNavigate?: (view: string) => void;
}

/**
 * Melding zolang de klachtvermelding voor het vervoersbewijs (art. 35, §1, 12° Besluit IBP) onvolledig is.
 * Alleen voor bedrijven met een exploitatievergunning: tijdens de vergunningsaanvraag is ze niet nodig.
 */
export function MissingComplaintBanner({ companyId, onNavigate }: Props) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!companyId || companyId === 'DEV_MODE') return;
    let active = true;
    const check = async () => {
      const { data } = await supabase
        .from('companies')
        .select('is_demo, exploitatievergunning_nummer, licensing_municipality, licensing_municipality_phone, complaint_phone')
        .eq('id', companyId)
        .maybeSingle();
      if (!active) return;
      setShow(Boolean(data && !data.is_demo && data.exploitatievergunning_nummer?.trim() && !hasComplaintAuthority(data)));
    };
    check();
    window.addEventListener(COMPLAINT_UPDATED_EVENT, check);
    return () => { active = false; window.removeEventListener(COMPLAINT_UPDATED_EVENT, check); };
  }, [companyId]);

  if (!show) return null;

  const goToSettings = () => {
    onNavigate?.('settings');
    setTimeout(() => document.getElementById(COMPLAINT_CARD_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
  };

  return (
    <Alert className="border-amber-500/50 bg-amber-500/5">
      <MessageSquareWarning className="h-4 w-4 text-amber-600" />
      <AlertTitle>Klachtgegevens ontbreken op uw vervoersbewijzen</AlertTitle>
      <AlertDescription className="flex items-center justify-between gap-3 flex-wrap">
        <span>Een vervoersbewijs moet onder "Klachten" de vergunningverlenende gemeente en het klachtenorgaan vermelden. Vul ze één keer in.</span>
        <Button size="sm" onClick={goToSettings}>
          Nu invullen <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
        </Button>
      </AlertDescription>
    </Alert>
  );
}
