/**
 * Public company details as shown on the website (footer, hero, contact page).
 * Single source for structured data (JSON-LD); keep in sync with the visible pages.
 */
export const COMPANY = {
  brand: 'APEX Tracker',
  legalName: 'Frades BV',
  url: 'https://apextracker.be',
  logo: 'https://apextracker.be/apex-logo.png',
  streetAddress: 'Kapelstraat 38',
  postalCode: '8880',
  addressLocality: 'Sint-Eloois-Winkel',
  addressCountry: 'BE',
  kbo: '1022.876.282',
  vatId: 'BE1022876282',
  telephone: '+32495816007',
  /** WhatsApp is the single customer contact channel (wa.me format: country code, no +). */
  whatsapp: '32495816007',
  email: 'info@apextracker.be',
} as const;

/** wa.me link with an optional prefilled message. */
export function whatsappUrl(message?: string): string {
  const base = `https://wa.me/${COMPANY.whatsapp}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
