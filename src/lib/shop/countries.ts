// Countries the shop delivers to, with CTT's international parcel zone
// ("Encomenda Postal Internacional", Preçário CTT 2026, p. 22). Portugal is
// split into mainland, Madeira and Azores by postal code (lib/server/shipping).
//
// Left out on purpose: Russia and Belarus (sanctions), Turkey (CTT zone 2 but
// mostly outside Europe), and the special territories CTT lists separately
// (Faroe, Åland, Greenland, Channel Islands, Isle of Man, Svalbard).
//
// `eu`: inside the EU VAT and customs area, so no customs at the border.
// Everything else needs a customs declaration (CN22/CN23) and the customer
// may pay import duties and VAT on delivery.

export type CountryZone = "EUROPE_1" | "EUROPE_2";
export type Country = { code: string; pt: string; en: string; zone: CountryZone | null; eu: boolean };

const c = (code: string, pt: string, en: string, zone: CountryZone | null, eu: boolean): Country => ({ code, pt, en, zone, eu });

export const COUNTRIES: Country[] = [
  c("PT", "Portugal", "Portugal", null, true),
  // CTT zone 1
  c("DE", "Alemanha", "Germany", "EUROPE_1", true),
  c("AD", "Andorra", "Andorra", "EUROPE_1", false),
  c("AT", "Áustria", "Austria", "EUROPE_1", true),
  c("BE", "Bélgica", "Belgium", "EUROPE_1", true),
  c("ES", "Espanha", "Spain", "EUROPE_1", true),
  c("FR", "França", "France", "EUROPE_1", true),
  c("IT", "Itália", "Italy", "EUROPE_1", true),
  c("LI", "Liechtenstein", "Liechtenstein", "EUROPE_1", false),
  c("LU", "Luxemburgo", "Luxembourg", "EUROPE_1", true),
  // Monaco is inside the EU customs and VAT area through France.
  c("MC", "Mónaco", "Monaco", "EUROPE_1", true),
  c("NL", "Países Baixos", "Netherlands", "EUROPE_1", true),
  c("SM", "São Marino", "San Marino", "EUROPE_1", false),
  c("CH", "Suíça", "Switzerland", "EUROPE_1", false),
  c("VA", "Vaticano", "Vatican City", "EUROPE_1", false),
  // CTT zone 2
  c("AL", "Albânia", "Albania", "EUROPE_2", false),
  c("BA", "Bósnia e Herzegovina", "Bosnia and Herzegovina", "EUROPE_2", false),
  c("BG", "Bulgária", "Bulgaria", "EUROPE_2", true),
  c("CZ", "Chéquia", "Czechia", "EUROPE_2", true),
  c("CY", "Chipre", "Cyprus", "EUROPE_2", true),
  c("HR", "Croácia", "Croatia", "EUROPE_2", true),
  c("DK", "Dinamarca", "Denmark", "EUROPE_2", true),
  c("SK", "Eslováquia", "Slovakia", "EUROPE_2", true),
  c("SI", "Eslovénia", "Slovenia", "EUROPE_2", true),
  c("EE", "Estónia", "Estonia", "EUROPE_2", true),
  c("FI", "Finlândia", "Finland", "EUROPE_2", true),
  c("GR", "Grécia", "Greece", "EUROPE_2", true),
  c("HU", "Hungria", "Hungary", "EUROPE_2", true),
  c("IE", "Irlanda", "Ireland", "EUROPE_2", true),
  c("IS", "Islândia", "Iceland", "EUROPE_2", false),
  c("XK", "Kosovo", "Kosovo", "EUROPE_2", false),
  c("LV", "Letónia", "Latvia", "EUROPE_2", true),
  c("LT", "Lituânia", "Lithuania", "EUROPE_2", true),
  c("MK", "Macedónia do Norte", "North Macedonia", "EUROPE_2", false),
  c("MT", "Malta", "Malta", "EUROPE_2", true),
  c("MD", "Moldávia", "Moldova", "EUROPE_2", false),
  c("ME", "Montenegro", "Montenegro", "EUROPE_2", false),
  c("NO", "Noruega", "Norway", "EUROPE_2", false),
  c("PL", "Polónia", "Poland", "EUROPE_2", true),
  c("GB", "Reino Unido", "United Kingdom", "EUROPE_2", false),
  c("RO", "Roménia", "Romania", "EUROPE_2", true),
  c("RS", "Sérvia", "Serbia", "EUROPE_2", false),
  c("SE", "Suécia", "Sweden", "EUROPE_2", true),
  c("UA", "Ucrânia", "Ukraine", "EUROPE_2", false),
];

export function countryByCode(code: string | null | undefined): Country | null {
  return COUNTRIES.find((country) => country.code === String(code ?? "").toUpperCase()) ?? null;
}

/** Outside the EU customs area: duties and import VAT may be due on delivery. */
export function needsCustoms(code: string | null | undefined): boolean {
  const country = countryByCode(code);
  return Boolean(country && !country.eu);
}

/** Portugal's 1234-567, or a plain foreign code (letters, digits, spaces, dashes). */
export function normalizeForeignPostalCode(value: string | null | undefined): string | null {
  const code = String(value ?? "").trim().toUpperCase().replace(/\s+/g, " ");
  return /^[A-Z0-9][A-Z0-9 -]{1,9}$/.test(code) ? code : null;
}
