/**
 * Bekende Chiron foutcodes (CH11xx / CH12xx / CH13xx / CH14xx) met NL omschrijving + severity.
 * Bron: Chiron Technische Handleiding r3.0 + MOW autorisatie reeks.
 *
 * severity:
 *   - 'notice'    : Chiron heeft de rit geaccepteerd; een veldwaarde is bijgewerkt.
 *                   Blokkeert nooit de afronding.
 *   - 'transient' : Tijdelijke fout — opnieuw proberen is zinvol (netwerk, token).
 *   - 'permanent' : Rit is niet meer verwerkbaar; lokaal afsluiten met is_error=true.
 *   - 'validation': Payload-fout die corrigeerbaar is voor het opnieuw verzenden.
 */
export type ChironErrorSeverity = 'notice' | 'transient' | 'permanent' | 'validation';

export interface ChironErrorInfo {
  message: string;
  hint?: string;
  severity: ChironErrorSeverity;
}

export const CHIRON_ERROR_CODES: Record<string, ChironErrorInfo> = {
  // 11xx — payload validatie
  CH1101: { message: 'Ritnummer ontbreekt of ongeldig', severity: 'validation' },
  CH1102: { message: 'Vertrektijdstip ontbreekt of komt niet overeen', severity: 'validation' },
  CH1103: { message: 'Vertrekpunt (lengte/breedtegraad) ontbreekt', severity: 'validation' },
  CH1104: { message: 'Vertrekgegevens incompleet', severity: 'validation' },
  CH1105: { message: 'Aankomsttijdstip ontbreekt', severity: 'validation' },
  CH1106: { message: 'Aankomstpunt (lengte/breedtegraad) ontbreekt', severity: 'validation' },
  CH1107: { message: 'Status sequencing fout (aankomst zonder vertrek)', severity: 'permanent' },
  CH1108: { message: 'Afstand ontbreekt of ongeldig', hint: 'Vul een geldige afstand in km in.', severity: 'validation' },
  CH1109: { message: 'Kostprijs ontbreekt of ongeldig', hint: 'Vul een geldige prijs in EUR in.', severity: 'validation' },
  CH1110: { message: 'Contract verplicht wanneer kostprijs = 0', hint: 'Voeg contractnummer + contractant toe of gebruik een prijs > 0.', severity: 'validation' },
  CH1111: { message: 'Contract en subregistratie mogen niet gecombineerd worden', severity: 'validation' },
  CH1112: { message: 'Bestuurderspasnummer ontbreekt of ongeldig', severity: 'validation' },
  CH1113: { message: 'KBO/registratie ontbreekt of ongeldig', severity: 'validation' },
  // 12xx — protocol / duplicaten
  CH1201: { message: 'Duplicate status update voor dit ritnummer', severity: 'permanent' },
  CH1202: { message: 'Ritnummer reeds afgesloten', severity: 'permanent' },
  CH1203: { message: 'Onbekende taxibedrijf-registratie', hint: 'KBO-nummer is niet bekend bij MOW. Controleer registratie.', severity: 'permanent' },
  CH1204: { message: 'Ongeldige timestamp (geen ISO 8601 UTC)', severity: 'validation' },
  CH1205: { message: 'Coordinaten buiten geldige range (EPSG:4326)', severity: 'validation' },
  CH1212: { message: 'Nummerplaat bevat ongeldige tekens', severity: 'validation' },
  // 13xx — Update-notices (informatief; Chiron heeft rit geaccepteerd en enkel een veld
  // bijgewerkt t.o.v. een eerdere melding).  Blokkeren de afronding NOOIT.
  CH1301: { message: 'Authenticatie mislukt', hint: 'Controleer client_id en client_secret bij MOW.', severity: 'transient' },
  CH1302: { message: 'Token verlopen of ongeldig', hint: 'Probeer opnieuw; als het probleem blijft, controleer credentials.', severity: 'transient' },
  CH1303: { message: 'Onvoldoende rechten voor deze actie', hint: 'Contacteer MOW om de juiste scopes toe te kennen.', severity: 'permanent' },
  CH1304: { message: 'Aankomsttijdstip is bijgewerkt (informatief)', severity: 'notice' },
  CH1305: { message: 'Vertrektijdstip is bijgewerkt (informatief)', severity: 'notice' },
  CH1306: { message: 'Kostprijs of afstand is bijgewerkt (informatief)', severity: 'notice' },
  CH1307: { message: 'Aankomst lengtegraad is bijgewerkt (informatief)', severity: 'notice' },
  CH1308: { message: 'Aankomst breedtegraad is bijgewerkt (informatief)', severity: 'notice' },
  CH1309: { message: 'Vertrekpunt is bijgewerkt (informatief)', severity: 'notice' },
  // 14xx — Inhoudelijke afwijzingen
  CH1401: { message: 'Aankomsttijdstip ligt vóór vertrektijdstip', severity: 'permanent' },
  CH1402: { message: 'Aankomsttijdstip ligt in de toekomst', severity: 'validation' },
  CH1403: {
    message: 'Vertrektijdstip ligt meer dan 5 dagen in het verleden',
    hint: 'Chiron accepteert geen aankomstmelding meer voor deze rit. Rit wordt lokaal afgesloten met foutmarkering.',
    severity: 'permanent',
  },
};

export function describeChironError(code: string): string {
  const info = CHIRON_ERROR_CODES[code];
  if (!info) return `Onbekende Chiron foutcode (${code})`;
  return info.hint ? `${info.message} — ${info.hint}` : info.message;
}

export function getChironErrorInfo(code: string): ChironErrorInfo {
  return CHIRON_ERROR_CODES[code] ?? { message: `Onbekende Chiron foutcode (${code})`, severity: 'transient' };
}

/** Classificeer een `fouten[]`-item op basis van Chiron's `type`-veld.  Fallback op codetabel. */
export function classifyChironFout(fout: { code?: string; type?: string }): ChironErrorSeverity {
  const t = (fout?.type ?? '').toLowerCase();
  if (t === 'update') return 'notice';
  if (t === 'authenticatie' || t === 'autorisatie') return 'permanent';
  if (t === 'structureel') return 'validation';
  if (t === 'inhoudelijk') return 'permanent';
  const code = fout?.code;
  if (code && CHIRON_ERROR_CODES[code]) return CHIRON_ERROR_CODES[code].severity;
  return 'permanent';
}

export const PERMANENT_SEVERITIES: ReadonlySet<ChironErrorSeverity> = new Set(['permanent', 'validation']);
