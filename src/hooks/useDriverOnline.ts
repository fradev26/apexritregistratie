/**
 * Beheert de online-status van een chauffeur (drivers.is_online).
 * Online = beschikbaar voor pool-ritten. Offline = onzichtbaar voor pool.
 */
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export function useDriverOnline(driverId?: string) {
  const [isOnline, setIsOnline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (!driverId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    supabase
      .from("drivers")
      .select("is_online")
      .eq("id", driverId)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) {
          setIsOnline(!!data?.is_online);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [driverId]);

  const setOnline = useCallback(
    async (next: boolean) => {
      if (!driverId) return false;
      setUpdating(true);
      const { error } = await supabase
        .from("drivers")
        .update({
          is_online: next,
          online_since: next ? new Date().toISOString() : null,
        })
        .eq("id", driverId);
      setUpdating(false);
      if (error) {
        console.error("[useDriverOnline] update failed", error);
        return false;
      }
      setIsOnline(next);
      return true;
    },
    [driverId],
  );

  return { isOnline, loading, updating, setOnline };
}
