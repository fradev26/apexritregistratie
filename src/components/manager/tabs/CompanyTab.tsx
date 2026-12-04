import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { ComplaintFields } from '../dialogs/DocumentFieldsDialog';
import { toast } from 'sonner';
import { OnboardingStepCard } from '../OnboardingStepCard';
import { Save, Building2 } from 'lucide-react';
import { OnboardingStep } from '@/hooks/useOnboardingProgress';

interface CompanyTabProps {
  companyId: string;
  onStepComplete?: () => void;
  onNextStep?: () => void;
  showOnboardingCard?: boolean;
  step?: OnboardingStep;
}

interface Company {
  id: string;
  name: string;
  btw_number: string | null;
  kbo_number: string;
  contact_email: string;
  contact_phone: string | null;
  status: string;
  exploitatievergunning_nummer: string | null;
  vat_rate_passenger: number;
  complaint_authority: string | null;
  complaint_phone: string | null;
  licensing_municipality: string | null;
  licensing_municipality_phone: string | null;
  complaint_intermediary: string | null;
}

// Mock company for dev mode
const MOCK_COMPANY: Company = {
  id: 'DEV_MODE',
  name: 'Demo Taxi Co',
  btw_number: 'BE0123456789',
  kbo_number: '0123.456.789',
  contact_email: 'info@demotaxi.be',
  contact_phone: '+32 123 45 67 89',
  status: 'active',
  exploitatievergunning_nummer: 'EV-2024-001234',
  vat_rate_passenger: 6,
  complaint_authority: 'Demo klachtenloket',
  complaint_phone: '+32 2 000 00 00',
  licensing_municipality: 'Gemeente Demo',
  licensing_municipality_phone: '+32 2 000 00 01',
  complaint_intermediary: null,
};

export function CompanyTab({ companyId, onStepComplete, onNextStep, showOnboardingCard, step }: CompanyTabProps) {
  const { t } = useTranslation();
  const isDevMode = companyId === 'DEV_MODE';
  const [company, setCompany] = useState<Company | null>(isDevMode ? MOCK_COMPANY : null);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isDevMode) {
      fetchData();
    }
  }, [companyId, isDevMode]);

  const fetchData = async () => {
    const { data, error } = await supabase
      .from('companies')
      .select('*')
      .eq('id', companyId)
      .maybeSingle();

    if (error) {
      toast.error(t('manager.company.loadError'));
    } else {
      setCompany(data);
    }
    setIsLoading(false);
  };

  const handleSave = async () => {
    if (!company) return;

    if (isDevMode) {
      toast.success(t('manager.company.saved'));
      return;
    }

    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('companies')
        .update({
          name: company.name,
          btw_number: company.btw_number,
          contact_email: company.contact_email,
          contact_phone: company.contact_phone,
          exploitatievergunning_nummer: company.exploitatievergunning_nummer,
          vat_rate_passenger: company.vat_rate_passenger,
          complaint_authority: company.complaint_authority,
          complaint_phone: company.complaint_phone,
          licensing_municipality: company.licensing_municipality?.trim() || null,
          licensing_municipality_phone: company.licensing_municipality_phone?.trim() || null,
          complaint_intermediary: company.complaint_intermediary?.trim() || null,
        })
        .eq('id', companyId);

      if (error) throw error;
      toast.success(t('manager.company.saved'));
      onStepComplete?.();
    } catch (error) {
      toast.error(t('manager.company.saveError'));
    } finally {
      setIsSaving(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500/20 text-green-500';
      case 'pending_validation': return 'bg-yellow-500/20 text-yellow-500';
      case 'suspended': return 'bg-red-500/20 text-red-500';
      default: return 'bg-gray-500/20 text-gray-500';
    }
  };

  if (isLoading) {
    return <div className="text-center py-8">{t('common.loading')}</div>;
  }

  if (!company) {
    return <div className="text-center py-8 text-destructive">{t('manager.company.notFound')}</div>;
  }

  // Checklist for onboarding card — MUST HAVE for valid B2B invoice (EU): name + KBO + VAT
  const hasName = !!company.name;
  const hasKbo = !!company.kbo_number;
  const hasVat = !!company.btw_number;
  const isStepComplete = hasName && hasKbo && hasVat;

  return (
    <div className="space-y-6">
      {/* Onboarding Step Card */}
      {showOnboardingCard && step && (
        <OnboardingStepCard
          stepNumber={step.id}
          totalSteps={4}
          title={step.title}
          description={step.description}
          checklist={[
            { label: t('manager.company.checklistName'), isComplete: hasName },
            { label: t('manager.company.checklistKbo'), isComplete: hasKbo },
            { label: t('manager.company.checklistVat'), isComplete: hasVat },
          ]}
          isComplete={isStepComplete}
          onNextStep={onNextStep}
          nextStepLabel={t('manager.company.goToBilling')}
        />
      )}

      {/* Company Info Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              {t('manager.company.title')}
            </CardTitle>
            <Badge className={getStatusColor(company.status)}>
              {t(`manager.company.status.${company.status}`)}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">{t('manager.company.companyName')} *</Label>
              <Input
                id="name"
                value={company.name}
                onChange={(e) => setCompany({ ...company, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="kbo">{t('manager.company.kboNumber')} *</Label>
              <Input id="kbo" value={company.kbo_number} disabled readOnly />
              <p className="text-xs text-muted-foreground">Het KBO-nummer kan enkel door support gewijzigd worden.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="exploitatievergunning">{t('manager.company.exploitatieNumber')}</Label>
              <Input
                id="exploitatievergunning"
                value={company.exploitatievergunning_nummer || ''}
                onChange={(e) => setCompany({ ...company, exploitatievergunning_nummer: e.target.value })}
                placeholder={t('manager.company.exploitatiePlaceholder')}
              />
              <p className="text-xs text-muted-foreground">
                {t('manager.company.exploitatieHelp')}
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="btw">{t('manager.company.vatNumber')}</Label>
              <Input
                id="btw"
                value={company.btw_number || ''}
                onChange={(e) => setCompany({ ...company, btw_number: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="passenger-vat">BTW-tarief personenvervoer (%)</Label>
              <Input id="passenger-vat" type="number" min="0" max="100" step="0.01" value={company.vat_rate_passenger ?? 6} onChange={(e) => setCompany({ ...company, vat_rate_passenger: Number(e.target.value) })} />
            </div>
            <div className="space-y-3 rounded-md border border-border p-3">
              <div>
                <p className="text-sm font-medium">Klachten op het vervoersbewijs</p>
                <p className="text-xs text-muted-foreground">Verplicht op vervoersbewijzen voor klanten zodra u een vergunning heeft. Niet nodig voor de documenten van de vergunningsaanvraag.</p>
              </div>
              <ComplaintFields
                idPrefix="company"
                values={{
                  municipality: company.licensing_municipality || '',
                  municipalityPhone: company.licensing_municipality_phone || '',
                  authority: company.complaint_authority || '',
                  phone: company.complaint_phone || '',
                  intermediary: company.complaint_intermediary || '',
                }}
                onChange={{
                  setMunicipality: (v) => setCompany({ ...company, licensing_municipality: v }),
                  setMunicipalityPhone: (v) => setCompany({ ...company, licensing_municipality_phone: v }),
                  setAuthority: (v) => setCompany({ ...company, complaint_authority: v }),
                  setPhone: (v) => setCompany({ ...company, complaint_phone: v }),
                  setIntermediary: (v) => setCompany({ ...company, complaint_intermediary: v }),
                }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">{t('manager.company.contactEmail')}</Label>
              <Input
                id="email"
                type="email"
                value={company.contact_email}
                onChange={(e) => setCompany({ ...company, contact_email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">{t('manager.company.contactPhone')}</Label>
              <Input
                id="phone"
                type="tel"
                value={company.contact_phone || ''}
                onChange={(e) => setCompany({ ...company, contact_phone: e.target.value })}
              />
            </div>
          </div>
          <Button onClick={handleSave} disabled={isSaving} className="mt-4">
            <Save className="h-4 w-4 mr-2" />
            {isSaving ? t('common.saving') : t('common.save')}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
