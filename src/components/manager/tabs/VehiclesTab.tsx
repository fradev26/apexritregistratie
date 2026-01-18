import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plus, Car, Edit, Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { VehicleFormDialog } from '../dialogs/VehicleFormDialog';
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

// Mock vehicles for dev mode
const MOCK_VEHICLES: Vehicle[] = [
  { id: '1', nummerplaat: '1-ABC-123', brand: 'Mercedes', model: 'E-Class', status: 'active' },
  { id: '2', nummerplaat: '1-DEF-456', brand: 'BMW', model: '5 Series', status: 'active' },
  { id: '3', nummerplaat: '1-GHI-789', brand: 'Audi', model: 'A6', status: 'draft' },
];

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
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [deletingVehicle, setDeletingVehicle] = useState<Vehicle | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [estimatedVehicles, setEstimatedVehicles] = useState<number | null>(null);
  const [isInternal, setIsInternal] = useState(false);
  const [vehiclesSetupComplete, setVehiclesSetupComplete] = useState(false);
  const [isSavingSetup, setIsSavingSetup] = useState(false);

  useEffect(() => {
    if (!isDevMode) {
      fetchData();
    }
  }, [companyId, isDevMode]);

  const fetchData = async () => {
    const [vehiclesResult, companyResult] = await Promise.all([
      supabase.from('vehicles').select('*').eq('company_id', companyId).order('nummerplaat'),
      supabase.from('companies').select('estimated_vehicles, is_internal, vehicles_setup_complete').eq('id', companyId).single(),
    ]);

    if (vehiclesResult.error) {
      toast.error('Kon voertuigen niet laden');
    } else {
      setVehicles(vehiclesResult.data || []);
    }
    
    setEstimatedVehicles(companyResult.data?.estimated_vehicles || null);
    setIsInternal(companyResult.data?.is_internal || false);
    setVehiclesSetupComplete(companyResult.data?.vehicles_setup_complete || false);
    setIsLoading(false);
  };

  const handleVehicleAdded = () => {
    fetchData();
    setShowAddDialog(false);
    setEditingVehicle(null);
    onStepComplete?.();
  };

  const handleDeleteVehicle = async () => {
    if (!deletingVehicle) return;

    if (isDevMode) {
      setVehicles(vehicles.filter(v => v.id !== deletingVehicle.id));
      toast.success('Voertuig verwijderd (demo modus)');
      setDeletingVehicle(null);
      return;
    }

    setIsDeleting(true);
    try {
      // First delete any assignments for this vehicle
      await supabase
        .from('assignments')
        .delete()
        .eq('vehicle_id', deletingVehicle.id);

      // Then delete the vehicle
      const { error } = await supabase
        .from('vehicles')
        .delete()
        .eq('id', deletingVehicle.id);

      if (error) throw error;

      toast.success('Voertuig verwijderd');
      fetchData();
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('Kon voertuig niet verwijderen');
    } finally {
      setIsDeleting(false);
      setDeletingVehicle(null);
    }
  };

  const handleSetupCompleteChange = async (checked: boolean) => {
    if (isDevMode) {
      setVehiclesSetupComplete(checked);
      toast.success(checked ? 'Voertuigen setup gemarkeerd als voltooid' : 'Voertuigen setup gemarkeerd als niet voltooid');
      return;
    }

    setIsSavingSetup(true);
    try {
      const { error } = await supabase
        .from('companies')
        .update({ vehicles_setup_complete: checked })
        .eq('id', companyId);

      if (error) throw error;

      setVehiclesSetupComplete(checked);
      toast.success(checked ? 'Voertuigen setup voltooid!' : 'Voertuigen setup status bijgewerkt');
      onStepComplete?.();
    } catch (error) {
      console.error('Error updating setup status:', error);
      toast.error('Kon status niet opslaan');
    } finally {
      setIsSavingSetup(false);
    }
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

  // Check if there's at least one vehicle
  const hasVehicles = vehicles.length > 0;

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
      {showOnboardingCard && step && !step.isComplete && (
        <OnboardingStepCard
          stepNumber={step.id}
          totalSteps={6}
          title={step.title}
          description={step.description}
          checklist={[
            { label: 'Minstens 1 voertuig toegevoegd', isComplete: hasVehicles },
            { label: 'Bevestigd dat alle voertuigen zijn toegevoegd', isComplete: vehiclesSetupComplete },
          ]}
          isComplete={vehiclesSetupComplete}
          onNextStep={onNextStep}
          nextStepLabel="Ga naar Personeel"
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
            <Card key={vehicle.id}>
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
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeletingVehicle(vehicle)}
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Setup Complete Confirmation */}
      {hasVehicles && (
        <Card className={vehiclesSetupComplete ? 'border-green-500/30 bg-green-500/5' : 'border-primary/30 bg-primary/5'}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Checkbox 
                id="vehicles-complete"
                checked={vehiclesSetupComplete}
                onCheckedChange={handleSetupCompleteChange}
                disabled={isSavingSetup}
              />
              <label 
                htmlFor="vehicles-complete" 
                className="flex items-center gap-2 cursor-pointer text-sm font-medium"
              >
                {vehiclesSetupComplete && <CheckCircle2 className="h-4 w-4 text-green-500" />}
                Ik heb alle voertuigen toegevoegd en ben klaar met deze stap
              </label>
            </div>
          </CardContent>
        </Card>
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

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deletingVehicle} onOpenChange={() => setDeletingVehicle(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Voertuig verwijderen?</AlertDialogTitle>
            <AlertDialogDescription>
              Weet u zeker dat u voertuig <strong>{deletingVehicle?.nummerplaat}</strong> wilt verwijderen? 
              Dit verwijdert ook alle toewijzingen voor dit voertuig. Deze actie kan niet ongedaan gemaakt worden.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Annuleren</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteVehicle}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? 'Verwijderen...' : 'Verwijderen'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
