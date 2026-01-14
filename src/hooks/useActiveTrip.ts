import { useState, useEffect, useCallback } from 'react';
import { ActiveTrip } from '@/types/driver';

const STORAGE_KEY = 'apex_active_trip';

export function useActiveTrip() {
  const [activeTrip, setActiveTrip] = useState<ActiveTrip | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        setActiveTrip(JSON.parse(stored));
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
    setIsLoading(false);
  }, []);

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
