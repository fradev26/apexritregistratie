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

interface DriverFormDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  companyId: string;
  driver?: {
    id: string;
    name: string;
    email: string;
    bestuurderspasnummer?: string | null;
  } | null;
}

export function DriverFormDialog({
  open,
  onClose,
  onSuccess,
  companyId,
  driver,
}: DriverFormDialogProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [bestuurderspasnummer, setBestuurderspasnummer] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (driver) {
      setName(driver.name);
      setEmail(driver.email);
      setBestuurderspasnummer(driver.bestuurderspasnummer || '');
    } else {
      setName('');
      setEmail('');
      setBestuurderspasnummer('');
    }
  }, [driver]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!name || !email || !bestuurderspasnummer) {
      toast.error('Vul naam, e-mail en bestuurderspasnummer in');
      return;
    }

    setIsSaving(true);

    try {
      if (driver) {
        const { error } = await supabase
          .from('drivers')
          .update({
            name,
            email,
            bestuurderspasnummer,
          })
          .eq('id', driver.id);

        if (error) throw error;
        toast.success('Chauffeur bijgewerkt');
      } else {
        const { error } = await supabase
          .from('drivers')
          .insert({
            company_id: companyId,
            name,
            email,
            bestuurderspasnummer,
            status: 'active',
          });

        if (error) throw error;
        toast.success('Chauffeur toegevoegd');
      }

      onSuccess();
    } catch (error) {
      console.error('Save error:', error);
      toast.error('Kon chauffeur niet opslaan');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {driver ? 'Chauffeur Bewerken' : 'Nieuwe Chauffeur'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Naam *</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">E-mail *</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pass">Bestuurderspasnummer *</Label>
              <Input
                id="pass"
                value={bestuurderspasnummer}
                onChange={(e) => setBestuurderspasnummer(e.target.value)}
                placeholder="123456789"
                required
              />
            </div>
          </div>

          <Button type="submit" disabled={isSaving} className="w-full">
            {isSaving ? 'Opslaan...' : 'Opslaan'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
