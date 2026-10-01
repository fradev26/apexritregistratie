import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface VehicleFormDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  companyId: string;
  vehicle?: {
    id: string;
    nummerplaat: string;
    brand?: string | null;
    model?: string | null;
    internal_number?: string | null;
  } | null;
}

export function VehicleFormDialog({
  open,
  onClose,
  onSuccess,
  companyId,
  vehicle,
}: VehicleFormDialogProps) {
  const { t } = useTranslation();
  const [nummerplaat, setNummerplaat] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [internalNumber, setInternalNumber] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (vehicle) {
      setNummerplaat(vehicle.nummerplaat);
      setBrand(vehicle.brand || '');
      setModel(vehicle.model || '');
      setInternalNumber(vehicle.internal_number || '');
    } else {
      setNummerplaat('');
      setBrand('');
      setModel('');
      setInternalNumber('');
    }
  }, [vehicle]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!nummerplaat) {
      toast.error(t('manager.vehicles.plateRequired'));
      return;
    }

    setIsSaving(true);

    try {
      if (vehicle) {
        const { error } = await supabase
          .from('vehicles')
          .update({
            nummerplaat: nummerplaat.toUpperCase(),
            brand: brand || null,
            model: model || null,
            internal_number: internalNumber.trim() || null,
          })
          .eq('id', vehicle.id);

        if (error) throw error;
        toast.success(t('manager.vehicles.updated'));
      } else {
        const { error } = await supabase
          .from('vehicles')
          .insert({
            company_id: companyId,
            nummerplaat: nummerplaat.toUpperCase(),
            brand: brand || null,
            model: model || null,
            internal_number: internalNumber.trim() || null,
            status: 'draft',
          });

        if (error) throw error;
        toast.success(t('manager.vehicles.added'));
      }

      onSuccess();
    } catch (error: any) {
      console.error('Save error:', error);
      if (error.code === '23505') {
        toast.error(t('manager.vehicles.plateExists'));
      } else {
        toast.error(t('manager.vehicles.saveError'));
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Drawer open={open} onOpenChange={onClose}>
      <DrawerContent className="max-h-[85vh]">
        <DrawerHeader>
          <DrawerTitle>
            {vehicle ? t('manager.vehicles.editVehicle') : t('manager.vehicles.newVehicle')}
          </DrawerTitle>
        </DrawerHeader>

        <ScrollArea className="px-4 pb-6 max-h-[calc(85vh-80px)]">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="plate">{t('manager.vehicles.licensePlate')} *</Label>
                <Input
                  id="plate"
                  value={nummerplaat}
                  onChange={(e) => setNummerplaat(e.target.value.toUpperCase())}
                  placeholder="1-ABC-123"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="internal-number">Intern wagennummer</Label>
                <Input
                  id="internal-number"
                  value={internalNumber}
                  onChange={(e) => setInternalNumber(e.target.value)}
                  placeholder="12"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="brand">{t('manager.vehicles.brand')}</Label>
                <Input
                  id="brand"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Mercedes"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="model">{t('manager.vehicles.model')}</Label>
                <Input
                  id="model"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="E-Klasse"
                />
              </div>
            </div>

            <Button type="submit" disabled={isSaving} className="w-full">
              {isSaving ? t('common.saving') : t('common.save')}
            </Button>
          </form>
        </ScrollArea>
      </DrawerContent>
    </Drawer>
  );
}
