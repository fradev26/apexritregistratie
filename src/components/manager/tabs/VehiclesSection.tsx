import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Plus, Car, Pencil, Trash2 } from 'lucide-react';
import { VehicleFormDialog } from '../dialogs/VehicleFormDialog';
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

interface VehiclesSectionProps {
  companyId: string;
  hasSelectedPlan?: boolean;
  onVehicleAdded?: () => void;
}

interface Vehicle {
  id: string;
  nummerplaat: string;
  brand: string | null;
  model: string | null;
  status: string;
  internal_number: string | null;
}

// Mock vehicles for dev mode
const MOCK_VEHICLES: Vehicle[] = [
  { id: '1', nummerplaat: '1-ABC-123', brand: 'Toyota', model: 'Prius', status: 'active', internal_number: '1' },
  { id: '2', nummerplaat: '1-DEF-456', brand: 'Volkswagen', model: 'ID.4', status: 'active', internal_number: '2' },
  { id: '3', nummerplaat: '1-GHI-789', brand: 'Tesla', model: 'Model 3', status: 'draft', internal_number: null },
];

export function VehiclesSection({ companyId, hasSelectedPlan = true, onVehicleAdded }: VehiclesSectionProps) {
  const { t } = useTranslation();
  const isDevMode = companyId === 'DEV_MODE';
  const [vehicles, setVehicles] = useState<Vehicle[]>(isDevMode ? MOCK_VEHICLES : []);
  const [isLoading, setIsLoading] = useState(!isDevMode);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [deletingVehicle, setDeletingVehicle] = useState<Vehicle | null>(null);
  const [estimatedVehicles, setEstimatedVehicles] = useState<number | null>(null);
  const [isInternal, setIsInternal] = useState(false);

  useEffect(() => {
    if (!isDevMode) {
      fetchData();
    }
  }, [companyId, isDevMode]);

  const fetchData = async () => {
    try {
      const [vehiclesResult, companyResult] = await Promise.all([
        supabase.from('vehicles').select('*').eq('company_id', companyId).order('created_at', { ascending: false }),
        supabase.from('companies').select('estimated_vehicles, is_internal').eq('id', companyId).single()
      ]);
      
      if (vehiclesResult.error) {
        console.error('Vehicles fetch error:', vehiclesResult.error);
        toast.error(t('manager.vehicles.loadError'));
      } else {
        setVehicles(vehiclesResult.data || []);
      }

      if (companyResult.error) {
        console.error('Company fetch error:', companyResult.error);
      } else if (companyResult.data) {
        setEstimatedVehicles(companyResult.data.estimated_vehicles);
        setIsInternal(companyResult.data.is_internal || false);
      }
    } catch (error) {
      console.error('Fetch data error:', error);
      toast.error(t('errors.generic'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleVehicleAdded = () => {
    fetchData();
    onVehicleAdded?.();
  };

  const handleDeleteVehicle = async () => {
    if (!deletingVehicle) return;
    
    if (isDevMode) {
      setVehicles(prev => prev.filter(v => v.id !== deletingVehicle.id));
      toast.success(t('manager.vehicles.deleted'));
      setDeletingVehicle(null);
      return;
    }

    // First delete any assignments for this vehicle
    await supabase
      .from('assignments')
      .delete()
      .eq('vehicle_id', deletingVehicle.id);

    const { error } = await supabase
      .from('vehicles')
      .delete()
      .eq('id', deletingVehicle.id);

    if (error) {
      toast.error(t('manager.vehicles.deleteError'));
    } else {
      toast.success(t('manager.vehicles.deleted'));
      fetchData();
    }
    setDeletingVehicle(null);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500/20 text-green-500';
      case 'draft': return 'bg-yellow-500/20 text-yellow-500';
      case 'suspended': return 'bg-red-500/20 text-red-500';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'active': return t('manager.status.active');
      case 'draft': return t('manager.status.draft');
      case 'suspended': return t('manager.status.suspended');
      case 'pending_validation': return t('manager.status.pending');
      case 'expired': return t('manager.status.expired');
      default: return status;
    }
  };

  const activeVehicleCount = vehicles.filter(v => v.status === 'active').length;

  if (isLoading) {
    return <div className="text-center py-8">{t('common.loading')}</div>;
  }

  if (!hasSelectedPlan) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          {t('manager.vehicles.selectPlanFirst')}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Car className="h-5 w-5" />
          <span className="font-medium">{t('manager.vehicles.title')}</span>
          <Badge variant="secondary">{vehicles.length}</Badge>
        </div>
        <Button onClick={() => setShowAddDialog(true)} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          {t('manager.vehicles.addVehicle')}
        </Button>
      </div>

      {vehicles.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            {t('manager.vehicles.noVehicles')}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {vehicles.map((vehicle) => (
            <Card key={vehicle.id} className="hover:border-primary/50 transition-colors">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-lg font-mono font-semibold">{vehicle.nummerplaat}</p>
                    <p className="text-sm text-muted-foreground">
                      {vehicle.brand} {vehicle.model}
                    </p>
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
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeletingVehicle(vehicle)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Plan limit indicator */}
      {estimatedVehicles && !isInternal && (
        <div className="text-sm text-muted-foreground text-center">
          {activeVehicleCount} / {estimatedVehicles} {t('manager.vehicles.inPlan')}
        </div>
      )}

      <VehicleFormDialog
        open={showAddDialog || !!editingVehicle}
        onClose={() => {
          setShowAddDialog(false);
          setEditingVehicle(null);
        }}
        onSuccess={() => {
          handleVehicleAdded();
          setShowAddDialog(false);
          setEditingVehicle(null);
        }}
        companyId={companyId}
        vehicle={editingVehicle || undefined}
      />

      <AlertDialog open={!!deletingVehicle} onOpenChange={() => setDeletingVehicle(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('manager.vehicles.confirmDelete')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('manager.vehicles.deleteWarning', { nummerplaat: deletingVehicle?.nummerplaat })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteVehicle} className="bg-destructive text-destructive-foreground">
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
