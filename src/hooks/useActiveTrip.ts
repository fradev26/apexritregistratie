import { useState, useEffect, useCallback } from 'react';
import { ActiveTrip } from '@/types/driver';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import i18next from 'i18next';

const STORAGE_KEY = 'apex_active_trip';
const ORPHAN_RESUME_THRESHOLD_HOURS = 8;

interface UseActiveTripOptions {
  driverId?: string;
  companyId?: string;
}

export function useActiveTrip(options?: UseActiveTripOptions) {
  const [activeTrip, setActiveTrip] = useState<ActiveTrip | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        setActiveTrip(JSON.parse(stored));
        setIsLoading(false);
        return;
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }

    // No local trip found — check for orphaned rides in DB
    if (options?.driverId) {
      checkOrphanedRides(options.driverId).finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const checkOrphanedRides = async (driverId: string) => {
    try {
      const { data: orphanedRides, error } = await supabase
        .from('rides')
        .select('id, ritnummer, start_time, start_lat, start_lng')
        .eq('driver_id', driverId)
        .eq('chiron_status', 'vertrek')
        .or('is_error.is.null,is_error.eq.false')
        .order('start_time', { ascending: false })
        .limit(10);

      if (error || !orphanedRides?.length) return;

      const now = new Date();

      for (const ride of orphanedRides) {
        const startTime = new Date(ride.start_time || ride.id); // fallback
        const hoursAgo = (now.getTime() - startTime.getTime()) / (1000 * 60 * 60);

        if (hoursAgo < ORPHAN_RESUME_THRESHOLD_HOURS && ride.start_time) {
          // Resume this trip
          const resumedTrip: ActiveTrip = {
            ritnummer: ride.ritnummer,
            startTime: ride.start_time,
            startLocation: {
              latitude: ride.start_lat || 0,
              longitude: ride.start_lng || 0,
            },
            rideId: ride.id,
          };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(resumedTrip));
          setActiveTrip(resumedTrip);
          toast.info(i18next.t('driver.tripResumed'));
          return; // Only resume 1
        } else {
          // Close via Chiron API and mark as error
          try {
            // Check if we have a valid session before calling the edge function
            const { data: { session } } = await supabase.auth.getSession();
            if (!session) {
              console.warn('[checkOrphanedRides] No auth session, skipping edge function call');
              await supabase
                .from('rides')
                .update({
                  is_error: true,
                  manager_note: 'Automatisch gedetecteerd: rit niet correct afgesloten (geen sessie voor Chiron-afsluiting)',
                })
                .eq('id', ride.id);
              continue;
            }

            const { error: fnError } = await supabase.functions.invoke('close-orphaned-ride', {
              body: { rideId: ride.id },
            });
            if (fnError) {
              console.error('[checkOrphanedRides] Edge function error:', fnError);
              // Fallback: mark as error in DB only
              await supabase
                .from('rides')
                .update({
                  is_error: true,
                  manager_note: 'Automatisch gedetecteerd: rit niet correct afgesloten (Chiron-afsluiting mislukt)',
                })
                .eq('id', ride.id);
            }
          } catch (err) {
            console.error('[checkOrphanedRides] Failed to close orphaned ride via API:', err);
          }
        }
      }

      // If we marked any as error (and didn't resume), notify
      if (orphanedRides.length > 0) {
        toast.warning(i18next.t('driver.tripAutoFailed'));
      }
    } catch (err) {
      console.error('[checkOrphanedRides] Error:', err);
    }
  };

  const startTrip = useCallback((trip: ActiveTrip) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trip));
    setActiveTrip(trip);
  }, []);

  const endTrip = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setActiveTrip(null);
  }, []);

  return { activeTrip, isLoading, startTrip, endTrip };
}
