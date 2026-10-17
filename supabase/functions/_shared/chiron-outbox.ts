/**
 * Chiron outbox — verwerking van één geclaimde outbox-rij.
 * Gebruikt door chiron-proxy (realtime poging) en chiron-outbox-worker (cron).
 *
 * Garanties:
 *  - Een rij wordt enkel verwerkt nadat claim_chiron_outbox() ze op 'sending' zette
 *    (FOR UPDATE SKIP LOCKED) → nooit twee gelijktijdige verzendingen.
 *  - Het Chiron-bericht wordt één keer opgebouwd en in request_body bewaard; elke
 *    nieuwe poging verstuurt letterlijk dezelfde tekst (zelfde broncreatiedatum).
 *  - Een aankomst wordt pas geclaimd als het vertrek sent/sent_with_warnings is.
 */
import { formatKboNumber } from './kbo.ts';
import {
  buildVertrekPayload,
  buildAankomstPayload,
  validateChironPayload,
  parseChironResponse,
  serializeChironPayload,
  CHIRON_MAX_AGE_MS,
  type ChironPayload,
} from './chiron-payload.ts';
import { sendChironMessage, ChironHttpError, type ChironOAuthCredentials } from './chiron-oauth.ts';
import { CHIRON_HTTP_MESSAGES } from './chiron-error-codes.ts';
import { safeDecrypt, CredentialDecryptError } from './crypto.ts';
import { isDemoCompany } from './demo.ts';

export type OutboxState =
  | 'pending' | 'sending' | 'sent' | 'sent_with_warnings'
  | 'needs_correction' | 'rejected' | 'failed_config' | 'expired' | 'cancelled';

export interface OutboxRow {
  id: string;
  company_id: string;
  ride_id: string | null;
  ritnummer: string;
  message_type: 'reservatie' | 'vertrek' | 'aankomst';
  environment: 'test' | 'production';
  payload: Record<string, any>;
  request_body: string | null;
  broncreatiedatum: string;
  state: OutboxState;
  attempts: number;
  escalated_at: string | null;
}

/** Backoff na n mislukte pogingen: 1, 2, 5, 15, 30 min, daarna elk uur. */
export const OUTBOX_BACKOFF_MIN = [1, 2, 5, 15, 30];
export function backoffMinutes(attempts: number): number {
  return attempts >= 1 && attempts <= OUTBOX_BACKOFF_MIN.length ? OUTBOX_BACKOFF_MIN[attempts - 1] : 60;
}
export const OUTBOX_ESCALATE_MS = 3 * 24 * 60 * 60 * 1000;
export const OUTBOX_EXPIRE_MS = CHIRON_MAX_AGE_MS;

export interface ProcessResult {
  id: string;
  state: OutboxState;
  success: boolean;
  httpStatus?: number | null;
  errorCodes: string[];
  errors: Array<{ code: string | null; type?: string | null; category?: string; message: string }>;
  error?: string;
  retryable: boolean;
  permanent: boolean;
  code?: string;
}

// deno-lint-ignore no-explicit-any
type Db = any;

async function loadCredentials(db: Db, companyId: string, encryptionKey: string | undefined): Promise<ChironOAuthCredentials | null> {
  const { data: row } = await db.from('company_api_credentials')
    .select('client_id, client_secret, environment, auth_method, jwt_kid, jwt_private_key')
    .eq('company_id', companyId).eq('provider', 'chiron').eq('is_active', true)
    .eq('environment', 'production').maybeSingle();
  if (!row?.client_id) return null;
  const secret = encryptionKey && row.client_secret ? await safeDecrypt(row.client_secret, encryptionKey) : row.client_secret;
  const pkey = encryptionKey && row.jwt_private_key ? await safeDecrypt(row.jwt_private_key, encryptionKey) : row.jwt_private_key;
  return {
    client_id: row.client_id, client_secret: secret, environment: 'production',
    auth_method: row.auth_method ?? 'client_credentials', jwt_kid: row.jwt_kid, jwt_private_key: pkey,
  };
}

/** Bouw het Chiron-bericht server-side (nummerplaat/pas/KBO/naam uit de database). */
export async function buildOutboxMessage(db: Db, row: OutboxRow): Promise<ChironPayload> {
  const { data: ride } = row.ride_id
    ? await db.from('rides').select('driver_id, vehicle_id, price_eur, kostprijs_eur, contractnummer, contractant, subregistratie')
        .eq('id', row.ride_id).maybeSingle()
    : { data: null };
  const [{ data: company }, { data: vehicle }, { data: driver }] = await Promise.all([
    db.from('companies').select('name, kbo_number').eq('id', row.company_id).maybeSingle(),
    ride?.vehicle_id ? db.from('vehicles').select('nummerplaat').eq('id', ride.vehicle_id).eq('company_id', row.company_id).maybeSingle() : { data: null },
    ride?.driver_id ? db.from('drivers').select('bestuurderspasnummer').eq('id', ride.driver_id).eq('company_id', row.company_id).maybeSingle() : { data: null },
  ]);
  const num = (v: unknown) => (v == null ? null : Number(v));
  const common = {
    ritnummer: row.ritnummer,
    kboNummer: formatKboNumber(company?.kbo_number ?? '') || '',
    bedrijfsnaam: company?.name ?? '',
    nummerplaat: vehicle?.nummerplaat ?? '',
    bestuurderspasnummer: driver?.bestuurderspasnummer ?? '',
    broncreatiedatum: row.broncreatiedatum,
  };
  const p = row.payload ?? {};
  if (row.message_type === 'vertrek') {
    return buildVertrekPayload({
      ...common,
      vertrektijdstip: p.tijdstip, vertrekLat: Number(p.lat), vertrekLng: Number(p.lng),
      kostprijsEur: num(ride?.price_eur) ?? num(ride?.kostprijs_eur),
      contractnummer: ride?.contractnummer, contractant: ride?.contractant, subregistratie: ride?.subregistratie,
    });
  }
  if (row.message_type === 'aankomst') {
    // Vertrekgegevens letterlijk uit het vertrekbericht (identiek tijdstip → geen Update).
    const { data: v } = await db.from('chiron_outbox').select('payload')
      .eq('company_id', row.company_id).eq('ritnummer', row.ritnummer).eq('message_type', 'vertrek').maybeSingle();
    if (!v?.payload?.tijdstip) throw new Error('Vertrekbericht ontbreekt voor deze rit');
    const hasContract = !!(p.contractnummer || p.contractant);
    return buildAankomstPayload({
      ...common,
      vertrektijdstip: v.payload.tijdstip, vertrekLat: Number(v.payload.lat), vertrekLng: Number(v.payload.lng),
      aankomsttijdstip: p.tijdstip, aankomstLat: Number(p.lat), aankomstLng: Number(p.lng),
      afstandKm: Number(p.afstand_km), kostprijsEur: Number(p.prijs_eur),
      contractnummer: hasContract ? p.contractnummer : ride?.contractnummer,
      contractant: hasContract ? p.contractant : ride?.contractant,
      subregistratie: hasContract ? null : ride?.subregistratie,
    });
  }
  throw new Error('Reservatieberichten worden niet verstuurd');
}

/** Contractperiode + bevestiging van de klant (fase 4.3) voor lokale validatie. */
export async function loadContractContext(db: Db, row: OutboxRow) {
  if (!row.ride_id) return {};
  const { data: ride } = await db.from('rides').select('customer_id').eq('id', row.ride_id).maybeSingle();
  if (!ride?.customer_id) return { contractConfirmed: false };
  const { data: c } = await db.from('customers')
    .select('chiron_contract_registered, contract_valid_from, contract_valid_until')
    .eq('id', ride.customer_id).eq('company_id', row.company_id).maybeSingle();
  return {
    contractConfirmed: !!c?.chiron_contract_registered,
    contractStart: c?.contract_valid_from ?? null,
    contractEnd: c?.contract_valid_until ?? null,
  };
}

async function finish(db: Db, id: string, patch: Record<string, unknown>) {
  await db.from('chiron_outbox').update({ locked_at: null, ...patch }).eq('id', id);
}

async function audit(db: Db, row: OutboxRow, fields: Record<string, unknown>) {
  try {
    await db.from('chiron_api_calls').insert({
      company_id: row.company_id, ritnummer: row.ritnummer, direction: row.message_type,
      environment: row.environment, ...fields,
    });
  } catch (e) {
    console.error('[chiron-outbox] audit failed:', e instanceof Error ? e.message : 'unknown');
  }
}

async function markRide(db: Db, row: OutboxRow, isError: boolean, note: string | null) {
  if (!row.ride_id) return;
  await db.from('rides').update({ is_error: isError, manager_note: note }).eq('id', row.ride_id);
}

/** Demobedrijf: bouw het bericht lokaal (geen netwerk), log als gesimuleerd en markeer verzonden. */
export async function simulateDemoSend(db: Db, row: OutboxRow, now = new Date()): Promise<ProcessResult> {
  let body = row.request_body;
  if (!body) {
    try { body = serializeChironPayload(await buildOutboxMessage(db, row)); } catch { body = null; }
  }
  await audit(db, row, {
    http_status: 200, request_payload: body ? JSON.parse(body) : null,
    response_body: { simulated: true, demo: true }, error_codes: null, success: true,
  });
  await finish(db, row.id, {
    state: 'sent', sent_at: now.toISOString(), last_http_status: 200, last_error_codes: [],
    last_error_message: null, ...(body && !row.request_body ? { request_body: body } : {}),
  });
  return { id: row.id, state: 'sent', success: true, httpStatus: 200, errorCodes: [], errors: [], retryable: false, permanent: false };
}

/** Verwerk één rij die al door claim_chiron_outbox op 'sending' staat. */
export async function processOutboxRow(db: Db, row: OutboxRow, encryptionKey: string | undefined, now = new Date()): Promise<ProcessResult> {
  const base = { id: row.id, errorCodes: [] as string[], errors: [] as ProcessResult['errors'] };
  const age = now.getTime() - new Date(row.broncreatiedatum).getTime();

  // Verlopen: Chiron aanvaardt niets ouder dan 5 dagen (CH1403/CH1404) → niet meer versturen.
  if (age > OUTBOX_EXPIRE_MS) {
    await finish(db, row.id, { state: 'expired', last_error_message: 'Tijdstip ouder dan 5 dagen — niet meer verzonden.' });
    await markRide(db, row, true, `Chiron (${row.message_type}) verlopen: niet binnen 5 dagen verzonden.`);
    return { ...base, state: 'expired', success: false, retryable: false, permanent: true, error: 'Bericht verlopen (ouder dan 5 dagen).' };
  }
  const escalate = age > OUTBOX_ESCALATE_MS && !row.escalated_at ? { escalated_at: now.toISOString() } : {};

  // Demobedrijf: NOOIT naar Chiron (ook niet test/OAuth) — gesimuleerd verzonden.
  if (await isDemoCompany(db, row.company_id)) return simulateDemoSend(db, row, now);


  // Credentials
  let creds: ChironOAuthCredentials | null;
  try {
    creds = await loadCredentials(db, row.company_id, encryptionKey);
  } catch (e) {
    const msg = e instanceof CredentialDecryptError
      ? 'De opgeslagen Chiron-sleutels kunnen niet ontsleuteld worden. Sla de API-gegevens opnieuw op.'
      : 'Chiron-credentials konden niet geladen worden.';
    await finish(db, row.id, { state: 'failed_config', last_error_message: msg, ...escalate });
    return { ...base, state: 'failed_config', success: false, retryable: false, permanent: false, error: msg, code: 'CHIRON_HTTP_CONFIG' };
  }
  if (!creds) {
    const msg = 'Geen actieve Chiron-productiekoppeling.';
    await finish(db, row.id, { state: 'failed_config', last_error_message: msg, ...escalate });
    return { ...base, state: 'failed_config', success: false, retryable: false, permanent: false, error: msg, code: 'NO_PRODUCTION_CONNECTION' };
  }

  // Bericht één keer opbouwen, daarna letterlijk hergebruiken.
  let body = row.request_body;
  if (!body) {
    let payload: ChironPayload;
    try {
      payload = await buildOutboxMessage(db, row);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Ongeldige ritgegevens';
      await finish(db, row.id, { state: 'needs_correction', last_error_codes: ['LOCAL_VALIDATION'], last_error_message: msg, ...escalate });
      await markRide(db, row, true, `Chiron (${row.message_type}): corrigeren nodig — ${msg}`);
      return { ...base, state: 'needs_correction', success: false, retryable: false, permanent: true, error: msg, code: 'LOCAL_VALIDATION' };
    }
    const v = validateChironPayload(payload, { now, ...(await loadContractContext(db, row)) });
    if (!v.valid) {
      const codes = v.issues.map((i) => i.code).filter((c): c is string => !!c);
      const msg = v.errors.join(' | ');
      await finish(db, row.id, { state: 'needs_correction', last_error_codes: codes.length ? codes : ['LOCAL_VALIDATION'], last_error_message: msg, ...escalate });
      await markRide(db, row, true, `Chiron (${row.message_type}): corrigeren nodig — ${msg}`);
      return { ...base, state: 'needs_correction', success: false, retryable: false, permanent: true, error: msg, code: 'LOCAL_VALIDATION',
        errorCodes: codes, errors: v.issues.map((i) => ({ code: i.code ?? null, message: i.message })) };
    }
    body = serializeChironPayload(payload);
    await db.from('chiron_outbox').update({ request_body: body }).eq('id', row.id);
  }
  const requestJson = JSON.parse(body);

  // Verzenden
  let httpStatus: number; let bodyText: string;
  try {
    ({ httpStatus, bodyText } = await sendChironMessage(creds, row.company_id, body));
  } catch (err) {
    if (!(err instanceof ChironHttpError)) throw err;
    await audit(db, row, {
      http_status: err.httpStatus ?? 0, request_payload: requestJson,
      response_body: { error_kind: err.kind, stage: err.stage, detail: err.detail.slice(0, 500) },
      error_codes: [`HTTP_${err.kind.toUpperCase()}`], success: false,
    });
    if (err.kind === 'transient') {
      const next = new Date(now.getTime() + backoffMinutes(row.attempts) * 60_000).toISOString();
      await finish(db, row.id, { state: 'pending', next_attempt_at: next, last_http_status: err.httpStatus,
        last_error_codes: ['HTTP_TRANSIENT'], last_error_message: CHIRON_HTTP_MESSAGES.transient, ...escalate });
      return { ...base, state: 'pending', success: false, httpStatus: err.httpStatus, retryable: true, permanent: false,
        error: CHIRON_HTTP_MESSAGES.transient, code: 'CHIRON_HTTP_TRANSIENT' };
    }
    // config / bug / tweede token_invalid: geen retry-lus
    await finish(db, row.id, { state: 'failed_config', last_http_status: err.httpStatus,
      last_error_codes: [`HTTP_${err.kind.toUpperCase()}`], last_error_message: CHIRON_HTTP_MESSAGES[err.kind], ...escalate });
    return { ...base, state: 'failed_config', success: false, httpStatus: err.httpStatus, retryable: false, permanent: false,
      error: CHIRON_HTTP_MESSAGES[err.kind], code: `CHIRON_HTTP_${err.kind.toUpperCase()}` };
  }

  const result = parseChironResponse(httpStatus, bodyText);
  await audit(db, row, {
    http_status: httpStatus, request_payload: requestJson,
    response_body: (result.rawResponse ?? { raw: bodyText }) as any,
    error_codes: result.allCodes.length ? result.allCodes : null, success: result.success,
  });
  const errors = [...result.hardErrors, ...result.warnings].map((e) => ({
    code: e.code, type: e.type, category: e.category, message: e.explanation,
  }));
  const detail = errors.map((e) => (e.code ? `${e.code} ${e.message}` : e.message)).join('; ');
  const common = { last_http_status: httpStatus, last_error_codes: result.allCodes, last_response: result.rawResponse as any, ...escalate };

  if (result.state === 'sequence_error') {
    // Volgordefout: ontbrekend eerder bericht eerst — later opnieuw.
    const next = new Date(now.getTime() + backoffMinutes(row.attempts) * 60_000).toISOString();
    await finish(db, row.id, { ...common, state: 'pending', next_attempt_at: next, last_error_message: detail });
    return { ...base, state: 'pending', success: false, httpStatus, errorCodes: result.errorCodes, errors,
      retryable: true, permanent: false, error: detail };
  }

  const state = result.state as OutboxState;
  await finish(db, row.id, {
    ...common, state, last_error_message: result.success ? (detail || null) : (result.errorMessage ?? detail),
    ...(result.success ? { sent_at: now.toISOString() } : {}),
  });
  if (state === 'sent_with_warnings') await markRide(db, row, false, `Chiron-waarschuwing (${row.message_type}): ${detail}`);
  if (!result.success) await markRide(db, row, true, `Chiron: corrigeren nodig (${row.message_type}): ${detail || 'onbekende fout'}`);

  return {
    ...base, state, success: result.success, httpStatus, errorCodes: result.errorCodes, errors,
    retryable: false, permanent: result.hasPermanentError,
    error: result.success ? undefined : (result.errorMessage ?? 'Chiron heeft het bericht niet aanvaard'),
  };
}

/** Claim + verwerk (realtime pad of worker). */
export async function claimAndProcess(db: Db, encryptionKey: string | undefined, opts: { id?: string; limit?: number } = {}) {
  const { data, error } = await db.rpc('claim_chiron_outbox', { _limit: opts.limit ?? 20, _id: opts.id ?? null });
  if (error) throw error;
  const rows = (data ?? []) as OutboxRow[];
  const results: ProcessResult[] = [];
  for (const row of rows) {
    try {
      results.push(await processOutboxRow(db, row, encryptionKey));
    } catch (e) {
      // Onverwacht: terug naar pending met backoff, nooit vergeten.
      const next = new Date(Date.now() + backoffMinutes(row.attempts) * 60_000).toISOString();
      await finish(db, row.id, { state: 'pending', next_attempt_at: next, last_error_message: 'Interne fout' });
      console.error('[chiron-outbox] process error:', e instanceof Error ? e.message : 'unknown');
      results.push({ id: row.id, state: 'pending', success: false, errorCodes: [], errors: [], retryable: true, permanent: false, error: 'Interne fout' });
    }
  }
  return results;
}
