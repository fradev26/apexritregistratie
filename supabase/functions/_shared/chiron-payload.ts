/**
 * Chiron Taxirit API r3.0 — payload builders, validator en response parser.
 * Eén autoritatieve module voor alle edge functions die met Chiron praten.
 *
 * Strict schema-first: geen extra velden, exacte nesting per handleiding.
 */

import { describeChironError } from './chiron-error-codes.ts';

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

export interface ChironParsedResponse {
  success: boolean;          // true alleen als HTTP 2xx EN fouten[].length === 0
  httpStatus: number;
  errorCodes: string[];
  errorMessage: string | null;
  rawResponse: unknown;
  rawText: string;
}

/**
 * Parse Chiron response. Een HTTP 200 betekent NIET automatisch success —
 * als `fouten[]` items bevat, beschouw als failed.
 */
export function parseChironResponse(httpStatus: number, body: string): ChironParsedResponse {
  let parsed: any = null;
  try {
    parsed = body ? JSON.parse(body) : null;
  } catch {
    parsed = { raw: body };
  }

  const fouten: any[] = Array.isArray(parsed?.fouten) ? parsed.fouten : [];
  const errorCodes: string[] = fouten
    .map((f) => (typeof f === 'string' ? f : f?.code ?? f?.foutcode ?? null))
    .filter((c): c is string => typeof c === 'string' && /^CH\d{3,4}$/.test(c));

  const httpOk = httpStatus >= 200 && httpStatus < 300;
  const success = httpOk && errorCodes.length === 0 && fouten.length === 0;

  let errorMessage: string | null = null;
  if (!success) {
    if (errorCodes.length > 0) {
      errorMessage = errorCodes.map((c) => `${c}: ${describeChironError(c)}`).join('; ');
    } else if (!httpOk) {
      errorMessage = `Chiron API HTTP ${httpStatus}: ${body.slice(0, 300)}`;
    } else if (fouten.length > 0) {
      errorMessage = `Chiron rapporteerde ${fouten.length} fout(en) zonder bekende code`;
    }
  }

  return {
    success,
    httpStatus,
    errorCodes,
    errorMessage,
    rawResponse: parsed,
    rawText: body,
  };
}
