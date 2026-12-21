import { beforeEach, describe, expect, it } from "vitest";
import { placeOrder } from "@/lib/server/checkout";
import { prisma } from "@/lib/server/prisma";
import { createWithOrderNumber, syncSequence } from "@/lib/server/order-number";
import { cartOf, checkoutData, makeProduct, resetDatabase } from "../helpers";

beforeEach(resetDatabase);

describe("placing an order", () => {
  it("records a pickup order with server-side totals and a yearly number", async () => {
    const oil = await makeProduct({ priceCents: 900 });
    const result = await placeOrder({ data: checkoutData(), cart: cartOf([oil, 2]), user: null, locale: "pt" });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.order).toMatchObject({ status: "PENDING", subtotalCents: 1800, shippingCents: 0, totalCents: 1800, termsVersion: "2026-12" });
    expect(result.order.number).toMatch(new RegExp(`^${new Date().getFullYear()}-0001$`));
    // No payment provider configured: the guest lands on the signed order link.
    expect(result.redirectUrl).toMatch(/^\/order\/.+\?t=.+&new=1$/);

    const line = await prisma.orderLine.findFirstOrThrow({ where: { orderId: result.order.id } });
    expect(line).toMatchObject({ unitPriceCents: 900, quantity: 2, productName: "Azeite Virgem Extra" });
    const emails = await prisma.notification.findMany({ where: { orderId: result.order.id } });
    expect(emails.map((n) => [n.channel, n.event])).toEqual(
      expect.arrayContaining([["EMAIL", "ORDER_CREATED"]]),
    );
  });

  it("charges carrier shipping by weight", async () => {
    await prisma.shippingRate.createMany({
      data: [
        { zone: "MAINLAND", maxWeightGrams: 2000, costCents: 541 },
        { zone: "MAINLAND", maxWeightGrams: 3000, costCents: 554 },
      ],
    });
    const oil = await makeProduct({ weightGrams: 1150 });
    const data = checkoutData({ deliveryMethod: "CARRIER", recipientName: "Ana", address: "Rua 1", postalCode: "4000-123", city: "Vila Exemplo" });
    const result = await placeOrder({ data, cart: cartOf([oil, 2]), user: null, locale: "pt" });
    expect(result.ok && result.order.shippingCents).toBe(554);
  });

  it("puts a guest order in an account for its email, to be activated by email", async () => {
    const oil = await makeProduct();
    const first = await placeOrder({ data: checkoutData(), cart: cartOf([oil, 1]), user: null, locale: "pt" });
    const second = await placeOrder({ data: checkoutData(), cart: cartOf([oil, 1]), user: null, locale: "pt" });
    if (!first.ok || !second.ok) throw new Error("order not placed");

    const account = await prisma.user.findUniqueOrThrow({ where: { email: "cliente@example.pt" }, include: { orders: true, resetTokens: true } });
    // No password and unconfirmed: nobody can sign in until the owner opens the link.
    expect([account.passwordHash, account.emailVerifiedAt, account.role]).toEqual([null, null, "CUSTOMER"]);
    expect(account.orders.map((o) => o.id).sort()).toEqual([first.order.id, second.order.id].sort());
    // Each order sends a fresh link; the older one is replaced.
    expect(account.resetTokens).toHaveLength(1);
  });

  it("leaves a signed-in customer's order on their own account", async () => {
    const oil = await makeProduct();
    const user = await prisma.user.create({ data: { name: "Ana", email: "ana@example.pt", passwordHash: "x", emailVerifiedAt: new Date() } });
    const result = await placeOrder({ data: checkoutData(), cart: cartOf([oil, 1]), user, locale: "pt" });
    expect(result.ok && result.order.userId).toBe(user.id);
    expect(await prisma.user.count()).toBe(1);
  });

  it("reserves stock and refuses to sell what is not there", async () => {
    const oil = await makeProduct({ manageStock: true, stock: 3 });
    const first = await placeOrder({ data: checkoutData(), cart: cartOf([oil, 2]), user: null, locale: "pt" });
    expect(first.ok).toBe(true);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: oil.id } })).stock).toBe(1);

    const second = await placeOrder({ data: checkoutData(), cart: cartOf([oil, 2]), user: null, locale: "en" });
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.errors.general?.en).toContain("no longer have enough stock");
    expect(await prisma.order.count()).toBe(1);
  });

  it("sells the last bottle to exactly one of two simultaneous buyers", async () => {
    const oil = await makeProduct({ manageStock: true, stock: 1 });
    const results = await Promise.all(
      [1, 2].map(() => placeOrder({ data: checkoutData(), cart: cartOf([oil, 1]), user: null, locale: "pt" })),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: oil.id } })).stock).toBe(0);
  });

  it("asks for a payment method once one is configured", async () => {
    process.env.IFTHENPAY_MULTIBANCO_KEY = "test-mb-key";
    try {
      const oil = await makeProduct();
      const result = await placeOrder({ data: checkoutData(), cart: cartOf([oil, 1]), user: null, locale: "pt" });
      expect(!result.ok && result.errors.paymentMethod?.pt).toBe("Escolha como quer pagar.");
      const mbway = await placeOrder({ data: checkoutData({ paymentMethod: "MBWAY" }), cart: cartOf([oil, 1]), user: null, locale: "pt" });
      expect(!mbway.ok && mbway.errors.paymentMethod?.pt).toContain("não está disponível");
    } finally {
      process.env.IFTHENPAY_MULTIBANCO_KEY = "";
    }
  });
});

describe("order numbers", () => {
  it("self-heals when the counter falls behind existing orders", async () => {
    const year = 2030;
    const base = {
      email: "a@b.pt", name: "A", deliveryMethod: "PICKUP" as const,
      shippingCents: 0, subtotalCents: 100, totalCents: 100,
    };
    // An order that exists while the counter says 0 (e.g. after a partial restore).
    await prisma.order.create({ data: { ...base, number: `${year}-0001` } });

    const order = await createWithOrderNumber((tx, number) => tx.order.create({ data: { ...base, number } }), year);
    expect(order.number).toBe(`${year}-0002`);
    expect(await syncSequence(year)).toBe(2);
  });
});
