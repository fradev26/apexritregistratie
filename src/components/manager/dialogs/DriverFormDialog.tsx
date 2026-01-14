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

interface DriverFormDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  companyId: string;
  driver?: {
    id: string;
    name: string;
    email: string;
    date_of_birth?: string | null;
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
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [bestuurderspasnummer, setBestuurderspasnummer] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (driver) {
      setName(driver.name);
      setEmail(driver.email);
      setDateOfBirth(driver.date_of_birth || '');
      setBestuurderspasnummer(driver.bestuurderspasnummer || '');
    } else {
      setName('');
      setEmail('');
      setDateOfBirth('');
      setBestuurderspasnummer('');
    }
  }, [driver]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!name || !email) {
      toast.error('Vul naam en e-mail in');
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
            date_of_birth: dateOfBirth || null,
            bestuurderspasnummer: bestuurderspasnummer || null,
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
            date_of_birth: dateOfBirth || null,
            bestuurderspasnummer: bestuurderspasnummer || null,
            status: 'draft',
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
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {driver ? 'Chauffeur Bewerken' : 'Nieuwe Chauffeur'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
              <Label htmlFor="dob">Geboortedatum</Label>
              <Input
                id="dob"
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pass">Bestuurderspasnummer</Label>
              <Input
                id="pass"
                value={bestuurderspasnummer}
                onChange={(e) => setBestuurderspasnummer(e.target.value)}
              />
            </div>
          </div>

          <Button type="submit" disabled={isSaving}>
            {isSaving ? 'Opslaan...' : 'Opslaan'}
          </Button>
        </form>

        {driver && (
          <div className="mt-6 pt-6 border-t">
            <h3 className="font-semibold mb-4">Documenten</h3>
            <DocumentUpload
              entityType="driver"
              entityId={driver.id}
              documentTypes={['passport_id', 'rijbewijs', 'bestuurderspas']}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
