/**
 * ENIGE bron van waarheid voor Chiron-foutcodes (Foutenlijst r3.0).
 * Dit bestand wordt ook door de frontend geïmporteerd (src/lib/chiron-error-codes.ts
 * re-exporteert het), dus: GEEN imports, geen Deno-API's.
 *
 * Classificatie (opdracht fase 2.2):
 *   - Technische vereisten (CH0101–0106) + CH1202 → 'rejected'   (bericht niet verwerkt)
 *   - Volgorde (CH1000–1002)                        → 'sequence'   (eerst het eerdere bericht sturen)
 *   - Volledigheid / Inhoudelijk                    → 'needs_correction'
 *   - Syntax (behalve CH1202)                       → 'warning'    (verzonden, met melding)
 *   - Update (CH1300–1313)                          → 'update'     (informatief, verzonden)
 *   - Onbekend type én onbekende code               → 'needs_correction' (nooit stil negeren)
 */

export type ChironFoutType =
  | 'Technische vereisten'
  | 'Volgorde'
  | 'Volledigheid'
  | 'Syntax'
  | 'Update'
  | 'Inhoudelijk';

export type ChironFoutCategory = 'rejected' | 'sequence' | 'needs_correction' | 'warning' | 'update';

/** Eindtoestand van één verzonden bericht (zelfde namen als de outbox in fase 3). */
export type ChironMessageState =
  | 'sent'
  | 'sent_with_warnings'
  | 'needs_correction'
  | 'rejected'
  | 'sequence_error';

export interface ChironErrorInfo {
  code: string;
  type: ChironFoutType;
  /** Nederlandstalige betekenis uit de officiële lijst. */
  message: string;
  /** Wat de manager moet doen. */
  hint?: string;
}

const def = (code: string, type: ChironFoutType, message: string, hint?: string): ChironErrorInfo =>
  ({ code, type, message, hint });

const HINT_REJECTED = 'Bericht werd door Chiron afgekeurd en niet verwerkt. Corrigeer en verstuur opnieuw.';
const HINT_ORDER = 'Het eerdere bericht van deze rit moet eerst verzonden worden.';
const HINT_FIX = 'Rit is ontvangen maar bevat een fout. Corrigeer de rit; daarna wordt een nieuw bericht verstuurd.';
const HINT_SYNTAX = 'Rit geldt als verzonden; Chiron heeft de waarde aangepast.';
const HINT_UPDATE = 'Informatief: Chiron heeft een eerder bericht bijgewerkt.';

export const CHIRON_ERROR_CODES: Record<string, ChironErrorInfo> = Object.fromEntries(
  [
    def('CH0101', 'Technische vereisten', 'Registratie (KBO) ontbreekt', HINT_REJECTED),
    def('CH0102', 'Technische vereisten', 'Ritnummer ontbreekt', HINT_REJECTED),
    def('CH0103', 'Technische vereisten', 'Status ontbreekt', HINT_REJECTED),
    def('CH0106', 'Technische vereisten', 'Geauthenticeerd KBO-nummer verschilt van de registratie in het bericht', 'Controleer het KBO-nummer van het bedrijf en de Chiron-koppeling. ' + HINT_REJECTED),
    def('CH1000', 'Volgorde', 'Reservatie ontvangen na vertrek', HINT_ORDER),
    def('CH1001', 'Volgorde', 'Reservatie ontvangen na aankomst', HINT_ORDER),
    def('CH1002', 'Volgorde', 'Vertrek ontvangen na aankomst', HINT_ORDER),
    def('CH1100', 'Volledigheid', 'Nummerplaat ontbreekt', 'Koppel een voertuig met nummerplaat aan de rit. ' + HINT_FIX),
    def('CH1101', 'Volledigheid', 'Bestuurderspas ontbreekt', 'Vul het bestuurderspasnummer van de chauffeur in. ' + HINT_FIX),
    def('CH1102', 'Volledigheid', 'Vertrektijdstip ontbreekt', HINT_FIX),
    def('CH1103', 'Volledigheid', 'Vertrekpunt lengtegraad ontbreekt', HINT_FIX),
    def('CH1104', 'Volledigheid', 'Vertrekpunt breedtegraad ontbreekt', HINT_FIX),
    def('CH1105', 'Volledigheid', 'Aankomsttijdstip ontbreekt', HINT_FIX),
    def('CH1106', 'Volledigheid', 'Aankomstpunt lengtegraad ontbreekt', HINT_FIX),
    def('CH1107', 'Volledigheid', 'Aankomstpunt breedtegraad ontbreekt', HINT_FIX),
    def('CH1108', 'Volledigheid', 'Afstand ontbreekt', HINT_FIX),
    def('CH1109', 'Volledigheid', 'Kostprijs ontbreekt', HINT_FIX),
    def('CH1110', 'Volledigheid', 'Naam taxibedrijf ontbreekt', HINT_FIX),
    def('CH1111', 'Volledigheid', 'Broncreatiedatum ontbreekt', HINT_FIX),
    def('CH1112', 'Volledigheid', 'Kostprijs is 0 maar het contractnummer ontbreekt', HINT_FIX),
    def('CH1113', 'Volledigheid', 'Kostprijs is 0 maar de contractant ontbreekt', HINT_FIX),
    def('CH1202', 'Syntax', 'Status moet reservatie, vertrek of aankomst zijn', HINT_REJECTED),
    def('CH1204', 'Syntax', 'Vertrekpunt lengtegraad: te veel decimalen (max 5, afgekapt)', HINT_SYNTAX),
    def('CH1205', 'Syntax', 'Vertrekpunt breedtegraad: te veel decimalen (max 5, afgekapt)', HINT_SYNTAX),
    def('CH1207', 'Syntax', 'Aankomstpunt lengtegraad: te veel decimalen (max 5, afgekapt)', HINT_SYNTAX),
    def('CH1208', 'Syntax', 'Aankomstpunt breedtegraad: te veel decimalen (max 5, afgekapt)', HINT_SYNTAX),
    def('CH1209', 'Syntax', 'Kostprijs heeft meer dan 2 decimalen (afgerond)', HINT_SYNTAX),
    def('CH1210', 'Syntax', 'Afstand heeft meer dan 3 decimalen (afgerond)', HINT_SYNTAX),
    def('CH1211', 'Syntax', 'Kentekenplaat heeft minder dan 7 tekens', 'Controleer de nummerplaat van het voertuig. ' + HINT_SYNTAX),
    def('CH1212', 'Syntax', 'Kentekenplaat bevat niet-alfanumerieke tekens', 'Controleer de nummerplaat van het voertuig. ' + HINT_SYNTAX),
    def('CH1300', 'Update', 'Broncreatiedatum gewijzigd', HINT_UPDATE),
    def('CH1301', 'Update', 'Nummerplaat gewijzigd', HINT_UPDATE),
    def('CH1302', 'Update', 'Bestuurderspasnummer gewijzigd', HINT_UPDATE),
    def('CH1303', 'Update', 'Vertrektijdstip gewijzigd', HINT_UPDATE),
    def('CH1304', 'Update', 'Aankomsttijdstip gewijzigd', HINT_UPDATE),
    def('CH1305', 'Update', 'Vertrek lengtegraad gewijzigd', HINT_UPDATE),
    def('CH1306', 'Update', 'Vertrek breedtegraad gewijzigd', HINT_UPDATE),
    def('CH1307', 'Update', 'Aankomst lengtegraad gewijzigd', HINT_UPDATE),
    def('CH1308', 'Update', 'Aankomst breedtegraad gewijzigd', HINT_UPDATE),
    def('CH1309', 'Update', 'Afstand gewijzigd', HINT_UPDATE),
    def('CH1310', 'Update', 'Kostprijs gewijzigd', HINT_UPDATE),
    def('CH1311', 'Update', 'Contractnummer gewijzigd', HINT_UPDATE),
    def('CH1312', 'Update', 'Contractant gewijzigd', HINT_UPDATE),
    def('CH1313', 'Update', 'Sub-KBO-nummer gewijzigd', HINT_UPDATE),
    def('CH1400', 'Inhoudelijk', 'Contractnummer niet gekend', 'Registreer het contract in het Chiron-portaal. ' + HINT_FIX),
    def('CH1401', 'Inhoudelijk', 'Vertrektijdstip ligt vóór de startdatum van het contract', HINT_FIX),
    def('CH1402', 'Inhoudelijk', 'Subregistratie heeft niet de verplichte NACE-codes', HINT_FIX),
    def('CH1403', 'Inhoudelijk', 'Vertrektijdstip ligt meer dan 5 dagen in het verleden', HINT_FIX),
    def('CH1404', 'Inhoudelijk', 'Aankomsttijdstip ligt meer dan 5 dagen in het verleden', HINT_FIX),
    def('CH1405', 'Inhoudelijk', 'Vertrektijdstip ligt na het aankomsttijdstip', HINT_FIX),
    def('CH1406', 'Inhoudelijk', 'Contractnummer is niet meer geldig', HINT_FIX),
    def('CH1407', 'Inhoudelijk', 'Vertrektijdstip ligt na de einddatum van het contract', HINT_FIX),
    def('CH1408', 'Inhoudelijk', 'Coördinaten liggen buiten Europa', HINT_FIX),
  ].map((i) => [i.code, i]),
);

const TYPE_ALIASES: Record<string, ChironFoutType> = {
  'technische vereisten': 'Technische vereisten',
  'volgorde': 'Volgorde',
  'volledigheid': 'Volledigheid',
  'syntax': 'Syntax',
  'update': 'Update',
  'inhoudelijk': 'Inhoudelijk',
};

export function normalizeFoutType(type: string | null | undefined): ChironFoutType | null {
  if (!type) return null;
  return TYPE_ALIASES[type.trim().toLowerCase()] ?? null;
}

/** Classificeer één fouten[]-item: eerst op type, anders op code. */
export function classifyChironFout(fout: { code?: string | null; type?: string | null }): ChironFoutCategory {
  const code = fout?.code ?? undefined;
  if (code === 'CH1202') return 'rejected';
  const type = normalizeFoutType(fout?.type) ?? (code ? CHIRON_ERROR_CODES[code]?.type ?? null : null);
  switch (type) {
    case 'Technische vereisten': return 'rejected';
    case 'Volgorde': return 'sequence';
    case 'Volledigheid':
    case 'Inhoudelijk': return 'needs_correction';
    case 'Syntax': return 'warning';
    case 'Update': return 'update';
    default: return 'needs_correction';
  }
}

/** Eindtoestand van een bericht op basis van alle categorieën (zwaarste wint). */
export function aggregateChironState(categories: ChironFoutCategory[]): ChironMessageState {
  if (categories.includes('rejected')) return 'rejected';
  if (categories.includes('sequence')) return 'sequence_error';
  if (categories.includes('needs_correction')) return 'needs_correction';
  if (categories.includes('warning')) return 'sent_with_warnings';
  return 'sent';
}

export function isDeliveredState(state: ChironMessageState): boolean {
  return state === 'sent' || state === 'sent_with_warnings';
}

export function getChironErrorInfo(code: string): ChironErrorInfo {
  return CHIRON_ERROR_CODES[code] ?? {
    code,
    type: 'Inhoudelijk',
    message: `Onbekende Chiron-foutcode (${code})`,
    hint: 'Deze code staat niet in de officiële foutenlijst. Controleer de rit en contacteer support.',
  };
}

export function describeChironError(code: string): string {
  const info = getChironErrorInfo(code);
  return info.hint ? `${info.message} — ${info.hint}` : info.message;
}

// ============= HTTP-fouten (REFERENTIE §C) =============

export type ChironHttpErrorKind =
  | 'config'          // credentials fout → geen retry, alert manager + admin
  | 'token_invalid'   // rit-API: token ongeldig → cache wissen, één nieuwe poging
  | 'transient'       // 5xx / 429 / time-out / netwerk → retry met backoff
  | 'bug';            // "Invalid path or operation" → fout in onze code, alert admin

/**
 * Classificeer een niet-geslaagd HTTP-antwoord van het token-endpoint of de rit-API.
 * Geeft null terug wanneer het antwoord geen HTTP-fout is (rit-API 200).
 */
export function classifyChironHttp(
  stage: 'token' | 'ride',
  httpStatus: number,
  bodyText: string,
): ChironHttpErrorKind | null {
  const b = (bodyText ?? '').toLowerCase();
  if (httpStatus === 429 || httpStatus >= 500) return 'transient';
  if (b.includes('invalid path or operation')) return 'bug';
  if (stage === 'ride') {
    if (httpStatus >= 200 && httpStatus < 300) return null;
    if (b.includes('access token invalid')) return 'token_invalid';
    return 'bug';
  }
  // token-endpoint
  if (httpStatus >= 200 && httpStatus < 300) return null;
  if (b.includes('token id (jti) is already used')) return 'transient'; // nieuwe jti bij volgende poging
  if (b.includes('error generating token')) return 'transient';        // niet gedocumenteerd als config
  // Invalid credentials, Authentication missing, JWT-decodeer-/validatiefouten, expiry → configuratie
  return 'config';
}

export const CHIRON_HTTP_MESSAGES: Record<ChironHttpErrorKind, string> = {
  config: 'De Chiron-koppeling weigert de inloggegevens. Controleer client-ID, secret of sleutel in de API-instellingen.',
  token_invalid: 'Het toegangstoken werd door Chiron geweigerd.',
  transient: 'Chiron is tijdelijk niet bereikbaar. Het bericht wordt later opnieuw verstuurd.',
  bug: 'Onverwachte fout in de Chiron-koppeling. Support is verwittigd.',
};
