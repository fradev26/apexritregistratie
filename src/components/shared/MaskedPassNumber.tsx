import { useState } from 'react';
import { Eye } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { maskPassNumber } from '@/lib/maskPass';
import { useIsPlatformAdmin } from '@/hooks/useIsPlatformAdmin';

interface Props {
  driverId: string;
  value: string | null;
  className?: string;
}

/** Toont het pasnummer gemaskeerd. Platform_admin kan het onthullen (gelogd in admin_activity_log). */
export function MaskedPassNumber({ driverId, value, className }: Props) {
  const isAdmin = useIsPlatformAdmin();
  const [revealed, setRevealed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!value) return null;

  const reveal = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc('reveal_driver_pass_number' as never, { _driver_id: driverId } as never);
    setBusy(false);
    if (error) { toast.error('Tonen niet toegestaan'); return; }
    setRevealed((data as unknown as string) ?? '');
  };

  return (
    <span className={`inline-flex items-center gap-1 font-mono ${className ?? ''}`}>
      <span aria-label="Bestuurderspasnummer">{revealed ?? maskPassNumber(value)}</span>
      {isAdmin && revealed === null && (
        <button type="button" onClick={reveal} disabled={busy}
          className="inline-flex items-center text-primary hover:underline" aria-label="Pasnummer tonen">
          <Eye className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}
