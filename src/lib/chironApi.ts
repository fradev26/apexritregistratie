import { supabase } from '@/integrations/supabase/client';
import { ChironTaxiritRequest, ChironResponse, PendingTrip } from '@/types/driver';
import { savePendingTrip, getPendingTrips, deletePendingTrip } from './offlineStorage';

export async function sendChironRequest(
  payload: ChironTaxiritRequest,
  isOnline: boolean
): Promise<ChironResponse> {
  if (!isOnline) {
    // Store offline
    const pendingTrip: PendingTrip = {
      id: `${payload.ritnummer}_${payload.status}_${Date.now()}`,
      type: payload.status,
      payload,
      timestamp: new Date().toISOString(),
      retryCount: 0,
    };
    await savePendingTrip(pendingTrip);
    return { success: true, data: { offline: true } };
  }

  try {
    const { data, error } = await supabase.functions.invoke('chiron-proxy', {
      body: payload,
    });

    if (error) {
      throw new Error(error.message);
    }

    // Check for API connection error in response
    if (data?.code === 'NO_API_CONNECTION') {
      return {
        success: false,
        error: data.message || 'API-koppeling niet ingesteld. Vraag uw manager om de configuratie.',
      };
    }

    return { success: true, data };
  } catch (error) {
    console.error('Chiron API error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Onbekende fout',
    };
  }
}

export async function syncPendingTrips(): Promise<{ synced: number; failed: number }> {
  const pendingTrips = await getPendingTrips();
  let synced = 0;
  let failed = 0;

  for (const trip of pendingTrips) {
    try {
      const { data, error } = await supabase.functions.invoke('chiron-proxy', {
        body: trip.payload,
      });

      if (error) {
        throw new Error(error.message);
      }

      await deletePendingTrip(trip.id);
      synced++;
    } catch (error) {
      console.error('Failed to sync trip:', trip.id, error);
      failed++;

      // Update retry count
      const updatedTrip: PendingTrip = {
        ...trip,
        retryCount: trip.retryCount + 1,
      };
      await savePendingTrip(updatedTrip);
    }
  }

  return { synced, failed };
}

export function generateRitnummer(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `RIT-${timestamp}-${random}`.toUpperCase();
}
