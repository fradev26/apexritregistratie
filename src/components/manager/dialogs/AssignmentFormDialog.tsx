import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import { ScrollArea } from '@/components/ui/scroll-area';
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
  const { t } = useTranslation();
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

    // Fetch all vehicles (exclude suspended/rejected) - multiple drivers can use same vehicle
    const { data: allVehicles } = await supabase
      .from('vehicles')
      .select('id, nummerplaat')
      .eq('company_id', companyId)
      .not('status', 'in', '("suspended","rejected")');

    setDrivers(availableDrivers);
    setVehicles(allVehicles || []);
    setIsLoading(false);
  };

  const handleSubmit = async () => {
    if (!selectedDriver || !selectedVehicle) {
      toast.error(t('manager.assignments.selectBoth'));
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

      toast.success(t('manager.assignments.created'));
      setSelectedDriver('');
      setSelectedVehicle('');
      onSuccess();
    } catch (error) {
      console.error('Save error:', error);
      toast.error(t('manager.assignments.createError'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Drawer open={open} onOpenChange={onClose}>
      <DrawerContent className="max-h-[85vh]">
        <DrawerHeader>
          <DrawerTitle>{t('manager.assignments.newAssignment')}</DrawerTitle>
        </DrawerHeader>

        <ScrollArea className="px-4 pb-6 max-h-[calc(85vh-80px)]">
          {isLoading ? (
            <div className="py-8 text-center">{t('common.loading')}</div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>{t('manager.personnel.title')}</Label>
                <Select value={selectedDriver} onValueChange={setSelectedDriver}>
                  <SelectTrigger>
                    <SelectValue placeholder={t('manager.assignments.selectDriver')} />
                  </SelectTrigger>
                  <SelectContent>
                    {drivers.length === 0 ? (
                      <SelectItem value="none" disabled>
                        {t('manager.assignments.noAvailableDrivers')}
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
                    {t('manager.assignments.noAvailableDrivers')}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label>{t('manager.vehicles.title')}</Label>
                <Select value={selectedVehicle} onValueChange={setSelectedVehicle}>
                  <SelectTrigger>
                    <SelectValue placeholder={t('manager.assignments.selectVehicle')} />
                  </SelectTrigger>
                  <SelectContent>
                    {vehicles.length === 0 ? (
                      <SelectItem value="none" disabled>
                        {t('manager.assignments.noAvailableVehicles')}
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
                    {t('manager.assignments.noAvailableVehicles')}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={onClose}>
                  {t('common.cancel')}
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={isSaving || !selectedDriver || !selectedVehicle}
                >
                  {isSaving ? t('common.saving') : t('manager.assignments.addAssignment')}
                </Button>
              </div>
            </div>
          )}
        </ScrollArea>
      </DrawerContent>
    </Drawer>
  );
}
