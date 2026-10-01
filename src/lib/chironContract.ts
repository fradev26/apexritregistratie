/** Fase 4.3 — contractregels (spiegel van validate_customer_contract en _chiron_check_zero_price_contract). */
export interface ContractFields {
  contract_number?: string | null;
  contract_party?: string | null;
  chiron_contract_registered?: boolean;
  contract_valid_from?: string | null;
  contract_valid_until?: string | null;
}

/** Geeft een foutsleutel terug of null als het contract in orde is. */
export function validateCustomerContract(c: ContractFields): string | null {
  const hasContract = !!(c.contract_number?.trim() || c.contract_party?.trim());
  if (!hasContract && !c.chiron_contract_registered) return null;
  if (!c.contract_number?.trim() || !c.contract_party?.trim()) return "Contractnummer en contractant zijn verplicht.";
  if (!c.chiron_contract_registered) return "Bevestig dat het contract geregistreerd is in het Chiron-portaal.";
  if (!c.contract_valid_from || !c.contract_valid_until) return "Start- en einddatum van het contract zijn verplicht.";
  if (c.contract_valid_until < c.contract_valid_from) return "De einddatum ligt vóór de startdatum.";
  return null;
}

/** Brusselse kalenderdatum (YYYY-MM-DD) van een tijdstip. */
function brusselsDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(d);
}

/** Prijs 0 enkel met bevestigd contract dat geldig is op het vertrektijdstip. */
export function isZeroPriceAllowed(c: ContractFields | null | undefined, departure: Date): boolean {
  if (!c?.chiron_contract_registered || !c.contract_valid_from || !c.contract_valid_until) return false;
  const d = brusselsDate(departure);
  return d >= c.contract_valid_from && d <= c.contract_valid_until;
}
