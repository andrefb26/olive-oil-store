// Carriers and their tracking links.
//
// Tracking codes are typed in by staff today. Automating it with a carrier API
// only changes who fills `carrier` and `trackingCode` on the order; emails and
// the customer page keep reading those two fields.

type Carrier = { label: string; tracking: (code: string) => string | null };

export const CARRIERS = {
  CTT: {
    label: "CTT",
    tracking: (code: string) =>
      `https://appserver.ctt.pt/CustomerArea/PublicArea_Detail?ObjectCodeInput=${encodeURIComponent(code)}&SearchInput=${encodeURIComponent(code)}`,
  },
  CTT_EXPRESSO: {
    label: "CTT Expresso",
    tracking: (code: string) =>
      `https://www.cttexpresso.pt/fenixapp/scripts/pt/detalhe_objecto.php?objecto=${encodeURIComponent(code)}`,
  },
  DPD: {
    label: "DPD",
    tracking: (code: string) => `https://tracking.dpd.de/status/pt_PT/parcel/${encodeURIComponent(code)}`,
  },
  GLS: {
    label: "GLS",
    tracking: (code: string) => `https://gls-group.com/PT/pt/localizador-de-envios?match=${encodeURIComponent(code)}`,
  },
  NACEX: {
    label: "Nacex",
    tracking: (code: string) => `https://www.nacex.pt/seguimientoDetalle.do?codigoAlbaran=${encodeURIComponent(code)}`,
  },
  DHL: {
    label: "DHL",
    tracking: (code: string) => `https://www.dhl.com/pt-pt/home/tracking.html?tracking-id=${encodeURIComponent(code)}`,
  },
  // No public tracking: the code is still shown.
  OTHER: { label: "Outra transportadora", tracking: () => null },
} satisfies Record<string, Carrier>;

export type CarrierId = keyof typeof CARRIERS;
export const CARRIER_IDS = Object.keys(CARRIERS) as CarrierId[];

export function isCarrier(value: unknown): value is CarrierId {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(CARRIERS, value);
}

export function carrierLabel(value: string | null | undefined): string {
  return isCarrier(value) ? CARRIERS[value].label : value || "Transportadora";
}

/** Tracking URL, or null without a carrier, a code, or public tracking. */
export function trackingUrl(carrier: string | null | undefined, code: string | null | undefined): string | null {
  const trimmed = String(code ?? "").trim();
  if (!trimmed || !isCarrier(carrier)) return null;
  return CARRIERS[carrier].tracking(trimmed);
}
