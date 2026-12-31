/**
 * Landen waarin adressen gezocht kunnen worden (ISO 3166-1 alpha-2, kleine letters).
 * Eén bron voor maps-proxy en public-maps-proxy: heel Europa, incl. Cyprus en Turkije.
 * Kosovo (xk) is geen officiële ISO-code en staat er bewust niet in: niet bevestigd
 * dat Mapbox Search Box die aanvaardt, en een geweigerde code kan elke zoekopdracht breken.
 */
export const MAPS_COUNTRIES = [
  "be", "nl", "fr", "lu", "de",
  "ad", "al", "at", "ba", "bg", "by", "ch", "cy", "cz", "dk", "ee", "es", "fi",
  "gb", "gr", "hr", "hu", "ie", "is", "it", "li", "lt", "lv", "mc", "md", "me",
  "mk", "mt", "no", "pl", "pt", "ro", "rs", "ru", "se", "si", "sk", "sm", "tr",
  "ua", "va",
  // Europese gebieden met een eigen ISO-code
  "ax", "fo", "gg", "gi", "im", "je",
] as const;

/** Waarde voor de Mapbox-parameter `country`. */
export const MAPS_COUNTRY_PARAM = MAPS_COUNTRIES.join(",");
