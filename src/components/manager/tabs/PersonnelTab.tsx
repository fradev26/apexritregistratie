import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plus, Users, Edit, Key, ChevronDown, FileText } from 'lucide-react';
import { DriverFormDialog } from '../dialogs/DriverFormDialog';
import { GenerateCredentialsDialog } from '../dialogs/GenerateCredentialsDialog';
import { DocumentUpload } from '../DocumentUpload';
import { MockDocumentUpload } from '../MockDocumentUpload';
import { OnboardingStepCard } from '../OnboardingStepCard';
import { OnboardingStep } from '@/hooks/useOnboardingProgress';

interface PersonnelTabProps {
  companyId: string;
  hasSelectedPlan?: boolean;
  onStepComplete?: () => void;
  onNextStep?: () => void;
  showOnboardingCard?: boolean;
  steps?: OnboardingStep[];
}

interface Driver {
  id: string;
  name: string;
  email: string;
  bestuurderspasnummer: string | null;
  status: string;
  user_id: string | null;
}

interface DriverDocument {
  id: string;
  driver_id: string;
  document_type: string;
}

// Mock drivers for dev mode
const MOCK_DRIVERS: Driver[] = [
  { id: '1', name: 'Jan Janssen', email: 'jan@demo.be', bestuurderspasnummer: 'BP-001', status: 'active', user_id: 'u1' },
  { id: '2', name: 'Piet Pieters', email: 'piet@demo.be', bestuurderspasnummer: 'BP-002', status: 'active', user_id: null },
  { id: '3', name: 'Klaas Kansen', email: 'klaas@demo.be', bestuurderspasnummer: null, status: 'pending_validation', user_id: null },
];

// Driver document types required
const DRIVER_DOCUMENT_TYPES = ['passport_id', 'rijbewijs', 'bestuurderspas'];

export function PersonnelTab({ 
  companyId, 
  hasSelectedPlan = true, 
  onStepComplete, 
  onNextStep, 
  showOnboardingCard, 
  steps 
}: PersonnelTabProps) {
  const isDevMode = companyId === 'DEV_MODE';
  const [drivers, setDrivers] = useState<Driver[]>(isDevMode ? MOCK_DRIVERS : []);
  const [driverDocs, setDriverDocs] = useState<DriverDocument[]>([]);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingDriver, setEditingDriver] = useState<Driver | null>(null);
  const [generatingFor, setGeneratingFor] = useState<Driver | null>(null);
  const [expandedDriver, setExpandedDriver] = useState<string | null>(null);

  // Get the personnel and activate steps
  const personnelStep = steps?.find(s => s.key === 'personnel');
  const activateStep = steps?.find(s => s.key === 'activate');

  useEffect(() => {
    if (!isDevMode) {
      fetchData();
    }
  }, [companyId, isDevMode]);

  const fetchData = async () => {
    const [driversResult, docsResult] = await Promise.all([
      supabase.from('drivers').select('*').eq('company_id', companyId).order('name'),
      supabase.from('driver_documents').select('id, driver_id, document_type').eq('status', 'pending_validation'),
    ]);

    if (driversResult.error) {
      toast.error('Kon chauffeurs niet laden');
    } else {
      setDrivers(driversResult.data || []);
    }
    
    setDriverDocs(docsResult.data || []);
    setIsLoading(false);
  };

  const handleDocumentUploaded = () => {
    fetchData();
    onStepComplete?.();
  };

  const handleDriverAdded = () => {
    fetchData();
    setShowAddDialog(false);
    setEditingDriver(null);
    onStepComplete?.();
  };

  const handleCredentialsGenerated = () => {
    fetchData();
    setGeneratingFor(null);
    onStepComplete?.();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500/20 text-green-500';
      case 'pending_validation': return 'bg-yellow-500/20 text-yellow-500';
      case 'suspended': return 'bg-red-500/20 text-red-500';
      case 'expired': return 'bg-orange-500/20 text-orange-500';
      default: return 'bg-gray-500/20 text-gray-500';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'active': return 'Actief';
      case 'pending_validation': return 'In behandeling';
      case 'suspended': return 'Opgeschort';
      case 'expired': return 'Verlopen';
      case 'draft': return 'Concept';
      default: return status;
    }
  };

  const canGenerateCredentials = (driver: Driver) => {
    return driver.status === 'active' && !driver.user_id;
  };

  // Check completion status
  const hasDriverWithAllDocs = drivers.some(d => {
    const dDocs = driverDocs.filter(doc => doc.driver_id === d.id);
    return DRIVER_DOCUMENT_TYPES.every(type => dDocs.some(doc => doc.document_type === type));
  });
  const hasDriverWithLogin = drivers.some(d => d.user_id !== null);

  if (isLoading) {
    return <div className="text-center py-8">Laden...</div>;
  }

  if (!hasSelectedPlan && !isDevMode) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-semibold mb-2">Eerst een abonnement kiezen</h3>
          <p className="text-muted-foreground mb-4">
            Ga naar de API tab, koppel uw Chiron credentials en kies een abonnement voordat u chauffeurs toevoegt.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Onboarding Step Card - Personnel */}
      {showOnboardingCard && personnelStep && !personnelStep.isComplete && (
        <OnboardingStepCard
          stepNumber={personnelStep.id}
          totalSteps={6}
          title={personnelStep.title}
          description={personnelStep.description}
          checklist={[
            { label: 'Minstens 1 chauffeur toegevoegd', isComplete: drivers.length > 0 },
            { label: 'ID / Paspoort geüpload', isComplete: driverDocs.some(d => d.document_type === 'passport_id') },
            { label: 'Rijbewijs geüpload', isComplete: driverDocs.some(d => d.document_type === 'rijbewijs') },
            { label: 'Bestuurderspas geüpload', isComplete: driverDocs.some(d => d.document_type === 'bestuurderspas') },
          ]}
          isComplete={hasDriverWithAllDocs}
          tip="Klap een chauffeur open om documenten te uploaden."
        />
      )}

      {/* Onboarding Step Card - Activate */}
      {showOnboardingCard && activateStep && personnelStep?.isComplete && !activateStep.isComplete && (
        <OnboardingStepCard
          stepNumber={activateStep.id}
          totalSteps={6}
          title={activateStep.title}
          description={activateStep.description}
          checklist={[
            { label: 'Minstens 1 chauffeur heeft een driver app login', isComplete: hasDriverWithLogin },
          ]}
          isComplete={hasDriverWithLogin}
          tip="Klik op 'Login Aanmaken' bij een actieve chauffeur om hun driver app toegang te geven."
        />
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Users className="h-5 w-5" />
          Chauffeurs ({drivers.length})
        </h2>
        <Button onClick={() => setShowAddDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Chauffeur Toevoegen
        </Button>
      </div>

      {drivers.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Nog geen chauffeurs toegevoegd
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {drivers.map((driver) => (
            <Collapsible
              key={driver.id}
              open={expandedDriver === driver.id}
              onOpenChange={(open) => setExpandedDriver(open ? driver.id : null)}
            >
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold">{driver.name}</h3>
                      <p className="text-sm text-muted-foreground">{driver.email}</p>
                      {driver.bestuurderspasnummer && (
                        <p className="text-sm text-muted-foreground">
                          Pas: {driver.bestuurderspasnummer}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={getStatusColor(driver.status)}>
                        {getStatusLabel(driver.status)}
                      </Badge>
                      {driver.user_id && (
                        <Badge variant="outline" className="text-primary">
                          Heeft login
                        </Badge>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setEditingDriver(driver)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      {canGenerateCredentials(driver) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setGeneratingFor(driver)}
                        >
                          <Key className="h-4 w-4 mr-2" />
                          Login Aanmaken
                        </Button>
                      )}
                      <CollapsibleTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <FileText className="h-4 w-4 mr-2" />
                          Documenten
                          <ChevronDown className={`h-4 w-4 ml-2 transition-transform ${expandedDriver === driver.id ? 'rotate-180' : ''}`} />
                        </Button>
                      </CollapsibleTrigger>
                    </div>
                  </div>
                </CardContent>
                <CollapsibleContent>
                  <div className="border-t px-4 py-4">
                    <h4 className="font-medium mb-3 flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      Verplichte Documenten
                    </h4>
                    {isDevMode ? (
                      <MockDocumentUpload documentTypes={DRIVER_DOCUMENT_TYPES} />
                    ) : (
                      <DocumentUpload
                        entityType="driver"
                        entityId={driver.id}
                        documentTypes={DRIVER_DOCUMENT_TYPES}
                        onUploadComplete={handleDocumentUploaded}
                      />
                    )}
                  </div>
                </CollapsibleContent>
              </Card>
            </Collapsible>
          ))}
        </div>
      )}

      <DriverFormDialog
        open={showAddDialog || !!editingDriver}
        onClose={() => {
          setShowAddDialog(false);
          setEditingDriver(null);
        }}
        onSuccess={handleDriverAdded}
        companyId={companyId}
        driver={editingDriver}
      />

      <GenerateCredentialsDialog
        open={!!generatingFor}
        onClose={() => setGeneratingFor(null)}
        onSuccess={handleCredentialsGenerated}
        driver={generatingFor}
      />
    </div>
  );
}
