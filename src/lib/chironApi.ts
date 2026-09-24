import { supabase } from '@/integrations/supabase/client';
import { ChironTaxiritRequest, ChironResponse, PendingTrip } from '@/types/driver';
import { savePendingTrip, getPendingTrips, deletePendingTrip } from './offlineStorage';
import { getChironErrorInfo } from './chiron-error-codes';
import { readFunctionError } from './functionError';

interface ChironErrorPayload {
  success?: boolean;
  state?: string;
  error?: string;
  message?: string;
  errorCodes?: string[];
  errors?: Array<{ code: string | null; message: string }>;
  code?: string;
  permanent?: boolean;
  retryable?: boolean;
  httpStatus?: number;
}

function buildErrorMessage(payload: ChironErrorPayload): string {
  const codes = Array.isArray(payload.errorCodes) ? payload.errorCodes.filter(Boolean) : [];
  if (codes.length > 0) {
    return codes.map((c) => {
      const info = getChironErrorInfo(c);
      return info.hint ? `${c}: ${info.message} — ${info.hint}` : `${c}: ${info.message}`;
    }).join(' | ');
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

/** Zet het antwoord van chiron-proxy om naar een ChironResponse. */
function toChironResponse(data: ChironErrorPayload | null): ChironResponse {
  const d = data ?? {};
  const delivered = d.success === true || (d.success === undefined && !d.error && !d.code);
  if (delivered) {
    const warnings = d.state === 'sent_with_warnings' ? buildErrorMessage(d) : undefined;
    return { success: true, state: (d.state as ChironResponse['state']) ?? 'sent', warning: warnings, errorCodes: d.errorCodes, data: d };
  }
  return {
    success: false,
    state: d.state as ChironResponse['state'],
    code: d.code,
    error: buildErrorMessage(d),
    permanent: d.permanent === true,
    retryable: d.retryable === true,
    errorCodes: d.errorCodes,
  };
}

async function invokeProxy(body: unknown): Promise<ChironResponse> {
  const { data, error } = await supabase.functions.invoke('chiron-proxy', { body });
  if (error) {
    // Non-2xx (bv. 401/402/403/422): body uitlezen i.p.v. generieke melding.
    const payload = (await readFunctionError(error)) as ChironErrorPayload | null;
    return toChironResponse({ success: false, ...(payload ?? { error: error.message }) });
  }
  return toChironResponse(data as ChironErrorPayload);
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
    return await invokeProxy(payload);
  } catch (error) {
    console.error('Chiron API exception:', error);
    return {
      success: false,
      retryable: true,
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
      const res = await invokeProxy(trip.payload);
      // Permanent (rejected / needs_correction): niet eindeloos herhalen — de rit staat
      // al gemarkeerd voor de manager. Enkel tijdelijke fouten blijven in de wachtrij.
      if (!res.success && !res.permanent) {
        throw new Error(res.error ?? 'Chiron-verzending mislukt');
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
