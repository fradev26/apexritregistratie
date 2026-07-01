/**
 * Chiron Taxirit API r3.0 — payload builders, validator en response parser.
 * Eén autoritatieve module voor alle edge functions die met Chiron praten.
 *
 * Strict schema-first: geen extra velden, exacte nesting per handleiding.
 */

// Response parser importeert error-codes lokaal om circular imports te vermijden.

// ============= TYPES =============

export type ChironStatus = 'reservatie' | 'vertrek' | 'aankomst';

export interface ChironBaseInput {
  ritnummer: string;
  kboNummer: string;          // 10-digit registratie
  bedrijfsnaam: string;
  broncreatiedatum?: string;  // ISO; default = now
}

export interface ChironVertrekInput extends ChironBaseInput {
  nummerplaat: string;
  bestuurderspasnummer: string;
  vertrektijdstip: string;
  vertrekLat: number;
  vertrekLng: number;
  contractnummer?: string | null;
  contractant?: string | null;
  subregistratie?: string | null;
}

export interface ChironAankomstInput extends ChironVertrekInput {
  aankomsttijdstip: string;
  aankomstLat: number;
  aankomstLng: number;
  afstandKm: number;          // verplicht bij aankomst
  kostprijsEur: number;       // verplicht bij aankomst (0 toegestaan met contract)
}

export interface ChironPayload {
  status: ChironStatus;
  ritnummer: string;
  broncreatiedatum: string;
  rit: Record<string, unknown>;
}

// ============= FORMATTERS =============

/**
 * ISO 8601 UTC met seconde-precisie en `Z` suffix.
 * Voorbeeld: "2020-05-03T12:00:00Z"
 */
export function formatChironDateTime(input: string | Date): string {
  const date = input instanceof Date ? input : new Date(input);
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid datetime: ${String(input)}`);
  }
  return date.toISOString().slice(0, 19) + 'Z';
}

/** EPSG:4326 decimal degrees — minimaal 5 decimalen. */
export function formatGeo(coord: number): number {
  return Math.round(coord * 100000) / 100000;
}

/** Kilometers met 3 decimalen. */
export function formatAfstand(km: number): number {
  return Math.round(km * 1000) / 1000;
}

/** Euro met 2 decimalen. */
export function formatKostprijs(eur: number): number {
  return Math.round(eur * 100) / 100;
}

/** Strip non-alfanumerieke karakters van nummerplaat (CH1212 fix). */
export function normalizeLicensePlate(plate: string): string {
  return plate.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

// ============= BUILDERS =============

function buildContractOrSubregistratie(
  rit: Record<string, unknown>,
  input: { contractnummer?: string | null; contractant?: string | null; subregistratie?: string | null },
) {
  if (input.contractnummer && input.contractant) {
    rit.contract = {
      contractnummer: input.contractnummer,
      contractant: input.contractant,
    };
  } else if (input.subregistratie) {
    rit.subregistratie = input.subregistratie;
  }
}

export function buildReservatiePayload(input: ChironBaseInput): ChironPayload {
  return {
    status: 'reservatie',
    ritnummer: input.ritnummer,
    broncreatiedatum: formatChironDateTime(input.broncreatiedatum ?? new Date()),
    rit: {
      taxibedrijf: {
        aanbieder: {
          registratie: input.kboNummer,
          naam: input.bedrijfsnaam,
        },
      },
    },
  };
}

export function buildVertrekPayload(input: ChironVertrekInput): ChironPayload {
  const rit: Record<string, unknown> = {
    taxibedrijf: {
      aanbieder: {
        registratie: input.kboNummer,
        naam: input.bedrijfsnaam,
      },
    },
    voertuig: {
      nummerplaat: normalizeLicensePlate(input.nummerplaat),
    },
    uitvoerder: {
      bestuurderspasnummer: input.bestuurderspasnummer,
    },
    vertrektijdstip: formatChironDateTime(input.vertrektijdstip),
    vertrekpunt: {
      lengtegraad: formatGeo(input.vertrekLng),
      breedtegraad: formatGeo(input.vertrekLat),
    },
  };
  buildContractOrSubregistratie(rit, input);

  return {
    status: 'vertrek',
    ritnummer: input.ritnummer,
    broncreatiedatum: formatChironDateTime(input.broncreatiedatum ?? new Date()),
    rit,
  };
}

export function buildAankomstPayload(input: ChironAankomstInput): ChironPayload {
  const rit: Record<string, unknown> = {
    taxibedrijf: {
      aanbieder: {
        registratie: input.kboNummer,
        naam: input.bedrijfsnaam,
      },
    },
    voertuig: {
      nummerplaat: normalizeLicensePlate(input.nummerplaat),
    },
    uitvoerder: {
      bestuurderspasnummer: input.bestuurderspasnummer,
    },
    vertrektijdstip: formatChironDateTime(input.vertrektijdstip),
    vertrekpunt: {
      lengtegraad: formatGeo(input.vertrekLng),
      breedtegraad: formatGeo(input.vertrekLat),
    },
    aankomsttijdstip: formatChironDateTime(input.aankomsttijdstip),
    aankomstpunt: {
      lengtegraad: formatGeo(input.aankomstLng),
      breedtegraad: formatGeo(input.aankomstLat),
    },
    afstand: {
      waarde: formatAfstand(input.afstandKm),
    },
    kostprijs: {
      waarde: formatKostprijs(input.kostprijsEur),
    },
  };
  buildContractOrSubregistratie(rit, input);

  return {
    status: 'aankomst',
    ritnummer: input.ritnummer,
    broncreatiedatum: formatChironDateTime(input.broncreatiedatum ?? new Date()),
    rit,
  };
}

// ============= VALIDATOR =============

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

const ISO_UTC_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

export function validateChironPayload(p: ChironPayload): ValidationResult {
  const errors: string[] = [];

  if (!p.ritnummer || p.ritnummer.length === 0) errors.push('ritnummer is verplicht');
  if (p.ritnummer && p.ritnummer.length > 50) errors.push('ritnummer mag maximaal 50 karakters zijn');
  if (!ISO_UTC_RE.test(p.broncreatiedatum)) errors.push('broncreatiedatum moet ISO 8601 UTC zijn (YYYY-MM-DDTHH:mm:ssZ)');

  const rit = p.rit as any;
  const aanbieder = rit?.taxibedrijf?.aanbieder;
  if (!aanbieder?.registratie || !/^\d{10}$/.test(aanbieder.registratie)) {
    errors.push('rit.taxibedrijf.aanbieder.registratie moet een 10-cijferig KBO-nummer zijn');
  }
  if (!aanbieder?.naam) errors.push('rit.taxibedrijf.aanbieder.naam is verplicht');

  // Mutual exclusion contract <-> subregistratie
  if (rit?.contract && rit?.subregistratie) {
    errors.push('rit.contract en rit.subregistratie mogen NOOIT gecombineerd worden');
  }

  if (p.status === 'vertrek' || p.status === 'aankomst') {
    if (!rit?.voertuig?.nummerplaat) errors.push('rit.voertuig.nummerplaat is verplicht');
    if (!rit?.uitvoerder?.bestuurderspasnummer) errors.push('rit.uitvoerder.bestuurderspasnummer is verplicht');
    if (!ISO_UTC_RE.test(rit?.vertrektijdstip ?? '')) errors.push('rit.vertrektijdstip moet ISO 8601 UTC zijn');
    validateGeo(rit?.vertrekpunt, 'vertrekpunt', errors);
  }

  if (p.status === 'aankomst') {
    if (!ISO_UTC_RE.test(rit?.aankomsttijdstip ?? '')) errors.push('rit.aankomsttijdstip moet ISO 8601 UTC zijn');
    validateGeo(rit?.aankomstpunt, 'aankomstpunt', errors);

    const afstand = rit?.afstand?.waarde;
    if (typeof afstand !== 'number' || afstand < 0) {
      errors.push('rit.afstand.waarde is verplicht (kilometer, 3 decimalen)');
    }

    const kostprijs = rit?.kostprijs?.waarde;
    if (typeof kostprijs !== 'number' || kostprijs < 0) {
      errors.push('rit.kostprijs.waarde is verplicht (euro, 2 decimalen)');
    }

    // Business rule: kostprijs=0 -> contract verplicht
    if (typeof kostprijs === 'number' && kostprijs === 0 && !rit?.contract) {
      errors.push('Wanneer kostprijs = 0, is rit.contract (contractnummer + contractant) verplicht');
    }
  }

  return { valid: errors.length === 0, errors };
}

function validateGeo(point: any, label: string, errors: string[]) {
  const lng = point?.lengtegraad;
  const lat = point?.breedtegraad;
  if (typeof lng !== 'number' || lng < -180 || lng > 180) {
    errors.push(`rit.${label}.lengtegraad moet tussen -180 en 180 liggen`);
  }
  if (typeof lat !== 'number' || lat < -90 || lat > 90) {
    errors.push(`rit.${label}.breedtegraad moet tussen -90 en 90 liggen`);
  }
}

// ============= RESPONSE PARSER =============

import { classifyChironFout, describeChironError as _describe, PERMANENT_SEVERITIES } from './chiron-error-codes.ts';

export interface ChironFoutItem {
  code: string | null;
  type: string | null;
  message: string | null;
  severity: 'notice' | 'transient' | 'permanent' | 'validation';
}

export interface ChironParsedResponse {
  success: boolean;                  // true als HTTP 2xx EN geen hardErrors (Update-notices zijn OK)
  httpStatus: number;
  errorCodes: string[];              // codes van hardErrors (backwards-compat voor logging)
  hardErrors: ChironFoutItem[];      // blokkeren de rit
  notices: ChironFoutItem[];         // informatief; rit is geaccepteerd
  hasPermanentError: boolean;        // client-hint: geen retry, lokaal afsluiten met is_error
  errorMessage: string | null;
  rawResponse: unknown;
  rawText: string;
}

/**
 * Parse Chiron response. Chiron classificeert `fouten[]` via `type`:
 *   - `Update`      → informatief (veldwaarde bijgewerkt); rit is verwerkt.
 *   - `Inhoudelijk` → businessregel-afwijzing (permanent).
 *   - `Structureel` → payloadfout (validation).
 *   - `Authenticatie`/`Autorisatie` → auth-probleem.
 * Alleen non-Update items maken de call falend.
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
    if (typeof f === 'string') {
      return { code: /^CH\d{3,4}$/.test(f) ? f : null, type: null, message: f, severity: classifyChironFout({ code: f }) };
    }
    const code = typeof f?.code === 'string' ? f.code : (typeof f?.foutcode === 'string' ? f.foutcode : null);
    const type = typeof f?.type === 'string' ? f.type : null;
    const message = typeof f?.message === 'string' ? f.message : null;
    return { code, type, message, severity: classifyChironFout({ code: code ?? undefined, type: type ?? undefined }) };
  });

  const notices = items.filter((i) => i.severity === 'notice');
  const hardErrors = items.filter((i) => i.severity !== 'notice');

  const httpOk = httpStatus >= 200 && httpStatus < 300;
  const success = httpOk && hardErrors.length === 0;
  const hasPermanentError = hardErrors.some((e) => PERMANENT_SEVERITIES.has(e.severity));

  const errorCodes: string[] = hardErrors
    .map((e) => e.code)
    .filter((c): c is string => typeof c === 'string' && /^CH\d{3,4}$/.test(c));

  let errorMessage: string | null = null;
  if (!success) {
    if (hardErrors.length > 0) {
      errorMessage = hardErrors
        .map((e) => e.code ? `${e.code}: ${e.message ?? _describe(e.code)}` : (e.message ?? 'Chiron fout zonder code'))
        .join('; ');
    } else if (!httpOk) {
      errorMessage = `Chiron API HTTP ${httpStatus}: ${body.slice(0, 300)}`;
    }
  }

  return {
    success,
    httpStatus,
    errorCodes,
    hardErrors,
    notices,
    hasPermanentError,
    errorMessage,
    rawResponse: parsed,
    rawText: body,
  };
}
