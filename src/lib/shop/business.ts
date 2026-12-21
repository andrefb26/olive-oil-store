// Business identification used on invoices, emails and the legal pages.
// Required by law on an online shop (DL 7/2004, art. 10). Copied from the old
// store's site.json; confirm before going live.

export const BUSINESS = {
  name: "Lagar do Vale Verde",
  // Sole trader: no share capital or commercial registry, so those are omitted.
  legalName: "Maria Exemplo da Silva",
  nif: "PT000000000",
  email: "geral@lagar-demo.example",
  phone: "+351 210 000 000",
  address: {
    street: "R. do Exemplo 1",
    place: "Vale Verde, Vila Exemplo",
    postalCode: "0000-000",
    city: "Vale Verde",
    country: "Portugal",
  },
} as const;

export function businessAddressLine(): string {
  const a = BUSINESS.address;
  return `${a.street}, ${a.place}, ${a.postalCode} ${a.city}`;
}
