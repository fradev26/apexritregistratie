/**
 * Client-side kopie van bekende Chiron foutcodes (CH11xx / CH12xx) met NL omschrijving.
 * Bron: Chiron Technische Handleiding r3.0. Sync met
 * `supabase/functions/_shared/chiron-error-codes.ts`.
 */
export const CHIRON_ERROR_CODES: Record<string, string> = {
  CH1101: 'Ritnummer ontbreekt of ongeldig',
  CH1102: 'Vertrektijdstip ontbreekt of komt niet overeen',
  CH1103: 'Vertrekpunt (lengte/breedtegraad) ontbreekt',
  CH1104: 'Vertrekgegevens incompleet',
  CH1105: 'Aankomsttijdstip ontbreekt',
  CH1106: 'Aankomstpunt (lengte/breedtegraad) ontbreekt',
  CH1107: 'Status sequencing fout (aankomst zonder vertrek)',
  CH1108: 'Afstand (rit.afstand.waarde) ontbreekt of ongeldig',
  CH1109: 'Kostprijs (rit.kostprijs.waarde) ontbreekt of ongeldig',
  CH1110: 'Contract verplicht wanneer kostprijs = 0',
  CH1111: 'Contract en subregistratie mogen niet gecombineerd worden',
  CH1112: 'Bestuurderspasnummer ontbreekt of ongeldig',
  CH1113: 'KBO/registratie ontbreekt of ongeldig',
  CH1201: 'Duplicate status update voor dit ritnummer',
  CH1202: 'Ritnummer reeds afgesloten',
  CH1203: 'Onbekende taxibedrijf-registratie',
  CH1204: 'Ongeldige timestamp (geen ISO 8601 UTC)',
  CH1205: 'Coordinaten buiten geldige range (EPSG:4326)',
  CH1212: 'Nummerplaat bevat ongeldige tekens',
};

export function describeChironError(code: string): string {
  return CHIRON_ERROR_CODES[code] ?? `Onbekende Chiron foutcode (${code})`;
}
