/**
 * Chiron Taxirit API r3.0 — payload builders, serializer, validator en response parser.
 * Eén autoritatieve module voor alle edge functions die met Chiron praten.
 * Structuur exact volgens Technische handleiding r3.0 (REFERENTIE §B).
 */

// ============= CENTRALE CONFIGURATIE =============

/** Plaatsing van contract/subregistratie — enige plek waar dit bepaald wordt (§B). */
export const CHIRON_PLACEMENT = {
  /** rit.taxibedrijf.contract */
  contract: ['taxibedrijf', 'contract'] as const,
  /** rit.taxibedrijf.aanbieder.subregistratie */
  subregistratie: ['taxibedrijf', 'aanbieder', 'subregistratie'] as const,
};

/**
 * "Binnen Europa" — de handleiding definieert geen polygon (niet gedocumenteerd).
 * Ruime bounding box om CH1408 lokaal te voorkomen. Centraal aanpasbaar.
 */
export const CHIRON_EUROPE_BOUNDS = { minLng: -31, maxLng: 45, minLat: 34, maxLat: 72 };
/** Tolerantie voor klokverschil bij "niet in de toekomst". */
export const CHIRON_FUTURE_TOLERANCE_MS = 2 * 60 * 1000;
/** Chiron weigert tijdstippen > 5 dagen oud (CH1403 / CH1404). */
export const CHIRON_MAX_AGE_MS = 5 * 24 * 60 * 60 * 1000;
export const CHIRON_MIN_PLATE_LENGTH = 7;

// ============= TYPES =============

export type ChironStatus = 'reservatie' | 'vertrek' | 'aankomst';
export const CHIRON_STATUSES: readonly ChironStatus[] = ['reservatie', 'vertrek', 'aankomst'];

export interface ChironBaseInput {
  ritnummer: string;
  kboNummer: string;          // 10-cijferige registratie
  bedrijfsnaam: string;
  /** Moment waarop de gebeurtenis in APEX ontstond. Default: het gebeurtenistijdstip. */
  broncreatiedatum?: string | Date;
  contractnummer?: string | null;
  contractant?: string | null;
  subregistratie?: string | null;
}

export interface ChironVertrekInput extends ChironBaseInput {
  nummerplaat: string;
  bestuurderspasnummer: string;
  vertrektijdstip: string | Date;
  vertrekLat: number;
  vertrekLng: number;
  /** Vooraf gekende/afgesproken prijs (verplicht bij subregistratie). */
  kostprijsEur?: number | null;
}

export interface ChironAankomstInput extends ChironVertrekInput {
  aankomsttijdstip: string | Date;
  aankomstLat: number;
  aankomstLng: number;
  afstandKm: number;
  kostprijsEur: number;
}

export interface ChironPayload {
  status: ChironStatus;
  ritnummer: string;
  rit: Record<string, unknown>;
  broncreatiedatum: string;
}

// ============= FORMATTERS =============

/** UTC "YYYY-MM-DDThh:mm:ssZ". */
export function formatChironDateTime(input: string | Date): string {
  const date = input instanceof Date ? input : new Date(input);
  if (isNaN(date.getTime())) throw new Error(`Invalid datetime: ${String(input)}`);
  return date.toISOString().slice(0, 19) + 'Z';
}

function roundTo(n: number, d: number): number {
  const f = 10 ** d;
  return Math.round((n + Number.EPSILON * Math.sign(n)) * f) / f;
}
/** Coördinaat afgerond op 5 decimalen (uitschrijven gebeurt in de serializer). */
export function formatGeo(coord: number): number { return roundTo(coord, 5); }
export function formatAfstand(km: number): number { return roundTo(km, 3); }
export function formatKostprijs(eur: number): number { return roundTo(eur, 2); }

/** Strip niet-alfanumerieke tekens (CH1212) en zet in hoofdletters. */
export function normalizeLicensePlate(plate: string): string {
  return (plate ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

// ============= BUILDERS =============

function setPath(obj: Record<string, any>, path: readonly string[], value: unknown) {
  let cur = obj;
  for (let i = 0; i < path.length - 1; i++) {
    cur[path[i]] = cur[path[i]] ?? {};
    cur = cur[path[i]];
  }
  cur[path[path.length - 1]] = value;
}

function getPath(obj: any, path: readonly string[]): any {
  return path.reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

/** Plaatst contract of subregistratie op de officiële plek. Nooit beide. */
export function applyTaxibedrijfExtras(
  rit: Record<string, unknown>,
  input: { contractnummer?: string | null; contractant?: string | null; subregistratie?: string | null },
) {
  const hasContract = !!(input.contractnummer || input.contractant);
  const hasSub = !!input.subregistratie;
  if (hasContract && hasSub) {
    throw new Error('Contract en subregistratie mogen nooit samen voorkomen');
  }
  if (hasContract) {
    const c: Record<string, string> = {};
    if (input.contractnummer) c.contractnummer = input.contractnummer;
    if (input.contractant) c.contractant = input.contractant;
    setPath(rit, CHIRON_PLACEMENT.contract, c);
  } else if (hasSub) {
    setPath(rit, CHIRON_PLACEMENT.subregistratie, input.subregistratie);
  }
}

function baseRit(input: ChironBaseInput): Record<string, unknown> {
  return { taxibedrijf: { aanbieder: { registratie: input.kboNummer, naam: input.bedrijfsnaam } } };
}

export function buildReservatiePayload(input: ChironBaseInput & { gebeurtenis?: string | Date }): ChironPayload {
  const rit = baseRit(input);
  applyTaxibedrijfExtras(rit, input);
  return {
    status: 'reservatie',
    ritnummer: input.ritnummer,
    rit,
    broncreatiedatum: formatChironDateTime(input.broncreatiedatum ?? input.gebeurtenis ?? new Date()),
  };
}

function vertrekFields(rit: Record<string, unknown>, input: ChironVertrekInput) {
  rit.voertuig = { nummerplaat: normalizeLicensePlate(input.nummerplaat) };
  rit.uitvoerder = { bestuurderspasnummer: (input.bestuurderspasnummer ?? '').trim() };
  rit.vertrektijdstip = formatChironDateTime(input.vertrektijdstip);
  rit.vertrekpunt = { lengtegraad: formatGeo(input.vertrekLng), breedtegraad: formatGeo(input.vertrekLat) };
}

export function buildVertrekPayload(input: ChironVertrekInput): ChironPayload {
  const rit = baseRit(input);
  applyTaxibedrijfExtras(rit, input);
  vertrekFields(rit, input);
  if (input.kostprijsEur != null && Number.isFinite(input.kostprijsEur)) {
    rit.kostprijs = { waarde: formatKostprijs(input.kostprijsEur) };
  }
  return {
    status: 'vertrek',
    ritnummer: input.ritnummer,
    rit,
    broncreatiedatum: formatChironDateTime(input.broncreatiedatum ?? input.vertrektijdstip),
  };
}

export function buildAankomstPayload(input: ChironAankomstInput): ChironPayload {
  const rit = baseRit(input);
  applyTaxibedrijfExtras(rit, input);
  vertrekFields(rit, input);
  rit.aankomsttijdstip = formatChironDateTime(input.aankomsttijdstip);
  rit.aankomstpunt = { lengtegraad: formatGeo(input.aankomstLng), breedtegraad: formatGeo(input.aankomstLat) };
  rit.afstand = { waarde: formatAfstand(input.afstandKm) };
  rit.kostprijs = { waarde: formatKostprijs(input.kostprijsEur) };
  return {
    status: 'aankomst',
    ritnummer: input.ritnummer,
    rit,
    broncreatiedatum: formatChironDateTime(input.broncreatiedatum ?? input.aankomsttijdstip),
  };
}

// ============= SERIALIZER =============

const DECIMALS_BY_KEY: Record<string, number> = { lengtegraad: 5, breedtegraad: 5 };
const DECIMALS_BY_PARENT: Record<string, number> = { afstand: 3, kostprijs: 2 };

function serializeValue(v: unknown, key: string | null, parent: string | null): string {
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error(`Ongeldig getal voor ${key}`);
    let d: number | undefined;
    if (key && DECIMALS_BY_KEY[key] != null) d = DECIMALS_BY_KEY[key];
    else if (key === 'waarde' && parent && DECIMALS_BY_PARENT[parent] != null) d = DECIMALS_BY_PARENT[parent];
    if (d == null) return JSON.stringify(v);
    const s = v.toFixed(d);
    return s.startsWith('-') && Number(s) === 0 ? s.slice(1) : s; // nooit "-0.00000"
  }
  if (Array.isArray(v)) return '[' + v.map((x) => serializeValue(x, null, key)).join(',') + ']';
  if (v && typeof v === 'object') {
    const parts: string[] = [];
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (val === undefined) continue;
      parts.push(JSON.stringify(k) + ':' + serializeValue(val, k, key));
    }
    return '{' + parts.join(',') + '}';
  }
  return JSON.stringify(v);
}

/**
 * JSON voor Chiron: coördinaten altijd exact 5 decimalen, afstand 3, kostprijs 2 —
 * als JSON-getallen (geen strings). JSON.stringify laat nullen achteraan vallen; dit niet.
 */
export function serializeChironPayload(p: ChironPayload): string {
  return serializeValue(p, null, null);
}

// ============= VALIDATOR =============

export interface ValidationIssue {
  field: string;
  message: string;
  /** Chiron-code die deze lokale regel voorkomt (indien gedocumenteerd). */
  code?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  issues: ValidationIssue[];
}

export interface ValidationContext {
  now?: Date;
  contractStart?: string | Date | null;
  contractEnd?: string | Date | null;
  /** Contract van de klant bevestigd als geregistreerd in het Chiron-portaal. */
  contractConfirmed?: boolean;
}

const ISO_UTC_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const ALNUM_RE = /^[A-Za-z0-9]+$/;

export function validateChironPayload(p: ChironPayload, ctx: ValidationContext = {}): ValidationResult {
  const issues: ValidationIssue[] = [];
  const add = (field: string, message: string, code?: string) => issues.push({ field, message, code });
  const now = (ctx.now ?? new Date()).getTime();
  const rit = (p?.rit ?? {}) as any;

  // Technische vereisten / syntax
  if (!p?.ritnummer) add('ritnummer', 'ritnummer ontbreekt', 'CH0102');
  else if (p.ritnummer.length > 50) add('ritnummer', 'ritnummer mag maximaal 50 tekens zijn');
  if (!p?.status) add('status', 'status ontbreekt', 'CH0103');
  else if (!CHIRON_STATUSES.includes(p.status)) add('status', 'status moet reservatie, vertrek of aankomst zijn', 'CH1202');
  if (!p?.broncreatiedatum) add('broncreatiedatum', 'broncreatiedatum ontbreekt', 'CH1111');
  else if (!ISO_UTC_RE.test(p.broncreatiedatum)) add('broncreatiedatum', 'broncreatiedatum moet YYYY-MM-DDThh:mm:ssZ zijn', 'CH1111');

  const aanbieder = rit?.taxibedrijf?.aanbieder;
  if (!aanbieder?.registratie) add('rit.taxibedrijf.aanbieder.registratie', 'registratie (KBO) ontbreekt', 'CH0101');
  else if (!/^\d{10}$/.test(aanbieder.registratie)) add('rit.taxibedrijf.aanbieder.registratie', 'registratie moet 10 cijfers zijn', 'CH0101');
  if (!aanbieder?.naam) add('rit.taxibedrijf.aanbieder.naam', 'naam taxibedrijf ontbreekt', 'CH1110');

  // Legacy (foute) plaatsing mag nooit meer voorkomen
  if (rit.contract !== undefined) add('rit.contract', 'contract hoort in rit.taxibedrijf.contract');
  if (rit.subregistratie !== undefined) add('rit.subregistratie', 'subregistratie hoort in rit.taxibedrijf.aanbieder.subregistratie');

  const contract = getPath(rit, CHIRON_PLACEMENT.contract);
  const sub = getPath(rit, CHIRON_PLACEMENT.subregistratie);
  if (contract && sub) add('rit.taxibedrijf', 'contract en subregistratie mogen nooit samen');

  const kostprijs = rit?.kostprijs?.waarde;
  const hasKostprijs = kostprijs !== undefined && kostprijs !== null;
  if (hasKostprijs && (typeof kostprijs !== 'number' || !Number.isFinite(kostprijs) || kostprijs < 0)) {
    add('rit.kostprijs.waarde', 'kostprijs moet een getal ≥ 0 zijn', 'CH1109');
  }
  if (hasKostprijs && kostprijs === 0) {
    if (!contract?.contractnummer) add('rit.taxibedrijf.contract.contractnummer', 'kostprijs 0: contractnummer verplicht', 'CH1112');
    if (!contract?.contractant) add('rit.taxibedrijf.contract.contractant', 'kostprijs 0: contractant verplicht', 'CH1113');
  }
  if (sub && !hasKostprijs && (p.status === 'vertrek' || p.status === 'aankomst')) {
    add('rit.kostprijs.waarde', 'bij subregistratie is de afgesproken kostprijs verplicht, ook bij vertrek', 'CH1109');
  }

  if (p?.status === 'vertrek' || p?.status === 'aankomst') {
    const plate = rit?.voertuig?.nummerplaat;
    if (!plate) add('rit.voertuig.nummerplaat', 'nummerplaat ontbreekt', 'CH1100');
    else {
      if (!ALNUM_RE.test(plate)) add('rit.voertuig.nummerplaat', 'nummerplaat mag enkel letters en cijfers bevatten', 'CH1212');
      if (plate.length < CHIRON_MIN_PLATE_LENGTH) add('rit.voertuig.nummerplaat', `nummerplaat moet minstens ${CHIRON_MIN_PLATE_LENGTH} tekens hebben`, 'CH1211');
    }
    const pas = rit?.uitvoerder?.bestuurderspasnummer;
    if (!pas) add('rit.uitvoerder.bestuurderspasnummer', 'bestuurderspasnummer ontbreekt', 'CH1101');
    else if (!ALNUM_RE.test(pas)) add('rit.uitvoerder.bestuurderspasnummer', 'bestuurderspasnummer mag enkel letters en cijfers bevatten');

    const vt = checkTime(rit?.vertrektijdstip, 'rit.vertrektijdstip', 'CH1102', 'CH1403', now, add);
    checkPoint(rit?.vertrekpunt, 'rit.vertrekpunt', 'CH1103', 'CH1104', add);

    if (vt != null) {
      const cs = ctx.contractStart ? new Date(ctx.contractStart).getTime() : null;
      // Einddatum (YYYY-MM-DD) is inclusief: geldig tot het einde van die dag.
      const ceRaw = ctx.contractEnd;
      const ce = ceRaw
        ? (typeof ceRaw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ceRaw)
            ? new Date(`${ceRaw}T23:59:59.999Z`).getTime() + 2 * 3600_000 // Europe/Brussels marge
            : new Date(ceRaw).getTime())
        : null;
      if (contract && cs != null && !isNaN(cs) && vt < cs) add('rit.vertrektijdstip', 'vertrektijdstip ligt vóór de startdatum van het contract', 'CH1401');
      if (contract && ce != null && !isNaN(ce) && vt > ce) add('rit.vertrektijdstip', 'vertrektijdstip ligt na de einddatum van het contract', 'CH1407');
      if (hasKostprijs && kostprijs === 0 && contract) {
        if (ctx.contractConfirmed !== true) add('rit.taxibedrijf.contract', 'kostprijs 0: contract niet bevestigd als geregistreerd in het Chiron-portaal');
        if (ctx.contractConfirmed === true && (!ctx.contractStart || !ctx.contractEnd)) add('rit.taxibedrijf.contract', 'kostprijs 0: contractperiode ontbreekt');
      }
    }

    if (p.status === 'aankomst') {
      const at = checkTime(rit?.aankomsttijdstip, 'rit.aankomsttijdstip', 'CH1105', 'CH1404', now, add);
      checkPoint(rit?.aankomstpunt, 'rit.aankomstpunt', 'CH1106', 'CH1107', add);
      if (vt != null && at != null && vt > at) add('rit.vertrektijdstip', 'vertrektijdstip ligt na aankomsttijdstip', 'CH1405');
      const afstand = rit?.afstand?.waarde;
      if (typeof afstand !== 'number' || !Number.isFinite(afstand) || afstand < 0) add('rit.afstand.waarde', 'afstand ontbreekt of is ongeldig', 'CH1108');
      if (!hasKostprijs) add('rit.kostprijs.waarde', 'kostprijs ontbreekt', 'CH1109');
    }
  }

  return { valid: issues.length === 0, errors: issues.map((i) => (i.code ? `${i.code}: ${i.message}` : i.message)), issues };
}

function checkTime(
  value: unknown, field: string, missingCode: string, tooOldCode: string, now: number,
  add: (f: string, m: string, c?: string) => void,
): number | null {
  if (!value) { add(field, `${field.split('.').pop()} ontbreekt`, missingCode); return null; }
  if (typeof value !== 'string' || !ISO_UTC_RE.test(value)) { add(field, 'tijdstip moet YYYY-MM-DDThh:mm:ssZ zijn', missingCode); return null; }
  const t = new Date(value).getTime();
  if (now - t > CHIRON_MAX_AGE_MS) add(field, 'tijdstip ligt meer dan 5 dagen in het verleden', tooOldCode);
  if (t - now > CHIRON_FUTURE_TOLERANCE_MS) add(field, 'tijdstip ligt in de toekomst');
  return t;
}

function checkPoint(
  point: any, field: string, lngCode: string, latCode: string,
  add: (f: string, m: string, c?: string) => void,
) {
  const lng = point?.lengtegraad;
  const lat = point?.breedtegraad;
  const lngOk = typeof lng === 'number' && Number.isFinite(lng);
  const latOk = typeof lat === 'number' && Number.isFinite(lat);
  if (!lngOk) add(`${field}.lengtegraad`, 'lengtegraad ontbreekt', lngCode);
  if (!latOk) add(`${field}.breedtegraad`, 'breedtegraad ontbreekt', latCode);
  if (!lngOk || !latOk) return;
  if (lng < -180 || lng > 180) add(`${field}.lengtegraad`, 'lengtegraad moet tussen -180 en 180 liggen');
  if (lat < -90 || lat > 90) add(`${field}.breedtegraad`, 'breedtegraad moet tussen -90 en 90 liggen');
  if (lng === 0 && lat === 0) { add(field, 'coördinaten 0,0 zijn ongeldig (geen GPS-positie)'); return; }
  const b = CHIRON_EUROPE_BOUNDS;
  if (lng < b.minLng || lng > b.maxLng || lat < b.minLat || lat > b.maxLat) add(field, 'coördinaten liggen buiten Europa', 'CH1408');
}

// ============= RESPONSE PARSER =============

import {
  aggregateChironState,
  classifyChironFout,
  getChironErrorInfo,
  isDeliveredState,
  type ChironFoutCategory,
  type ChironMessageState,
} from './chiron-error-codes.ts';

export interface ChironFoutItem {
  code: string | null;
  type: string | null;
  message: string | null;
  uniekNummer: string | null;
  category: ChironFoutCategory;
  /** Officiële NL-uitleg (of "onbekende code"). */
  explanation: string;
}

export interface ChironParsedResponse {
  /** Eindtoestand volgens de officiële foutenlijst. */
  state: ChironMessageState;
  /** true bij sent / sent_with_warnings: het bericht telt als verzonden. */
  success: boolean;
  httpStatus: number;
  /** Alle CH-codes uit fouten[] (ook Updates/Syntax), voor audit. */
  allCodes: string[];
  /** Codes die actie vragen (alles behalve Update). */
  errorCodes: string[];
  hardErrors: ChironFoutItem[];   // rejected / sequence / needs_correction
  warnings: ChironFoutItem[];     // Syntax (verzonden, met melding)
  notices: ChironFoutItem[];      // Update (informatief)
  /** Zelfde payload opnieuw sturen heeft geen zin (rejected / needs_correction). */
  hasPermanentError: boolean;
  errorMessage: string | null;
  rawResponse: unknown;
  rawText: string;
}

/**
 * Parse een HTTP-200-antwoord van de rit-API. Classificatie op het `type`-veld,
 * met de code als fallback (zie chiron-error-codes.ts). HTTP-fouten horen hier
 * niet thuis: die worden in sendChironMessage als ChironHttpError gegooid.
 */
export function parseChironResponse(httpStatus: number, body: string): ChironParsedResponse {
  let parsed: any = null;
  try {
    parsed = body ? JSON.parse(body) : null;
  } catch {
    parsed = { raw: body };
  }

  const foutenRaw: any[] = Array.isArray(parsed?.fouten) ? parsed.fouten : [];
  const items: ChironFoutItem[] = foutenRaw.map((f) => {
    const obj = typeof f === 'string' ? { code: /^CH\d{4}$/.test(f) ? f : null, message: f } : (f ?? {});
    const code = typeof obj.code === 'string' ? obj.code : null;
    const type = typeof obj.type === 'string' ? obj.type : null;
    const message = typeof obj.message === 'string' ? obj.message : null;
    const uniekNummer = obj.uniekNummer != null ? String(obj.uniekNummer) : null;
    const category = classifyChironFout({ code, type });
    const explanation = code ? getChironErrorInfo(code).message : (message ?? 'Chiron-fout zonder code');
    return { code, type, message, uniekNummer, category, explanation };
  });

  const httpOk = httpStatus >= 200 && httpStatus < 300;
  const state: ChironMessageState = httpOk ? aggregateChironState(items.map((i) => i.category)) : 'rejected';
  const hardErrors = items.filter((i) => i.category === 'rejected' || i.category === 'sequence' || i.category === 'needs_correction');
  const warnings = items.filter((i) => i.category === 'warning');
  const notices = items.filter((i) => i.category === 'update');
  const codesOf = (xs: ChironFoutItem[]) => xs.map((e) => e.code).filter((c): c is string => !!c);

  let errorMessage: string | null = null;
  if (!isDeliveredState(state)) {
    errorMessage = hardErrors.length > 0
      ? hardErrors.map((e) => (e.code ? `${e.code}: ${e.explanation}` : e.explanation)).join('; ')
      : `Chiron API HTTP ${httpStatus}: ${body.slice(0, 300)}`;
  }

  return {
    state,
    success: isDeliveredState(state),
    httpStatus,
    allCodes: codesOf(items),
    errorCodes: codesOf([...hardErrors, ...warnings]),
    hardErrors,
    warnings,
    notices,
    hasPermanentError: state === 'rejected' || state === 'needs_correction',
    errorMessage,
    rawResponse: parsed,
    rawText: body,
  };
}
