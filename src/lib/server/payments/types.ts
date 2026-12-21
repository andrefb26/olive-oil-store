import type { Order, OrderLine, Payment, PaymentMethod, PaymentProvider } from "@prisma/client";

export type OrderWithLines = Order & { lines: OrderLine[] };

/**
 * To add a payment method, implement this and add it to METHODS in index.ts.
 * Checkout, views and webhooks do not need to know how many exist.
 */
export type PaymentAdapter = {
  provider: PaymentProvider;
  method: PaymentMethod;
  /** Are the keys for this present? Unconfigured methods are not offered. */
  configured(): boolean;
  /** Optional per-order eligibility; MB WAY needs a Portuguese mobile. */
  availableFor?(order: { phone?: string | null }): boolean;
  /**
   * `redirectUrl` is set when the provider hosts the payment page (card) and
   * null when instructions stay on our site (MB WAY, Multibanco).
   */
  start(args: { order: OrderWithLines; attempt: number }): Promise<{ payment: Payment; redirectUrl: string | null }>;
};
