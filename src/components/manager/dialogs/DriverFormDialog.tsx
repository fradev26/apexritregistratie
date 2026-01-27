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
      toast.error(t('manager.personnel.requiredFields'));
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
        toast.success(t('manager.personnel.updated'));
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
                <Label htmlFor="name">{t('manager.personnel.name')} *</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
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
