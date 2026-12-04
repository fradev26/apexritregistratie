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
    first_name?: string | null;
    last_name?: string | null;
    internal_number?: string | null;
  } | null;
}

export function DriverFormDialog({
  open,
  onClose,
  onSuccess,
  companyId,
  driver,
}: DriverFormDialogProps) {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [bestuurderspasnummer, setBestuurderspasnummer] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [internalNumber, setInternalNumber] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (driver) {
      setEmail(driver.email);
      setBestuurderspasnummer(driver.bestuurderspasnummer || '');
      const [legacyFirst, ...legacyRest] = (driver.name || '').trim().split(/\s+/);
      setFirstName(driver.first_name || (driver.last_name ? '' : legacyFirst || ''));
      setLastName(driver.last_name || (driver.first_name ? '' : legacyRest.join(' ')));
      setInternalNumber(driver.internal_number || '');
    } else {
      setEmail('');
      setBestuurderspasnummer('');
      setFirstName('');
      setLastName('');
      setInternalNumber('');
    }
  }, [driver]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Rittenstaat en vervoersbewijs vragen naam én voornaam van de bestuurder (art. 34-35 Besluit IBP).
    const first = firstName.trim();
    const last = lastName.trim();
    if (!first || !last || !email || !bestuurderspasnummer) {
      toast.error(t('manager.personnel.requiredFields'));
      return;
    }
    const fullName = `${first} ${last}`;

    setIsSaving(true);

    try {
      if (driver) {
        const { error } = await supabase
          .from('drivers')
          .update({
            name: fullName,
            email,
            bestuurderspasnummer,
            first_name: first,
            last_name: last,
            internal_number: internalNumber.trim() || null,
          })
          .eq('id', driver.id);

        if (error) throw error;
        toast.success(t('manager.personnel.updated'));
      } else {
        const { error } = await supabase
          .from('drivers')
          .insert({
            company_id: companyId,
            name: fullName,
            email,
            bestuurderspasnummer,
            first_name: first,
            last_name: last,
            internal_number: internalNumber.trim() || null,
            status: 'active',
          });

        if (error) throw error;
        toast.success(t('manager.personnel.added'));
      }

      onSuccess();
    } catch (error) {
      console.error('Save error:', error);
      toast.error(t('manager.personnel.saveError'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Drawer open={open} onOpenChange={onClose}>
      <DrawerContent className="max-h-[85vh]">
        <DrawerHeader>
          <DrawerTitle>
            {driver ? t('manager.personnel.editDriver') : t('manager.personnel.newDriver')}
          </DrawerTitle>
        </DrawerHeader>

        <ScrollArea className="px-4 pb-6 max-h-[calc(85vh-80px)]">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="first-name">{t('manager.personnel.firstName')} *</Label>
                <Input id="first-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="last-name">{t('manager.personnel.lastName')} *</Label>
                <Input id="last-name" value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="personnel-number">Personeelsnummer</Label>
                <Input id="personnel-number" value={internalNumber} onChange={(e) => setInternalNumber(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">{t('manager.personnel.email')} *</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="pass">{t('manager.personnel.driverPass')} *</Label>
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
              {isSaving ? t('common.saving') : t('common.save')}
            </Button>
          </form>
        </ScrollArea>
      </DrawerContent>
    </Drawer>
  );
}
