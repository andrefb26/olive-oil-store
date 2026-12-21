// Money in cents. Every calculation goes through here so rounding never
// drifts between the cart, the order and the invoice.

const formatters = {
  pt: new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }),
  en: new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }),
};

/** 12.5 -> 1250 */
export function toCents(euros: number | string): number {
  return Math.round(Number(String(euros).replace(",", ".")) * 100);
}

/** 1250 -> 12.5 */
export function toEuros(cents: number): number {
  return cents / 100;
}

/** 1250 -> "12,50 €" */
export function formatMoney(cents: number, lang: "pt" | "en" = "pt"): string {
  return formatters[lang].format(toEuros(cents));
}

/**
 * Splits a VAT-inclusive amount into taxable base and VAT.
 *
 * The rounding cents go to the base by subtraction so base + VAT always equals
 * the total; rounding both separately produces invoices off by a cent.
 */
export function splitVat(totalWithVat: number, percent: number): { base: number; vat: number } {
  const vat = Math.round(totalWithVat - totalWithVat / (1 + percent / 100));
  return { base: totalWithVat - vat, vat };
}

// Directive 98/6/EC requires the price per litre next to the price of
// products sold by volume. Parsing a free-text label is fragile, so this
// returns null instead of guessing: no unit price beats a wrong one.
const VOLUME = /^\s*(\d+(?:[.,]\d+)?)\s*(ml|cl|l|lt|litros?|liters?|litres?)\s*$/i;
const TO_LITRES: Record<string, number> = { ml: 0.001, cl: 0.01, l: 1, lt: 1 };

/** "0,75 L" -> 0.75 */
export function volumeInLitres(label: string): number | null {
  const match = VOLUME.exec(label);
  if (!match) return null;
  const amount = Number(match[1].replace(",", "."));
  const unit = match[2].toLowerCase();
  const factor = TO_LITRES[unit] ?? (unit.startsWith("lit") ? 1 : undefined);
  if (!Number.isFinite(amount) || amount <= 0 || !factor) return null;
  return amount * factor;
}

/** "12,00 €/L", or null when the volume label cannot be read. */
export function pricePerLitre(priceCents: number, volume: string, lang: "pt" | "en" = "pt"): string | null {
  const litres = volumeInLitres(volume);
  if (!litres) return null;
  return `${formatMoney(Math.round(priceCents / litres), lang)}/L`;
}
