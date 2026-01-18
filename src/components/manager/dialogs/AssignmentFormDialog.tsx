import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface AssignmentFormDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  companyId: string;
}

interface Driver {
  id: string;
  name: string;
}

interface Vehicle {
  id: string;
  nummerplaat: string;
}

export function AssignmentFormDialog({
  open,
  onClose,
  onSuccess,
  companyId,
}: AssignmentFormDialogProps) {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedDriver, setSelectedDriver] = useState('');
  const [selectedVehicle, setSelectedVehicle] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (open) {
      fetchData();
    }
  }, [open, companyId]);

  const fetchData = async () => {
    setIsLoading(true);

    // Fetch drivers without current assignments (exclude suspended/rejected)
    const { data: allDrivers } = await supabase
      .from('drivers')
      .select('id, name')
      .eq('company_id', companyId)
      .not('status', 'in', '("suspended","rejected")');

    // Fetch active assignments to exclude assigned drivers
    const { data: activeAssignments } = await supabase
      .from('assignments')
      .select('driver_id')
      .eq('is_active', true);

    const assignedDriverIds = new Set(activeAssignments?.map((a) => a.driver_id));
    const availableDrivers = allDrivers?.filter((d) => !assignedDriverIds.has(d.id)) || [];

    // Fetch vehicles without current assignments (exclude suspended/rejected)
    const { data: allVehicles } = await supabase
      .from('vehicles')
      .select('id, nummerplaat')
      .eq('company_id', companyId)
      .not('status', 'in', '("suspended","rejected")');

    const { data: vehicleAssignments } = await supabase
      .from('assignments')
      .select('vehicle_id')
      .eq('is_active', true);

    const assignedVehicleIds = new Set(vehicleAssignments?.map((a) => a.vehicle_id));
    const availableVehicles = allVehicles?.filter((v) => !assignedVehicleIds.has(v.id)) || [];

    setDrivers(availableDrivers);
    setVehicles(availableVehicles);
    setIsLoading(false);
  };

  const handleSubmit = async () => {
    if (!selectedDriver || !selectedVehicle) {
      toast.error('Selecteer een chauffeur en voertuig');
      return;
    }

    setIsSaving(true);

    try {
      const { error } = await supabase.from('assignments').insert({
        driver_id: selectedDriver,
        vehicle_id: selectedVehicle,
        is_active: true,
      });

      if (error) throw error;

      toast.success('Toewijzing aangemaakt');
      setSelectedDriver('');
      setSelectedVehicle('');
      onSuccess();
    } catch (error) {
      console.error('Save error:', error);
      toast.error('Kon toewijzing niet aanmaken');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nieuwe Toewijzing</DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="py-8 text-center">Laden...</div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Chauffeur</Label>
              <Select value={selectedDriver} onValueChange={setSelectedDriver}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecteer een chauffeur" />
                </SelectTrigger>
                <SelectContent>
                  {drivers.length === 0 ? (
                    <SelectItem value="none" disabled>
                      Geen beschikbare chauffeurs
                    </SelectItem>
                  ) : (
                    drivers.map((driver) => (
                      <SelectItem key={driver.id} value={driver.id}>
                        {driver.name}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              {drivers.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Geen beschikbare chauffeurs gevonden
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Voertuig</Label>
              <Select value={selectedVehicle} onValueChange={setSelectedVehicle}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecteer een voertuig" />
                </SelectTrigger>
                <SelectContent>
                  {vehicles.length === 0 ? (
                    <SelectItem value="none" disabled>
                      Geen beschikbare voertuigen
                    </SelectItem>
                  ) : (
                    vehicles.map((vehicle) => (
                      <SelectItem key={vehicle.id} value={vehicle.id}>
                        {vehicle.nummerplaat}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              {vehicles.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  Geen beschikbare voertuigen gevonden
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={onClose}>
                Annuleren
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={isSaving || !selectedDriver || !selectedVehicle}
              >
                {isSaving ? 'Aanmaken...' : 'Toewijzing Aanmaken'}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
