import "server-only";
import type { Payment, PaymentMethod } from "@prisma/client";
import { card, mbway, multibanco } from "./ifthenpay";
import type { OrderWithLines, PaymentAdapter } from "./types";

// Display order in checkout. MB WAY first: the most used in Portugal.
const METHODS: PaymentAdapter[] = [mbway, multibanco, card];

export function adapterFor(method: string): PaymentAdapter | null {
  return METHODS.find((m) => m.method === method) ?? null;
}

/** Methods with keys present, regardless of eligibility. */
export function configuredMethods(): PaymentMethod[] {
  return METHODS.filter((m) => m.configured()).map((m) => m.method);
}

/** Methods offered for this (possibly draft) order. */
export function availableMethods(order: { phone?: string | null } = {}): PaymentMethod[] {
  return METHODS.filter((m) => m.configured())
    .filter((m) => (m.availableFor ? m.availableFor(order) : true))
    .map((m) => m.method);
}

/**
 * Without any configured provider the shop still takes orders: they are
 * recorded and payment is arranged by hand, as before online payments existed.
 */
export function onlinePaymentsEnabled(): boolean {
  return METHODS.some((m) => m.configured());
}

export async function startPayment({ order, method, attempt = 0 }: { order: OrderWithLines; method: string; attempt?: number }) {
  const adapter = adapterFor(method);
  if (!adapter) throw new Error(`Unknown payment method: ${method}`);
  if (!adapter.configured()) throw new Error(`Payment method ${method} is not configured.`);
  if (adapter.availableFor && !adapter.availableFor(order)) {
    throw new Error(`Payment method ${method} is not available for this order.`);
  }
  return adapter.start({ order, attempt });
}

/**
 * Does the customer still hold usable payment instructions? An unexpired
 * Multibanco reference or MB WAY request is still payable; a second payment
 * would only confuse someone who wrote the old reference down. An abandoned
 * card page holds nothing, so card payments can always be retried.
 */
export function hasLiveInstructions(payment: Payment | null | undefined): boolean {
  if (!payment || payment.status !== "PENDING" || payment.method === "CARD") return false;
  return !payment.expiresAt || payment.expiresAt.getTime() > Date.now();
}
