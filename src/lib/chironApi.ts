import { supabase } from '@/integrations/supabase/client';
import { ChironTaxiritRequest, ChironResponse, PendingTrip } from '@/types/driver';
import { savePendingTrip, getPendingTrips, deletePendingTrip } from './offlineStorage';
import { getChironErrorInfo } from './chiron-error-codes';

interface ChironErrorPayload {
  error?: string;
  message?: string;
  errorCodes?: string[];
  code?: string;
  permanent?: boolean;
  httpStatus?: number;
  chironResponse?: unknown;
}

function buildErrorMessage(payload: ChironErrorPayload): string {
  const codes = Array.isArray(payload.errorCodes) ? payload.errorCodes.filter(Boolean) : [];
  if (codes.length > 0) {
    const parts = codes.map((c) => {
      const info = getChironErrorInfo(c);
      return info.hint ? `${c}: ${info.message} — ${info.hint}` : `${c}: ${info.message}`;
    });
    return parts.join(' | ');
  }
  if (payload.code === 'NO_API_CONNECTION' || payload.code === 'NO_PRODUCTION_CONNECTION') {
    return payload.message || 'API-koppeling niet ingesteld. Vraag uw manager om de configuratie.';
  }
  if (payload.code === 'MISSING_EXPLOITATIE') {
    return payload.message || 'Exploitatievergunningsnummer ontbreekt. Vraag uw manager om dit toe te voegen voordat u ritten kunt starten.';
  }
  if (payload.code === 'DEPARTURE_DATA_MISSING') {
    return payload.message || 'Vertrekgegevens van deze rit konden niet worden opgehaald.';
  }
  if (payload.code === 'DISTANCE_OR_PRICE_MISSING') {
    return payload.message || 'Vul afstand en prijs in voor de rit.';
  }
  if (payload.code === 'PAYMENT_OVERDUE') {
    return payload.message || 'Abonnement gepauzeerd — werk uw betaalmethode bij.';
  }
  return payload.message || payload.error || 'Onbekende fout bij Chiron.';
}

export async function sendChironRequest(
  payload: ChironTaxiritRequest,
  isOnline: boolean
): Promise<ChironResponse> {
  if (!isOnline) {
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

    if (error || (data && typeof data === 'object' && (data.error || data.errorCodes))) {
      const errorPayload: ChironErrorPayload =
        (data && typeof data === 'object') ? (data as ChironErrorPayload) : { error: error?.message };
      return {
        success: false,
        error: buildErrorMessage(errorPayload),
        permanent: errorPayload.permanent === true,
        errorCodes: errorPayload.errorCodes,
      };
    }

    return { success: true, data };
  } catch (error) {
    console.error('Chiron API exception:', error);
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

      if (error || (data && typeof data === 'object' && (data.error || data.errorCodes))) {
        throw new Error(buildErrorMessage((data as ChironErrorPayload) ?? { error: error?.message }));
      }

      await deletePendingTrip(trip.id);
      synced++;
    } catch (error) {
      console.error('Failed to sync trip:', trip.id, error);
      failed++;
      const updatedTrip: PendingTrip = { ...trip, retryCount: trip.retryCount + 1 };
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
