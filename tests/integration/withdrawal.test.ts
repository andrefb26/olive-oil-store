import { beforeEach, describe, expect, it, vi } from "vitest";
import { placeOrder } from "@/lib/server/checkout";
import { orderCreated, paymentConfirmed } from "@/lib/server/notifications/templates";
import { prisma } from "@/lib/server/prisma";
import { submitWithdrawal, WITHDRAWAL_ACTION } from "@/lib/server/withdrawal";
import * as email from "@/lib/server/email";
import { cartOf, checkoutData, makeProduct, resetDatabase } from "../helpers";

beforeEach(async () => {
  await resetDatabase();
  vi.restoreAllMocks();
});

async function paidOrder() {
  const oil = await makeProduct({ priceCents: 900 });
  const result = await placeOrder({ data: checkoutData(), cart: cartOf([oil, 2]), user: null, locale: "pt" });
  if (!result.ok) throw new Error("order not placed");
  return result.order;
}

describe("withdrawal function", () => {
  it("records the statement and emails a dated receipt to the customer and an alert to the shop", async () => {
    const order = await paidOrder();
    const sent = vi.spyOn(email, "sendEmail").mockResolvedValue(undefined);

    const result = await submitWithdrawal({ name: "Ana Silva", email: order.email, orderNumber: order.number, details: "", locale: "pt" });

    expect(result).toMatchObject({ ok: true, matched: true });
    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: WITHDRAWAL_ACTION } });
    expect(log.targetId).toBe(order.id);

    const [receipt, alert] = sent.mock.calls.map(([message]) => message);
    expect(receipt.to).toBe(order.email);
    expect(receipt.text).toContain(order.number);
    expect(receipt.text).toMatch(/Recebemos a sua declaração de livre resolução em .*\d{2}:\d{2}:\d{2}/);
    expect(alert.to).not.toBe(order.email);
    expect(alert.subject).toContain(order.number);
  });

  it("accepts a statement for an unknown order number and flags it to the shop", async () => {
    const sent = vi.spyOn(email, "sendEmail").mockResolvedValue(undefined);
    const result = await submitWithdrawal({ name: "Ana", email: "ana@example.pt", orderNumber: "2026-9999", details: "", locale: "en" });

    expect(result).toMatchObject({ ok: true, matched: false });
    expect(sent.mock.calls[1][0].subject).toContain("NÃO ENCONTRADA");
  });

  it("asks for name, a valid email and the order number", async () => {
    const result = await submitWithdrawal({ name: " ", email: "not-an-email", orderNumber: "", details: "", locale: "pt" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors).sort()).toEqual(["email", "name", "orderNumber"]);
    expect(await prisma.auditLog.count()).toBe(0);
  });
});

describe("order confirmation emails", () => {
  it("carry the items, total, seller, terms and withdrawal information", async () => {
    const order = await paidOrder();
    const lines = await prisma.orderLine.findMany({ where: { orderId: order.id } });

    for (const message of [orderCreated({ order, lines }), paymentConfirmed({ order, lines })]) {
      expect(message.text).toContain(`2 × ${lines[0].productName}`);
      expect(message.text).toContain("IVA incluído");
      expect(message.text).toContain("NIF 000000000");
      expect(message.text).toContain("/terms");
      expect(message.text).toContain(`/withdrawal?order=${order.number}`);
      expect(message.text).toContain("14 dias");
      // The SMS stays short: no contract text in it.
      expect(message.sms).not.toContain("NIF");
    }
  });
});
