import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { AlertTriangle } from 'lucide-react';

interface RideNoteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ride: {
    id: string;
    ritnummer: string;
    manager_note: string | null;
    is_error: boolean;
  } | null;
  onSaved: () => void;
}

export function RideNoteDialog({ open, onOpenChange, ride, onSaved }: RideNoteDialogProps) {
  const { t } = useTranslation();
  const [note, setNote] = useState('');
  const [isError, setIsError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (ride) {
      setNote(ride.manager_note || '');
      setIsError(ride.is_error || false);
    }
  }, [ride]);

  const handleSave = async () => {
    if (!ride) return;

    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('rides')
        .update({
          manager_note: note.trim() || null,
          is_error: isError,
        })
        .eq('id', ride.id);

      if (error) throw error;

      toast.success(t('manager.rides.noteSaved'));
      onSaved();
      onOpenChange(false);
    } catch (error) {
      console.error('Error saving note:', error);
      toast.error(t('manager.rides.noteError'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleClose = () => {
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {ride?.manager_note ? t('manager.rides.editNote') : t('manager.rides.addNote')}
            {ride && <span className="ml-2 text-sm font-normal text-muted-foreground">{ride.ritnummer}</span>}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="note">{t('manager.rides.note')}</Label>
            <Textarea
              id="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('manager.rides.notePlaceholder')}
              rows={4}
            />
          </div>

          <div className="flex items-center space-x-3 p-3 rounded-lg bg-destructive/5 border border-destructive/20">
            <Checkbox
              id="isError"
              checked={isError}
              onCheckedChange={(checked) => setIsError(checked === true)}
            />
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              <Label htmlFor="isError" className="text-sm font-medium cursor-pointer">
                {t('manager.rides.markAsError')}
              </Label>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} disabled={isSaving}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? t('common.saving') : t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
