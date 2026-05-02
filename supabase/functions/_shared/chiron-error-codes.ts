/**
 * Bekende Chiron foutcodes (CH11xx / CH12xx / CH13xx) met NL omschrijving + actiehint.
 * Bron: Chiron Technische Handleiding r3.0 + MOW autorisatie reeks.
 */
export interface ChironErrorInfo {
  message: string;
  hint?: string;
}

export const CHIRON_ERROR_CODES: Record<string, ChironErrorInfo> = {
  // 11xx — payload validatie
  CH1101: { message: 'Ritnummer ontbreekt of ongeldig' },
  CH1102: { message: 'Vertrektijdstip ontbreekt of komt niet overeen' },
  CH1103: { message: 'Vertrekpunt (lengte/breedtegraad) ontbreekt' },
  CH1104: { message: 'Vertrekgegevens incompleet' },
  CH1105: { message: 'Aankomsttijdstip ontbreekt' },
  CH1106: { message: 'Aankomstpunt (lengte/breedtegraad) ontbreekt' },
  CH1107: { message: 'Status sequencing fout (aankomst zonder vertrek)' },
  CH1108: { message: 'Afstand (rit.afstand.waarde) ontbreekt of ongeldig', hint: 'Vul een geldige afstand in km in.' },
  CH1109: { message: 'Kostprijs (rit.kostprijs.waarde) ontbreekt of ongeldig', hint: 'Vul een geldige prijs in EUR in.' },
  CH1110: { message: 'Contract verplicht wanneer kostprijs = 0', hint: 'Voeg contractnummer + contractant toe of gebruik een prijs > 0.' },
  CH1111: { message: 'Contract en subregistratie mogen niet gecombineerd worden' },
  CH1112: { message: 'Bestuurderspasnummer ontbreekt of ongeldig' },
  CH1113: { message: 'KBO/registratie ontbreekt of ongeldig' },
  // 12xx — protocol
  CH1201: { message: 'Duplicate status update voor dit ritnummer' },
  CH1202: { message: 'Ritnummer reeds afgesloten' },
  CH1203: { message: 'Onbekende taxibedrijf-registratie', hint: 'KBO-nummer is niet bekend bij MOW. Controleer registratie.' },
  CH1204: { message: 'Ongeldige timestamp (geen ISO 8601 UTC)' },
  CH1205: { message: 'Coordinaten buiten geldige range (EPSG:4326)' },
  CH1212: { message: 'Nummerplaat bevat ongeldige tekens' },
  // 13xx — autorisatie / activatie
  CH1301: { message: 'Authenticatie mislukt', hint: 'Controleer client_id en client_secret bij MOW.' },
  CH1302: { message: 'Token verlopen of ongeldig', hint: 'Probeer opnieuw; als het probleem blijft, controleer credentials.' },
  CH1303: { message: 'Onvoldoende rechten voor deze actie', hint: 'Contacteer MOW om de juiste scopes toe te kennen.' },
  CH1304: {
    message: 'Productie-toegang nog niet geactiveerd door MOW',
    hint: 'Uw productie-credentials zijn ingevoerd maar MOW heeft de account nog niet vrijgegeven. Contacteer MOW of gebruik tijdelijk de test-omgeving.',
  },
  CH1305: { message: 'KBO-nummer niet gekoppeld aan deze API-account', hint: 'Controleer dat het KBO-nummer overeenkomt met wat bij MOW geregistreerd is.' },
  CH1306: { message: 'API-account geblokkeerd of opgeschort', hint: 'Contacteer MOW support.' },
  CH1307: { message: 'Test-omgeving niet beschikbaar voor productie credentials' },
};

export function describeChironError(code: string): string {
  const info = CHIRON_ERROR_CODES[code];
  if (!info) return `Onbekende Chiron foutcode (${code})`;
  return info.hint ? `${info.message} — ${info.hint}` : info.message;
}

export function getChironErrorInfo(code: string): ChironErrorInfo {
  return CHIRON_ERROR_CODES[code] ?? { message: `Onbekende Chiron foutcode (${code})` };
}
