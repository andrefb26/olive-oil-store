import { beforeEach, describe, expect, it } from "vitest";
import { GET as ifthenpayCallback } from "@/app/api/webhooks/ifthenpay/route";
import { placeOrder } from "@/lib/server/checkout";
import { prisma } from "@/lib/server/prisma";
import { cartOf, checkoutData, makeProduct, resetDatabase } from "../helpers";

beforeEach(async () => {
  await resetDatabase();
  process.env.IFTHENPAY_ANTI_PHISHING_KEY = "anti-phishing-key";
});

async function pendingOrder(stock = 5) {
  const oil = await makeProduct({ priceCents: 900, manageStock: true, stock });
  const result = await placeOrder({ data: checkoutData(), cart: cartOf([oil, 2]), user: null, locale: "pt" });
  if (!result.ok) throw new Error("order not placed");
  return { order: result.order, oil };
}


describe("Ifthenpay callback", () => {
  const callback = (query: Record<string, string>) =>
    ifthenpayCallback(new Request(`http://localhost/api/webhooks/ifthenpay?${new URLSearchParams(query)}`));

  it("refuses a wrong key without telling why", async () => {
    const response = await callback({ key: "wrong", requestId: "r1", valor: "18.00" });
    expect(response.status).toBe(403);
  });

  it("answers 503 when the key is not configured", async () => {
    process.env.IFTHENPAY_ANTI_PHISHING_KEY = "";
    expect((await callback({ key: "x", requestId: "r1" })).status).toBe(503);
  });

  it("pays a Multibanco reference once, and only for the right amount", async () => {
    const { order } = await pendingOrder();
    await prisma.payment.create({
      data: { orderId: order.id, provider: "IFTHENPAY", method: "MULTIBANCO", externalRef: "req-1", mbEntity: "12345", mbReference: "123456789", amountCents: order.totalCents },
    });

    await callback({ key: "anti-phishing-key", requestId: "req-1", valor: "0.01" });
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING");

    const ok = await callback({ key: "anti-phishing-key", requestId: "req-1", valor: "18.00" });
    expect(await ok.json()).toEqual({ received: true });
    const paid = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, include: { payments: true } });
    expect(paid.status).toBe("PAID");
    expect(paid.payments[0].methodSummary).toBe("Multibanco");

    const replay = await callback({ key: "anti-phishing-key", requestId: "req-1", valor: "18.00" });
    expect(await replay.json()).toMatchObject({ repeated: true });
  });

  it("never pays from a callback that carries no amount", async () => {
    const { order } = await pendingOrder();
    await prisma.payment.create({
      data: { orderId: order.id, provider: "IFTHENPAY", method: "MBWAY", externalRef: "req-2", amountCents: order.totalCents },
    });

    const response = await callback({ key: "anti-phishing-key", requestId: "req-2" });
    expect(response.status).toBe(400);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING");

    // The current guide's parameter name ("amount") is accepted.
    await callback({ key: "anti-phishing-key", requestId: "req-2", amount: "18.00" });
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PAID");
  });

  it("pays a card order from the card callback, which names only the order", async () => {
    const { order } = await pendingOrder();
    await prisma.payment.create({
      data: { orderId: order.id, provider: "IFTHENPAY", method: "CARD", externalRef: "card-req", amountCents: order.totalCents },
    });

    await callback({ key: "anti-phishing-key", id: order.number, amount: "1.00", payment_method: "CCARD" });
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING");

    await callback({ key: "anti-phishing-key", id: order.number, amount: "18.00", payment_method: "CCARD" });
    const paid = await prisma.order.findUniqueOrThrow({ where: { id: order.id }, include: { payments: true } });
    expect(paid.status).toBe("PAID");
    expect(paid.payments[0].methodSummary).toBe("Visa / Mastercard");
  });

  it("answers 200 to a callback it cannot match, so it is not retried for days", async () => {
    const response = await callback({ key: "anti-phishing-key", requestId: "nobody", valor: "1.00" });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ unknown: true });
  });
});
