/**
 * Inactivity logout.
 *
 * - Chauffeurs (actieve rol `driver`) worden NOOIT automatisch uitgelogd: de gsm
 *   ligt in de houder, er is lang geen aanraking (lange ritten, wachten op een
 *   klant), en een uitlog vlak voor of tijdens een rit verhindert ritregistratie.
 *   Toegangsbeveiliging loopt voor hen via de biometrische vergrendeling.
 * - Voor andere rollen: timeout, behalve als de gebruiker een actieve rit heeft.
 *   Bij twijfel (fout bij de controle) wordt een actieve rit aangenomen.
 */
export function shouldEnableSessionTimeout(params: {
  hasUser: boolean;
  role: string | null;
  hasActiveTrip: boolean;
}): boolean {
  if (!params.hasUser) return false;
  if (params.role === 'driver') return false;
  return !params.hasActiveTrip;
}
