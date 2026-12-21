import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { orderAccessToken } from "@/lib/server/access";
import { placeOrder } from "@/lib/server/checkout";
import { retryPayment } from "@/lib/server/orders";
import { prisma } from "@/lib/server/prisma";
import { cartOf, checkoutData, makeProduct, resetDatabase } from "../helpers";

beforeEach(async () => {
  await resetDatabase();
  process.env.IFTHENPAY_MULTIBANCO_KEY = "mb-key";
});
afterEach(() => {
  process.env.IFTHENPAY_MULTIBANCO_KEY = "";
  vi.unstubAllGlobals();
});

function ifthenpayReturns(body: unknown, status = 200) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("Multibanco and retrying payment", () => {
  it("creates a Multibanco reference for the saved order total", async () => {
    const fetchMock = ifthenpayReturns({ Status: "0", Entity: "12345", Reference: "999888777", RequestId: "req-42" });
    const oil = await makeProduct({ priceCents: 900 });
    const result = await placeOrder({ data: checkoutData({ paymentMethod: "MULTIBANCO" }), cart: cartOf([oil, 2]), user: null, locale: "pt" });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toMatchObject({ mbKey: "mb-key", amount: "18.00", orderId: result.order.number, clientEmail: result.order.email });
    const payment = await prisma.payment.findFirstOrThrow({ where: { orderId: result.order.id } });
    expect(payment).toMatchObject({ method: "MULTIBANCO", externalRef: "req-42", mbEntity: "12345", mbReference: "999888777", amountCents: 1800 });
    expect(payment.expiresAt!.getTime()).toBeGreaterThan(Date.now() + 2 * 24 * 60 * 60 * 1000);
  });

  it("treats a 200 reply without Status 0 as a refusal", async () => {
    ifthenpayReturns({ Status: "-1", Message: "Invalid MB Key" });
    const oil = await makeProduct({ manageStock: true, stock: 2 });
    const result = await placeOrder({ data: checkoutData({ paymentMethod: "MULTIBANCO" }), cart: cartOf([oil, 2]), user: null, locale: "pt" });

    expect(!result.ok && result.errors.paymentMethod).toBeTruthy();
    expect(await prisma.payment.count()).toBe(0);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: oil.id } })).stock).toBe(2);
  });

  it("sends MB WAY the phone as 351#number and needs Status 000", async () => {
    process.env.IFTHENPAY_MBWAY_KEY = "mbway-key";
    try {
      const fetchMock = ifthenpayReturns({ Status: "000", Message: "Pending", RequestId: "mbw-1" });
      const oil = await makeProduct({ priceCents: 900 });
      const result = await placeOrder({ data: checkoutData({ paymentMethod: "MBWAY" }), cart: cartOf([oil, 1]), user: null, locale: "pt" });

      expect(result.ok ? null : result.errors).toBeNull();
      const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toBe("https://api.ifthenpay.com/spg/payment/mbway");
      expect(JSON.parse(String(init.body))).toMatchObject({ mbWayKey: "mbway-key", mobileNumber: "351#912345678" });
      expect(await prisma.payment.findFirstOrThrow()).toMatchObject({ method: "MBWAY", externalRef: "mbw-1" });

      ifthenpayReturns({ Status: "999", Message: "Error" });
      const refused = await placeOrder({ data: checkoutData({ paymentMethod: "MBWAY" }), cart: cartOf([oil, 1]), user: null, locale: "pt" });
      expect(!refused.ok && refused.errors.paymentMethod).toBeTruthy();
    } finally {
      process.env.IFTHENPAY_MBWAY_KEY = "";
    }
  });

  it("sends card payers to ifthenpay's page and keeps the cart until they come back", async () => {
    process.env.IFTHENPAY_CCARD_KEY = "card-key";
    try {
      const fetchMock = ifthenpayReturns({ Status: "0", Message: "Success", RequestId: "cc-1", PaymentUrl: "https://webkit.lemonway.fr/mb/ifthenpay/prod/?moneyintoken=x" });
      const oil = await makeProduct({ priceCents: 900 });
      const result = await placeOrder({ data: checkoutData({ paymentMethod: "CARD" }), cart: cartOf([oil, 1]), user: null, locale: "en" });

      expect(result).toMatchObject({ ok: true, redirectUrl: "https://webkit.lemonway.fr/mb/ifthenpay/prod/?moneyintoken=x", clearCart: false });
      const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toBe("https://api.ifthenpay.com/creditcard/init/card-key");
      const body = JSON.parse(String(init.body));
      expect(body).toMatchObject({ amount: "9.00", language: "en" });
      expect(body.successUrl).toMatch(/\/checkout\/success\?order=.+&t=.+/);
      expect(await prisma.payment.findFirstOrThrow()).toMatchObject({ provider: "IFTHENPAY", method: "CARD", status: "PENDING" });
    } finally {
      process.env.IFTHENPAY_CCARD_KEY = "";
    }
  });

  it("fails the order and returns the stock when the gateway refuses", async () => {
    ifthenpayReturns({ Message: "Invalid key" }, 400);
    const oil = await makeProduct({ manageStock: true, stock: 2 });
    const result = await placeOrder({ data: checkoutData({ paymentMethod: "MULTIBANCO" }), cart: cartOf([oil, 2]), user: null, locale: "pt" });

    expect(!result.ok && result.errors.paymentMethod).toBeTruthy();
    expect((await prisma.order.findFirstOrThrow()).status).toBe("FAILED");
    expect((await prisma.product.findUniqueOrThrow({ where: { id: oil.id } })).stock).toBe(2);
  });

  it("re-reserves stock before paying a failed order again", async () => {
    ifthenpayReturns({ Message: "down" }, 500);
    const oil = await makeProduct({ manageStock: true, stock: 2 });
    await placeOrder({ data: checkoutData({ paymentMethod: "MULTIBANCO" }), cart: cartOf([oil, 2]), user: null, locale: "pt" });
    const order = await prisma.order.findFirstOrThrow();
    expect(order.status).toBe("FAILED");

    ifthenpayReturns({ Status: "0", Entity: "12345", Reference: "111222333", RequestId: "req-retry" });
    const retry = await retryPayment({ orderId: order.id, token: orderAccessToken(order.id), user: null, method: "MULTIBANCO" });
    expect(retry).toEqual({ redirectUrl: `/order/${order.id}?t=${orderAccessToken(order.id)}` });
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PENDING");
    expect((await prisma.product.findUniqueOrThrow({ where: { id: oil.id } })).stock).toBe(0);
  });

  it("does not let anyone without the link retry someone else's order", async () => {
    ifthenpayReturns({ Message: "down" }, 500);
    const oil = await makeProduct();
    await placeOrder({ data: checkoutData({ paymentMethod: "MULTIBANCO" }), cart: cartOf([oil, 1]), user: null, locale: "pt" });
    const order = await prisma.order.findFirstOrThrow();
    const result = await retryPayment({ orderId: order.id, token: "forged", user: null, method: "MULTIBANCO" });
    expect(result).toMatchObject({ error: { en: "Order not found." } });
  });
});
