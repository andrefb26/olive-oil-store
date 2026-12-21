import "server-only";
import crypto from "node:crypto";
import { DEMO_MODE } from "@/lib/demo";
import { isPortugueseMobile } from "@/lib/shop/validation";
import { orderAccessToken } from "../access";
import { config } from "../config";
import { prisma } from "../prisma";
import type { PaymentAdapter } from "./types";

// Simulated payment provider for the public demo. It is only used when
// NEXT_PUBLIC_DEMO_MODE="true" AND the real Ifthenpay key for that method is
// absent (see payments/index.ts), so it can never stand in for a real provider.
//
// It behaves like the real ones from the shop's point of view: it creates a
// PENDING Payment, shows the same instructions, and the order only becomes
// PAID when /demo-pay "confirms" it through markPaid (amount checked), the same
// path the Ifthenpay webhook takes. No money, no external calls. Payments are
// marked by an externalRef starting with "demo-".

export const DEMO_REF_PREFIX = "demo-";

export function isDemoPayment(payment: { externalRef: string | null } | null | undefined): boolean {
  return Boolean(payment?.externalRef?.startsWith(DEMO_REF_PREFIX));
}

const ref = () => `${DEMO_REF_PREFIX}${crypto.randomUUID()}`;
const digits = (n: number) => Array.from(crypto.randomBytes(n), (b) => b % 10).join("");

export const demoMultibanco: PaymentAdapter = {
  provider: "IFTHENPAY",
  method: "MULTIBANCO",
  configured: () => DEMO_MODE,
  async start({ order }) {
    const days = config.ifthenpay.validityDays || 3;
    const payment = await prisma.payment.create({
      data: {
        orderId: order.id,
        provider: "IFTHENPAY",
        method: "MULTIBANCO",
        externalRef: ref(),
        mbEntity: "99999",
        mbReference: digits(9),
        expiresAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
        amountCents: order.totalCents,
      },
    });
    return { payment, redirectUrl: null };
  },
};

export const demoMbway: PaymentAdapter = {
  provider: "IFTHENPAY",
  method: "MBWAY",
  configured: () => DEMO_MODE,
  availableFor: (order) => !order.phone || isPortugueseMobile(order.phone),
  async start({ order }) {
    if (!isPortugueseMobile(order.phone)) throw new Error("MB WAY requires a Portuguese mobile number.");
    const payment = await prisma.payment.create({
      data: {
        orderId: order.id,
        provider: "IFTHENPAY",
        method: "MBWAY",
        externalRef: ref(),
        amountCents: order.totalCents,
        // Longer than the real 5 minutes, so a visitor can look around first.
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });
    return { payment, redirectUrl: null };
  },
};

export const demoCard: PaymentAdapter = {
  provider: "IFTHENPAY",
  method: "CARD",
  configured: () => DEMO_MODE,
  async start({ order }) {
    const payment = await prisma.payment.create({
      data: {
        orderId: order.id,
        provider: "IFTHENPAY",
        method: "CARD",
        externalRef: ref(),
        amountCents: order.totalCents,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    // Our own fake "hosted card page", same shape as the real redirect.
    return { payment, redirectUrl: `${config.appUrl}/demo-pay/${payment.id}?t=${orderAccessToken(order.id)}` };
  },
};
