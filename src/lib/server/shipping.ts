import "server-only";
import type { DeliveryMethod, ShippingZone } from "@prisma/client";
import { prisma } from "./prisma";

// Shipping cost by weight bracket and destination zone, from the ShippingRate
// table (editable in /admin/settings). To use a carrier API instead, replace
// the body of shippingCost(): checkout and views only ever receive a cost in
// cents computed on the server.
//
// Nothing here takes values from the client: weight and prices come from the
// catalogue and the zone is derived from the country and postal code.

export const SETTING_FALLBACK_COST = "shipping.fallbackCostCents";
export const DEFAULT_FALLBACK_COST = 500;

// Per extra kilo (or part) above the heaviest bracket of the zone.
export const SETTING_EXTRA_KG = "shipping.extraPerKgCents";
export const DEFAULT_EXTRA_KG = 150;

export const DEFAULT_WEIGHT_GRAMS = 500;

// Mainland Portugal only. The other zones stay in the database enum, unused:
// orders to the islands or abroad are arranged by contacting the mill.
export const ZONES: ShippingZone[] = ["MAINLAND"];

/** Minimum subtotal for free shipping in a zone. 0 or missing = disabled. */
export function freeShippingKey(zone: ShippingZone): string {
  return `shipping.free.${zone}.cents`;
}

/**
 * 9000–9399 Madeira, 9400–9999 Azores, everything else mainland. An invalid
 * code falls back to mainland: shipping must never be why a checkout fails.
 */
export function zoneForPostalCode(postalCode: string | null | undefined): ShippingZone {
  const number = Number(String(postalCode ?? "").replace(/\D/g, "").slice(0, 4));
  if (!number) return "MAINLAND";
  if (number >= 9000 && number <= 9399) return "MADEIRA";
  if (number >= 9400 && number <= 9999) return "AZORES";
  return "MAINLAND";
}

/** "MAINLAND", or null where we do not ship (the islands and abroad). */
export function zoneFor(country: string | null | undefined, postalCode: string | null | undefined): ShippingZone | null {
  const mainland = (country ?? "PT").toUpperCase() === "PT" && zoneForPostalCode(postalCode) === "MAINLAND";
  return mainland ? "MAINLAND" : null;
}

/** The CTT service the prices come from, so staff buy the same one. */
export const SHIPPING_SERVICE = "CTT Expresso";

type WeightedLine = { product: { weightGrams: number | null }; quantity: number; totalCents: number };

export function totalWeightGrams(lines: WeightedLine[]): number {
  return lines.reduce((sum, line) => sum + (line.product.weightGrams ?? DEFAULT_WEIGHT_GRAMS) * line.quantity, 0);
}

export async function readIntSetting(key: string, fallback: number): Promise<number> {
  const row = await prisma.setting.findUnique({ where: { key } });
  const value = Number(row?.value);
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}

export async function saveSetting(key: string, value: number | string, description?: string) {
  await prisma.setting.upsert({
    where: { key },
    update: { value: String(value) },
    create: { key, value: String(value), description },
  });
}

/** Active brackets of a zone, lightest first; a single fallback bracket when none exist. */
async function bracketsFor(zone: ShippingZone) {
  const rates = await prisma.shippingRate.findMany({
    where: { zone, active: true },
    orderBy: { maxWeightGrams: "asc" },
  });
  if (rates.length > 0) return rates;
  return [
    {
      maxWeightGrams: Number.MAX_SAFE_INTEGER,
      costCents: await readIntSetting(SETTING_FALLBACK_COST, DEFAULT_FALLBACK_COST),
    },
  ];
}

/** Pure bracket lookup, kept separate so it can be unit tested. */
export function costFromBrackets(
  weight: number,
  brackets: { maxWeightGrams: number; costCents: number }[],
  extraPerKgCents: number,
): number {
  const bracket = brackets.find((b) => weight <= b.maxWeightGrams);
  if (bracket) return bracket.costCents;
  const heaviest = brackets[brackets.length - 1];
  const extraKilos = Math.ceil((weight - heaviest.maxWeightGrams) / 1000);
  return heaviest.costCents + extraKilos * extraPerKgCents;
}

export async function shippingCost({
  method,
  lines,
  country,
  postalCode,
}: {
  method: DeliveryMethod;
  lines: WeightedLine[];
  country?: string | null;
  postalCode?: string | null;
}): Promise<number> {
  if (method === "PICKUP") return 0;

  // Checkout validation refuses other countries before this; never price one as mainland.
  const zone = zoneFor(country, postalCode);
  if (!zone) throw new Error(`No shipping zone for country ${country}.`);
  const subtotal = lines.reduce((sum, line) => sum + line.totalCents, 0);
  const freeFrom = await readIntSetting(freeShippingKey(zone), 0);
  if (freeFrom > 0 && subtotal >= freeFrom) return 0;

  const brackets = await bracketsFor(zone);
  const extra = await readIntSetting(SETTING_EXTRA_KG, DEFAULT_EXTRA_KG);
  return costFromBrackets(totalWeightGrams(lines), brackets, extra);
}

/**
 * Carrier cost estimate for showing in the form; null for a postal code we do
 * not ship to. The value that counts is the one recomputed with the order.
 */
export async function estimateCarrierCost(lines: WeightedLine[], postalCode: string | null) {
  const zone = zoneFor("PT", postalCode);
  if (!zone) return null;
  return {
    zone,
    service: SHIPPING_SERVICE,
    costCents: await shippingCost({ method: "CARRIER", lines, country: "PT", postalCode }),
  };
}
