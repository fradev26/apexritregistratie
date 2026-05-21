import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { FileText, FileSpreadsheet, CheckCircle2, Loader2, ShieldCheck, AlertCircle } from 'lucide-react';
import { downloadVervoersbewijs, downloadRittenstaat } from '@/lib/rideDocuments';

interface PermitSubmissionGateProps {
  companyId: string;
  onSubmitted: () => void;
}

interface CompanyInfo {
  name: string;
  kbo_number: string;
  btw_number: string | null;
  contact_email: string;
  contact_phone: string | null;
}

export function PermitSubmissionGate({ companyId, onSubmitted }: PermitSubmissionGateProps) {
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo | null>(null);
  const [testRides, setTestRides] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloadedVB, setDownloadedVB] = useState(false);
  const [downloadedRS, setDownloadedRS] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [{ data: company }, { data: rides }] = await Promise.all([
        supabase
          .from('companies')
          .select('name, kbo_number, btw_number, contact_email, contact_phone')
          .eq('id', companyId)
          .maybeSingle(),
        supabase
          .from('rides')
          .select('*, drivers(name, bestuurderspasnummer), vehicles(nummerplaat)')
          .eq('company_id', companyId)
          .eq('chiron_status', 'aankomst')
          .or('is_error.eq.false,is_error.is.null')
          .like('ritnummer', 'TEST-%')
          .order('end_time', { ascending: false })
          .limit(10),
      ]);
      if (cancelled) return;
      if (company) setCompanyInfo(company as CompanyInfo);
      if (rides) setTestRides(rides);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [companyId]);

  const latest = testRides[0];

  const handleDownloadVB = () => {
    if (!companyInfo || !latest) return;
    const driver = latest.drivers as any;
    const vehicle = latest.vehicles as any;
    downloadVervoersbewijs(companyInfo, {
      ritnummer: latest.ritnummer,
      start_time: latest.start_time,
      end_time: latest.end_time,
      start_lat: latest.start_lat,
      start_lng: latest.start_lng,
      end_lat: latest.end_lat,
      end_lng: latest.end_lng,
      driver_name: driver?.name || 'Testchauffeur',
      vehicle_nummerplaat: vehicle?.nummerplaat || 'TEST-001',
      bestuurderspasnummer: driver?.bestuurderspasnummer || 'N/A',
      afstand_km: latest.afstand_km,
      price_eur: latest.price_eur,
    });
    setDownloadedVB(true);
    toast.success('Vervoersbewijs gedownload');
  };

  const handleDownloadRS = () => {
    if (!companyInfo || testRides.length === 0) return;
    const first = testRides[0];
    const driverName = (first.drivers as any)?.name || 'Testchauffeur';
    const plate = (first.vehicles as any)?.nummerplaat || 'TEST-001';
    const mapped = testRides.map((r: any) => ({
      ritnummer: r.ritnummer,
      start_time: r.start_time,
      end_time: r.end_time,
      start_lat: r.start_lat,
      start_lng: r.start_lng,
      end_lat: r.end_lat,
      end_lng: r.end_lng,
      driver_name: (r.drivers as any)?.name || driverName,
      vehicle_nummerplaat: (r.vehicles as any)?.nummerplaat || plate,
    }));
    const endDate = new Date(first.end_time);
    const dienstnummer = `T-${endDate.getFullYear()}${String(endDate.getMonth() + 1).padStart(2, '0')}${String(endDate.getDate()).padStart(2, '0')}`;
    downloadRittenstaat(companyInfo, mapped, dienstnummer, driverName, plate);
    setDownloadedRS(true);
    toast.success('Rittenstaat gedownload');
  };

  const handleConfirm = async () => {
    setSaving(true);
    const { error } = await supabase
      .from('companies')
      .update({ permit_documents_submitted_at: new Date().toISOString() } as any)
      .eq('id', companyId);
    setSaving(false);
    if (error) {
      toast.error('Bevestiging niet opgeslagen. Probeer opnieuw.');
      return;
    }
    toast.success('Vergunningsaanvraag bevestigd. U kunt nu productie activeren.');
    onSubmitted();
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  const hasRides = testRides.length > 0;

  return (
    <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/20">
      <CardHeader>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-amber-600" />
          <CardTitle className="text-lg">Vergunningsaanvraag indienen</CardTitle>
        </div>
        <CardDescription>
          Download de onderstaande documenten en dien ze in bij MOW Vlaanderen voor uw
          Chiron-vergunning. Pas daarna kunt u productie activeren.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!hasRides && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Geen testritten gevonden</AlertTitle>
            <AlertDescription>
              Voltooi eerst de Chiron-testfase. De documenten worden gegenereerd op basis van uw
              testritten.
            </AlertDescription>
          </Alert>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Button
            variant="outline"
            className="justify-start gap-2 h-auto py-3"
            disabled={!hasRides}
            onClick={handleDownloadVB}
          >
            <FileText className="h-5 w-5 text-primary" />
            <div className="text-left">
              <div className="font-medium flex items-center gap-2">
                Vervoersbewijs
                {downloadedVB && <CheckCircle2 className="h-4 w-4 text-green-600" />}
              </div>
              <div className="text-xs text-muted-foreground">
                {hasRides ? `Testrit: ${latest?.ritnummer}` : 'Geen testritten'}
              </div>
            </div>
          </Button>
          <Button
            variant="outline"
            className="justify-start gap-2 h-auto py-3"
            disabled={!hasRides}
            onClick={handleDownloadRS}
          >
            <FileSpreadsheet className="h-5 w-5 text-primary" />
            <div className="text-left">
              <div className="font-medium flex items-center gap-2">
                Rittenstaat
                {downloadedRS && <CheckCircle2 className="h-4 w-4 text-green-600" />}
              </div>
              <div className="text-xs text-muted-foreground">
                {hasRides ? `${testRides.length} testritten` : 'Geen testritten'}
              </div>
            </div>
          </Button>
        </div>

        <div className="rounded-lg border bg-background p-4 space-y-3">
          <label className="flex items-start gap-3 cursor-pointer">
            <Checkbox
              checked={confirmed}
              onCheckedChange={(c) => setConfirmed(c === true)}
              className="mt-0.5"
            />
            <span className="text-sm">
              Ik bevestig dat ik de documenten heb ingediend bij{' '}
              <strong>MOW Vlaanderen</strong> voor mijn vergunningsaanvraag.
            </span>
          </label>
          <Button
            onClick={handleConfirm}
            disabled={!confirmed || saving || !hasRides}
            className="gap-2"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Opslaan...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Bevestig indiening
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
