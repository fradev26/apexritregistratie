import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plus, Car, Edit, ChevronDown, FileText, AlertTriangle } from 'lucide-react';
import { VehicleFormDialog } from '../dialogs/VehicleFormDialog';
import { DocumentUpload } from '../DocumentUpload';
import { MockDocumentUpload } from '../MockDocumentUpload';
import { OnboardingStepCard } from '../OnboardingStepCard';
import { OnboardingStep } from '@/hooks/useOnboardingProgress';

interface VehiclesTabProps {
  companyId: string;
  hasSelectedPlan?: boolean;
  onStepComplete?: () => void;
  onNextStep?: () => void;
  showOnboardingCard?: boolean;
  step?: OnboardingStep;
}

interface Vehicle {
  id: string;
  nummerplaat: string;
  brand: string | null;
  model: string | null;
  status: string;
}

interface VehicleDocument {
  id: string;
  vehicle_id: string;
  document_type: string;
}

// Mock vehicles for dev mode
const MOCK_VEHICLES: Vehicle[] = [
  { id: '1', nummerplaat: '1-ABC-123', brand: 'Mercedes', model: 'E-Class', status: 'active' },
  { id: '2', nummerplaat: '1-DEF-456', brand: 'BMW', model: '5 Series', status: 'active' },
  { id: '3', nummerplaat: '1-GHI-789', brand: 'Audi', model: 'A6', status: 'pending_validation' },
];

// Vehicle document types required
const VEHICLE_DOCUMENT_TYPES = ['keuringsbewijs', 'papieren_wagen', 'exploitatievergunning'];

export function VehiclesTab({ 
  companyId, 
  hasSelectedPlan = true, 
  onStepComplete, 
  onNextStep, 
  showOnboardingCard, 
  step 
}: VehiclesTabProps) {
  const isDevMode = companyId === 'DEV_MODE';
  const [vehicles, setVehicles] = useState<Vehicle[]>(isDevMode ? MOCK_VEHICLES : []);
  const [vehicleDocs, setVehicleDocs] = useState<VehicleDocument[]>([]);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [expandedVehicle, setExpandedVehicle] = useState<string | null>(null);
  const [estimatedVehicles, setEstimatedVehicles] = useState<number | null>(null);
  const [isInternal, setIsInternal] = useState(false);

  useEffect(() => {
    if (!isDevMode) {
      fetchData();
    }
  }, [companyId, isDevMode]);

  const fetchData = async () => {
    const [vehiclesResult, docsResult, companyResult] = await Promise.all([
      supabase.from('vehicles').select('*').eq('company_id', companyId).order('nummerplaat'),
      supabase.from('vehicle_documents').select('id, vehicle_id, document_type').eq('status', 'pending_validation'),
      supabase.from('companies').select('estimated_vehicles, is_internal').eq('id', companyId).single(),
    ]);

    if (vehiclesResult.error) {
      toast.error('Kon voertuigen niet laden');
    } else {
      setVehicles(vehiclesResult.data || []);
    }
    
    setVehicleDocs(docsResult.data || []);
    setEstimatedVehicles(companyResult.data?.estimated_vehicles || null);
    setIsInternal(companyResult.data?.is_internal || false);
    setIsLoading(false);
  };

  const handleDocumentUploaded = () => {
    fetchData();
    onStepComplete?.();
  };

  const handleVehicleAdded = () => {
    fetchData();
    setShowAddDialog(false);
    setEditingVehicle(null);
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

  // Check if any vehicle has all required documents
  const hasVehicleWithAllDocs = vehicles.some(v => {
    const vDocs = vehicleDocs.filter(d => d.vehicle_id === v.id);
    return VEHICLE_DOCUMENT_TYPES.every(type => vDocs.some(d => d.document_type === type));
  });

  if (isLoading) {
    return <div className="text-center py-8">Laden...</div>;
  }

  if (!hasSelectedPlan && !isDevMode) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Car className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-semibold mb-2">Eerst een abonnement kiezen</h3>
          <p className="text-muted-foreground mb-4">
            Ga naar de API tab, koppel uw Chiron credentials en kies een abonnement voordat u voertuigen toevoegt.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Onboarding Step Card */}
      {showOnboardingCard && step && (
        <OnboardingStepCard
          stepNumber={step.id}
          totalSteps={6}
          title={step.title}
          description={step.description}
          checklist={[
            { label: 'Minstens 1 voertuig toegevoegd', isComplete: vehicles.length > 0 },
            { label: 'Keuringsbewijs geüpload', isComplete: vehicleDocs.some(d => d.document_type === 'keuringsbewijs') },
            { label: 'Inschrijvingsbewijs geüpload', isComplete: vehicleDocs.some(d => d.document_type === 'papieren_wagen') },
            { label: 'Exploitatievergunning geüpload', isComplete: vehicleDocs.some(d => d.document_type === 'exploitatievergunning') },
          ]}
          isComplete={hasVehicleWithAllDocs}
          onNextStep={onNextStep}
          nextStepLabel="Ga naar Personeel"
          tip="Klap een voertuig open om documenten te uploaden."
        />
      )}

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <Car className="h-5 w-5" />
            Voertuigen ({vehicles.length})
          </h2>
          {estimatedVehicles && !isInternal && (
            <Badge variant="outline" className="text-sm">
              {vehicles.length} / {estimatedVehicles} in plan
            </Badge>
          )}
          {isInternal && (
            <Badge className="bg-amber-500 text-amber-950">
              Unlimited
            </Badge>
          )}
        </div>
        <Button onClick={() => setShowAddDialog(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Voertuig Toevoegen
        </Button>
      </div>

      {/* Warning if vehicles exceed plan limit */}
      {estimatedVehicles && vehicles.length > estimatedVehicles && !isInternal && (
        <Alert variant="destructive" className="border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-400">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            U heeft {vehicles.length} voertuigen maar uw plan is voor {estimatedVehicles} voertuigen. 
            Upgrade uw plan op de Abonnement tab of verwijder voertuigen.
          </AlertDescription>
        </Alert>
      )}

      {vehicles.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Nog geen voertuigen toegevoegd
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {vehicles.map((vehicle) => (
            <Collapsible
              key={vehicle.id}
              open={expandedVehicle === vehicle.id}
              onOpenChange={(open) => setExpandedVehicle(open ? vehicle.id : null)}
            >
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold font-mono text-lg">{vehicle.nummerplaat}</h3>
                      {(vehicle.brand || vehicle.model) && (
                        <p className="text-sm text-muted-foreground">
                          {[vehicle.brand, vehicle.model].filter(Boolean).join(' ')}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={getStatusColor(vehicle.status)}>
                        {getStatusLabel(vehicle.status)}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setEditingVehicle(vehicle)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <CollapsibleTrigger asChild>
                        <Button variant="ghost" size="sm">
                          <FileText className="h-4 w-4 mr-2" />
                          Documenten
                          <ChevronDown className={`h-4 w-4 ml-2 transition-transform ${expandedVehicle === vehicle.id ? 'rotate-180' : ''}`} />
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
                      <MockDocumentUpload documentTypes={VEHICLE_DOCUMENT_TYPES} />
                    ) : (
                      <DocumentUpload
                        entityType="vehicle"
                        entityId={vehicle.id}
                        documentTypes={VEHICLE_DOCUMENT_TYPES}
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

      <VehicleFormDialog
        open={showAddDialog || !!editingVehicle}
        onClose={() => {
          setShowAddDialog(false);
          setEditingVehicle(null);
        }}
        onSuccess={handleVehicleAdded}
        companyId={companyId}
        vehicle={editingVehicle}
      />
    </div>
  );
}
