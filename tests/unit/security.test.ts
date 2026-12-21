import { describe, expect, it } from "vitest";
import { canViewOrder, orderAccessToken, orderTokenMatches } from "@/lib/server/access";
import { parseCart } from "@/lib/server/cart";
import { generateToken, sign, tokenMatches, unsign } from "@/lib/server/tokens";
import { amountToCents, callbackEventId } from "@/lib/server/payments/ifthenpay";

describe("signed cookies", () => {
  it("round-trips and rejects tampering", () => {
    const signed = sign('{"oil":2}');
    expect(unsign(signed)).toBe('{"oil":2}');
    expect(unsign(signed.replace("2", "9"))).toBeNull();
    expect(unsign("garbage")).toBeNull();
  });

  it("parses carts defensively", () => {
    expect(parseCart('{"a":2,"b":-1,"c":"x","d":500}')).toEqual({ a: 2, d: 99 });
    expect(parseCart("[1,2]")).toEqual({});
    expect(parseCart("not json")).toEqual({});
  });
});

describe("tokens", () => {
  it("stores only a hash and compares it", () => {
    const { token, hash } = generateToken();
    expect(hash).not.toContain(token);
    expect(tokenMatches(token, hash)).toBe(true);
    expect(tokenMatches(`${token}x`, hash)).toBe(false);
    expect(tokenMatches(null, hash)).toBe(false);
  });

  it("derives a per-order link token that only fits its own order", () => {
    const token = orderAccessToken("order-a");
    expect(orderTokenMatches("order-a", token)).toBe(true);
    expect(orderTokenMatches("order-b", token)).toBe(false);
    expect(orderTokenMatches("order-a", "")).toBe(false);
  });

  it("never lets the order id alone grant access", () => {
    const order = { id: "order-a", userId: "user-1" };
    expect(canViewOrder(order, null, null)).toBe(false);
    expect(canViewOrder(order, orderAccessToken("order-a"), null)).toBe(true);
    expect(canViewOrder(order, null, { id: "user-1", role: "CUSTOMER" })).toBe(true);
    expect(canViewOrder(order, null, { id: "user-2", role: "CUSTOMER" })).toBe(false);
    expect(canViewOrder(order, null, { id: "user-3", role: "STAFF" })).toBe(true);
  });
});

describe("payment helpers", () => {
  it("derives the same Ifthenpay event id for the same callback", () => {
    const a = callbackEventId({ requestId: "r1", reference: null, amount: "9.00" });
    expect(callbackEventId({ requestId: "r1", reference: null, amount: "9.00" })).toBe(a);
    expect(callbackEventId({ requestId: "r2", reference: null, amount: "9.00" })).not.toBe(a);
  });

  it("parses callback amounts", () => {
    expect(amountToCents("12.34")).toBe(1234);
    expect(amountToCents("12,34")).toBe(1234);
    expect(amountToCents("x")).toBeNull();
    expect(amountToCents(null)).toBeNull();
  });
});

