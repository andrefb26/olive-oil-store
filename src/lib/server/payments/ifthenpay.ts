import "server-only";
import crypto from "node:crypto";
import { isPortugueseMobile } from "@/lib/shop/validation";
import { toEuros } from "@/lib/shop/money";
import { orderAccessToken } from "../access";
import { config } from "../config";
import { prisma } from "../prisma";
import { safeEqual } from "../tokens";
import type { PaymentAdapter } from "./types";

// Ifthenpay: MB WAY, Multibanco reference and card (Visa, Mastercard).
//
// CARD redirects to Ifthenpay's hosted card page and back, so no card data
// ever touches this site. The other two do not redirect: MULTIBANCO returns an entity + reference
// the customer pays whenever they like (money may arrive days later); MB WAY
// pushes a request to the phone that expires in minutes. In both cases the
// order stays PENDING until the callback says otherwise.
//
// Ifthenpay does not sign callbacks; it sends a shared anti-phishing key. So
// the callback handler (app/api/webhooks/ifthenpay) must: compare the key in
// constant time, find the payment by requestId (never by anything the body
// says about amounts), and re-check the amount against the order before
// marking it paid (markPaid does that).

const TIMEOUT_MS = 20_000;

async function call(path: string, body: Record<string, unknown>) {
  let response: Response;
  try {
    response = await fetch(`${config.ifthenpay.baseUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new Error(`Could not reach the payment service: ${(error as Error).message}`);
  }

  const text = await response.text();
  let data: Record<string, unknown>;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Unexpected response from the payment service (${response.status}).`);
  }
  if (!response.ok) {
    throw new Error(String(data.Message || data.message || `Payment service returned ${response.status}.`));
  }
  return data;
}

const amount = (cents: number) => toEuros(cents).toFixed(2);

export const multibanco: PaymentAdapter = {
  provider: "IFTHENPAY",
  method: "MULTIBANCO",

  configured: () => Boolean(config.ifthenpay.multibancoKey),

  async start({ order }) {
    const days = config.ifthenpay.validityDays;
    const data = await call("/multibanco/reference/init", {
      mbKey: config.ifthenpay.multibancoKey,
      orderId: order.number,
      amount: amount(order.totalCents),
      description: `Encomenda ${order.number}`,
      expiryDays: days || undefined,
      clientEmail: order.email,
    });

    // HTTP 200 can still carry a refusal: only Status "0" is a reference.
    if (String(data.Status ?? data.status) !== "0") {
      throw new Error(String(data.Message || data.message || "The payment service refused the Multibanco reference."));
    }
    const entity = data.Entity ?? data.entity;
    const reference = data.Reference ?? data.reference;
    if (!entity || !reference) throw new Error("The payment service did not return a valid Multibanco reference.");

    const payment = await prisma.payment.create({
      data: {
        orderId: order.id,
        provider: "IFTHENPAY",
        method: "MULTIBANCO",
        // The callback returns the requestId; it is how the payment is found.
        externalRef: String(data.RequestId ?? data.requestId ?? `mb-${order.id}`),
        mbEntity: String(entity),
        mbReference: String(reference),
        expiresAt: days ? new Date(Date.now() + days * 24 * 60 * 60 * 1000) : null,
        amountCents: order.totalCents,
      },
    });
    return { payment, redirectUrl: null };
  },
};

export const mbway: PaymentAdapter = {
  provider: "IFTHENPAY",
  method: "MBWAY",

  configured: () => Boolean(config.ifthenpay.mbwayKey),

  // With no phone typed yet (drawing the form), assume yes: hiding the most
  // used method in Portugal from every guest would be worse. A foreign number
  // is stopped at validation with a message that explains why.
  availableFor: (order) => !order.phone || isPortugueseMobile(order.phone),

  async start({ order }) {
    if (!isPortugueseMobile(order.phone)) throw new Error("MB WAY requires a Portuguese mobile number.");

    const data = await call("/spg/payment/mbway", {
      mbWayKey: config.ifthenpay.mbwayKey,
      orderId: order.number,
      amount: amount(order.totalCents),
      // Ifthenpay's format: country code, "#", national number ("351#912345678").
      mobileNumber: `351#${order.phone!.slice(4)}`,
      email: order.email,
      description: `Encomenda ${order.number}`,
    });

    // HTTP 200 can still carry a refusal: only Status "000" means the request reached the phone.
    if (String(data.Status ?? data.status) !== "000") {
      throw new Error(String(data.Message || data.message || "The payment service did not accept the MB WAY request."));
    }
    const requestId = data.RequestId ?? data.requestId;
    if (!requestId) throw new Error("The payment service did not accept the MB WAY request.");

    const payment = await prisma.payment.create({
      data: {
        orderId: order.id,
        provider: "IFTHENPAY",
        method: "MBWAY",
        externalRef: String(requestId),
        amountCents: order.totalCents,
        // MB WAY requests expire after a few minutes.
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      },
    });
    return { payment, redirectUrl: null };
  },
};

export const card: PaymentAdapter = {
  provider: "IFTHENPAY",
  method: "CARD",

  configured: () => Boolean(config.ifthenpay.cardKey),

  async start({ order }) {
    // The return pages never mark the order paid: only the callback does.
    // The signed token lets a guest land back on their own order page.
    const back = `${config.appUrl}/checkout/success?order=${order.id}&t=${orderAccessToken(order.id)}`;
    const cancelled = `${config.appUrl}/checkout/cancelled`;
    const data = await call(`/creditcard/init/${encodeURIComponent(config.ifthenpay.cardKey!)}`, {
      orderId: order.number,
      amount: amount(order.totalCents),
      successUrl: back,
      errorUrl: cancelled,
      cancelUrl: cancelled,
      language: order.locale,
    });

    if (String(data.Status ?? data.status) !== "0" || !data.PaymentUrl) {
      throw new Error(String(data.Message || data.message || "The payment service did not open the card payment."));
    }

    const payment = await prisma.payment.create({
      data: {
        orderId: order.id,
        provider: "IFTHENPAY",
        method: "CARD",
        externalRef: String(data.RequestId ?? `card-${order.id}-${Date.now()}`),
        amountCents: order.totalCents,
        // An abandoned card page frees the stock through the daily cleanup.
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    return { payment, redirectUrl: String(data.PaymentUrl) };
  },
};

/** Constant-time check of the anti-phishing key: it is all that stands between anyone and "paid". */
export function antiPhishingKeyValid(received: string | null): boolean {
  const expected = config.ifthenpay.antiPhishingKey;
  if (!expected || !received) return false;
  return safeEqual(received, expected);
}

/**
 * Event id for WebhookEvent. Ifthenpay does not number callbacks, so one is
 * derived from what identifies the payment: two deliveries of the same
 * callback produce the same id, which is exactly what idempotency needs.
 */
export function callbackEventId({ requestId, reference, orderId = null, amount }: { requestId: string | null; reference: string | null; orderId?: string | null; amount: string | null }) {
  const seed = [requestId, reference, orderId, amount].filter(Boolean).join("|");
  return `ifthenpay_${crypto.createHash("sha256").update(seed).digest("hex").slice(0, 32)}`;
}

/** "12.34" -> 1234; null when not an amount. */
export function amountToCents(value: string | null): number | null {
  if (value === null) return null;
  const n = Number(String(value).replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}
