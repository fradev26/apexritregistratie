import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { DocumentUpload } from '../DocumentUpload';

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
  } | null;
}

export function VehicleFormDialog({
  open,
  onClose,
  onSuccess,
  companyId,
  vehicle,
}: VehicleFormDialogProps) {
  const [nummerplaat, setNummerplaat] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (vehicle) {
      setNummerplaat(vehicle.nummerplaat);
      setBrand(vehicle.brand || '');
      setModel(vehicle.model || '');
    } else {
      setNummerplaat('');
      setBrand('');
      setModel('');
    }
  }, [vehicle]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!nummerplaat) {
      toast.error('Vul de nummerplaat in');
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
          })
          .eq('id', vehicle.id);

        if (error) throw error;
        toast.success('Voertuig bijgewerkt');
      } else {
        const { error } = await supabase
          .from('vehicles')
          .insert({
            company_id: companyId,
            nummerplaat: nummerplaat.toUpperCase(),
            brand: brand || null,
            model: model || null,
            status: 'draft',
          });

        if (error) throw error;
        toast.success('Voertuig toegevoegd');
      }

      onSuccess();
    } catch (error: any) {
      console.error('Save error:', error);
      if (error.code === '23505') {
        toast.error('Deze nummerplaat bestaat al');
      } else {
        toast.error('Kon voertuig niet opslaan');
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {vehicle ? 'Voertuig Bewerken' : 'Nieuw Voertuig'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="plate">Nummerplaat *</Label>
              <Input
                id="plate"
                value={nummerplaat}
                onChange={(e) => setNummerplaat(e.target.value.toUpperCase())}
                placeholder="1-ABC-123"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="brand">Merk</Label>
              <Input
                id="brand"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Mercedes"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="model">Model</Label>
              <Input
                id="model"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="E-Klasse"
              />
            </div>
          </div>

          <Button type="submit" disabled={isSaving}>
            {isSaving ? 'Opslaan...' : 'Opslaan'}
          </Button>
        </form>

        {vehicle && (
          <div className="mt-6 pt-6 border-t">
            <h3 className="font-semibold mb-4">Documenten</h3>
            <DocumentUpload
              entityType="vehicle"
              entityId={vehicle.id}
              documentTypes={['keuringsbewijs', 'papieren_wagen', 'exploitatievergunning']}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
