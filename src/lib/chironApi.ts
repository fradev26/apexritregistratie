import { supabase } from '@/integrations/supabase/client';
import type { ChironResponse, PendingRideAction, RideActionInput } from '@/types/driver';
import { savePendingTrip, getPendingTrips, deletePendingTrip } from './offlineStorage';
import { getChironErrorInfo } from './chiron-error-codes';
import { readFunctionError } from './functionError';

/**
 * Chiron-flow (fase 3, transactionele outbox):
 *   1. RPC start_ride / complete_ride wijzigt de rit én maakt het outbox-bericht in één transactie.
 *   2. Daarna meteen een realtime verzendpoging via chiron-proxy {outboxId}.
 *   3. Lukt die niet, dan verstuurt de chiron-outbox-worker het later (nooit dubbel, nooit vergeten).
 * Offline: de ritactie (met gebeurtenistijdstip) wordt op het toestel bewaard en bij
 * synchronisatie gesorteerd op tijdstip opnieuw via de RPC's aangeboden.
 */

interface ProxyPayload {
  success?: boolean;
  queued?: boolean;
  state?: string;
  error?: string;
  code?: string;
  errorCodes?: string[];
  errors?: Array<{ code: string | null; message: string }>;
  permanent?: boolean;
  retryable?: boolean;
}

function describeCodes(codes: string[] | undefined): string | undefined {
  const list = (codes ?? []).filter((c) => /^CH\d{4}$/.test(c));
  if (!list.length) return undefined;
  return list.map((c) => {
    const info = getChironErrorInfo(c);
    return info.hint ? `${c}: ${info.message} — ${info.hint}` : `${c}: ${info.message}`;
  }).join(' | ');
}

const RPC_CODES = ['PAYMENT_OVERDUE', 'MISSING_EXPLOITATIE', 'NO_PRODUCTION_CONNECTION', 'FORBIDDEN',
  'UNAUTHORIZED', 'RIDE_NOT_FOUND', 'INVALID_STATE', 'DISTANCE_OR_PRICE_MISSING', 'CONTRACT_REQUIRED',
  'MISSING_VEHICLE', 'MISSING_DRIVER_PASS', 'INVALID_GPS', 'INVALID_TIME', 'INVALID_VALUE',
  'END_LOCATION_MISSING', 'PROTECTED_FIELD'] as const;

/** Nederlandstalige meldingen voor de startcontroles (fase A6). */
export const RPC_MESSAGES: Partial<Record<(typeof RPC_CODES)[number], string>> = {
  MISSING_VEHICLE: 'Geen voertuig met geldige nummerplaat gekoppeld. Vraag uw manager een voertuig toe te wijzen.',
  MISSING_DRIVER_PASS: 'Uw bestuurderspasnummer ontbreekt of is ongeldig (enkel letters en cijfers). Vraag uw manager het aan te passen.',
  INVALID_GPS: 'Geen geldige GPS-positie. Zet locatie aan en probeer opnieuw.',
  INVALID_TIME: 'Het tijdstip van deze actie is ongeldig (te ver in de toekomst of ouder dan 5 dagen). Controleer de klok van uw toestel.',
  PROTECTED_FIELD: 'Deze wijziging kan enkel via starten of afronden van de rit.',
};

/** Haal "CODE: uitleg" uit een Postgres RAISE EXCEPTION. */
export function parseRpcError(message: string | undefined): { code?: string; message: string } {
  const m = (message ?? '').match(/^([A-Z_]+):\s*(.*)$/s);
  if (m && (RPC_CODES as readonly string[]).includes(m[1])) {
    const code = m[1] as (typeof RPC_CODES)[number];
    return { code, message: RPC_MESSAGES[code] ?? m[2] };
  }
  return { message: message || 'Onbekende fout' };
}

function isNetworkError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? err);
  return /failed to fetch|network|load failed|fetch failed/i.test(msg);
}

async function sendOutboxNow(outboxId: string): Promise<ChironResponse> {
  try {
    const { data, error } = await supabase.functions.invoke('chiron-proxy', { body: { outboxId } });
    const d: ProxyPayload = error ? ((await readFunctionError(error)) as ProxyPayload) ?? {} : (data as ProxyPayload) ?? {};
    if (error && !d.state) {
      // Proxy onbereikbaar: rit staat al in de outbox, de worker verstuurt.
      return { success: true, state: 'pending', queued: true };
    }
    const delivered = d.state === 'sent' || d.state === 'sent_with_warnings';
    if (d.success || delivered) {
      return {
        success: true,
        state: (d.state as ChironResponse['state']) ?? 'pending',
        queued: d.queued === true,
        warning: d.state === 'sent_with_warnings' ? describeCodes(d.errorCodes) ?? d.error : undefined,
        errorCodes: d.errorCodes,
      };
    }
    return {
      success: false,
      state: d.state as ChironResponse['state'],
      code: d.code,
      error: describeCodes(d.errorCodes) ?? d.error ?? 'Chiron heeft het bericht niet aanvaard.',
      permanent: d.permanent === true || d.state === 'needs_correction' || d.state === 'rejected',
      errorCodes: d.errorCodes,
    };
  } catch {
    return { success: true, state: 'pending', queued: true };
  }
}

async function callRpc(action: RideActionInput, offline = false): Promise<{ outboxId?: string; alreadyCompleted?: boolean; error?: { code?: string; message: string }; network?: boolean }> {
  try {
    const { data, error } = action.kind === 'start'
      ? await supabase.rpc('start_ride', { _ride_id: action.rideId, _ts: action.ts, _lat: action.lat, _lng: action.lng, _offline: offline })
      : await supabase.rpc('complete_ride', {
          _ride_id: action.rideId, _ts: action.ts, _lat: action.lat, _lng: action.lng,
          _afstand_km: action.afstandKm, _prijs_eur: action.prijsEur, _betaalwijze: action.betaalwijze,
          _contractnummer: action.contractnummer ?? null, _contractant: action.contractant ?? null,
          _offline: offline,
        });
    if (error) {
      if (isNetworkError(error)) return { network: true };
      return { error: parseRpcError(error.message) };
    }
    const d = data as { outbox_id?: string; duplicate?: boolean; already_completed?: boolean } | null;
    if (d?.already_completed) return { alreadyCompleted: true };
    return { outboxId: d?.outbox_id };
  } catch (e) {
    if (isNetworkError(e)) return { network: true };
    return { error: { message: e instanceof Error ? e.message : 'Onbekende fout' } };
  }
}

async function queueOffline(action: RideActionInput): Promise<ChironResponse> {
  const pending: PendingRideAction = {
    id: `${action.ts}_${action.kind}_${action.rideId}`,
    action,
    timestamp: action.ts,
    retryCount: 0,
  };
  await savePendingTrip(pending);
  return { success: true, state: 'pending', queued: true, offline: true };
}

/** Rit-actie uitvoeren: RPC (rit + outbox in één transactie) → realtime verzendpoging. */
export async function performRideAction(action: RideActionInput, isOnline: boolean): Promise<ChironResponse> {
  if (!isOnline) return queueOffline(action);
  const res = await callRpc(action);
  if (res.network) return queueOffline(action);
  if (res.error) return { success: false, code: res.error.code, error: res.error.message, blocked: true };
  if (res.alreadyCompleted) return { success: true, alreadyCompleted: true };
  if (!res.outboxId) return { success: true, state: 'pending', queued: true };
  return sendOutboxNow(res.outboxId);
}

/** Sorteer acties chronologisch (vertrek vóór aankomst bij gelijk tijdstip). */
export function sortPendingActions<T extends PendingRideAction>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const t = new Date(a.action.ts).getTime() - new Date(b.action.ts).getTime();
    if (t !== 0) return t;
    return (a.action.kind === 'start' ? 0 : 1) - (b.action.kind === 'start' ? 0 : 1);
  });
}

export const OFFLINE_FAILURES_EVENT = 'apex-offline-failures-changed';

/** Door de server geweigerde offline acties (blijven bewaard; nooit stil verwijderd). */
export async function getFailedOfflineActions(): Promise<PendingRideAction[]> {
  const all = (await getPendingTrips()) as PendingRideAction[];
  return all.filter((i) => i.action && i.status === 'failed');
}

async function reportFailure(item: PendingRideAction, code: string | undefined, message: string): Promise<boolean> {
  try {
    const { error } = await supabase.rpc('report_offline_action_failure', {
      _ride_id: item.action.rideId, _kind: item.action.kind, _ts: item.action.ts,
      _lat: item.action.lat, _lng: item.action.lng,
      _error_code: code ?? 'UNKNOWN', _error_message: message,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function syncPendingTrips(): Promise<{ synced: number; failed: number }> {
  const all = (await getPendingTrips()) as unknown as Array<PendingRideAction | { action?: undefined; id: string }>;
  // Oude (pre-outbox) wachtrij-items zonder ritactie worden opgeruimd.
  for (const item of all) if (!item.action) await deletePendingTrip(item.id);
  const valid = all.filter((i): i is PendingRideAction => !!i.action);

  // Eerder geweigerde acties die nog niet bij de server gemeld zijn: opnieuw melden.
  for (const item of valid.filter((i) => i.status === 'failed' && !i.reportedAt)) {
    if (await reportFailure(item, item.errorCode, item.errorMessage ?? '')) {
      await savePendingTrip({ ...item, reportedAt: new Date().toISOString() });
    }
  }

  const actions = sortPendingActions(valid.filter((i) => i.status !== 'failed'));
  let synced = 0;
  let failed = 0;
  let changed = false;
  for (const item of actions) {
    const res = await callRpc(item.action, true);
    if (res.network) {
      failed++;
      await savePendingTrip({ ...item, retryCount: item.retryCount + 1 });
      break; // volgorde bewaren: niet verder met latere acties
    }
    if (res.error) {
      failed++;
      changed = true;
      const failedItem: PendingRideAction = {
        ...item, status: 'failed', errorCode: res.error.code, errorMessage: res.error.message,
      };
      const reported = await reportFailure(failedItem, res.error.code, res.error.message);
      await savePendingTrip(reported ? { ...failedItem, reportedAt: new Date().toISOString() } : failedItem);
      continue;
    }
    await deletePendingTrip(item.id);
    if (res.outboxId) await sendOutboxNow(res.outboxId);
    synced++;
  }
  if (changed && typeof window !== 'undefined') window.dispatchEvent(new Event(OFFLINE_FAILURES_EVENT));
  return { synced, failed };
}

export function generateRitnummer(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `RIT-${timestamp}-${random}`.toUpperCase();
}
