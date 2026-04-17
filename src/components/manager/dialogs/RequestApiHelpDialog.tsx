import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Loader2, LifeBuoy } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSubmitted: () => void;
  defaultPhone?: string | null;
}

export function RequestApiHelpDialog({ open, onOpenChange, onSubmitted, defaultPhone }: Props) {
  const [reason, setReason] = useState('');
  const [phone, setPhone] = useState(defaultPhone ?? '');
  const [method, setMethod] = useState<'email' | 'phone'>('email');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke('request-api-help', {
        body: {
          reason: reason.trim() || undefined,
          contact_phone: phone.trim() || undefined,
          preferred_contact_method: method,
        },
      });
      if (error) throw error;
      if ((data as any)?.error === 'active_request_exists') {
        toast.info('U heeft al een openstaande hulpaanvraag.');
      } else {
        toast.success('Hulpaanvraag verzonden — wij nemen contact op.');
      }
      onSubmitted();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e?.message || 'Kon aanvraag niet verzenden');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LifeBuoy className="h-5 w-5 text-primary" />
            Hulp aanvragen bij API-koppeling
          </DialogTitle>
          <DialogDescription>
            Wij nemen binnen 1 werkdag contact op om de koppeling samen met u te activeren.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="reason">Wat lukt er niet? (optioneel)</Label>
            <Textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Bijv. ik vind mijn Chiron Client ID niet, of de testverbinding faalt."
              rows={4}
              maxLength={2000}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="phone">Telefoonnummer (optioneel)</Label>
            <Input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+32 ..."
            />
          </div>

          <div className="grid gap-2">
            <Label>Voorkeurscontact</Label>
            <RadioGroup value={method} onValueChange={(v) => setMethod(v as 'email' | 'phone')} className="flex gap-6">
              <div className="flex items-center gap-2">
                <RadioGroupItem value="email" id="m-email" />
                <Label htmlFor="m-email" className="font-normal cursor-pointer">E-mail</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="phone" id="m-phone" />
                <Label htmlFor="m-phone" className="font-normal cursor-pointer">Telefoon</Label>
              </div>
            </RadioGroup>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Annuleren
          </Button>
          <Button onClick={submit} disabled={submitting}>
            {submitting ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Verzenden...</> : 'Hulp aanvragen'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
