import { describe, expect, it } from "vitest";
import {
  formatPhone,
  isPortugueseMobile,
  isValidNif,
  normalizePhone,
  normalizePostalCode,
  suggestEmailDomain,
} from "@/lib/shop/validation";

describe("phone", () => {
  it("normalises Portuguese numbers to E.164", () => {
    expect(normalizePhone("912 345 678")).toBe("+351912345678");
    expect(normalizePhone("00351 912-345-678")).toBe("+351912345678");
    expect(normalizePhone("351912345678")).toBe("+351912345678");
    expect(normalizePhone("253 123 456")).toBe("+351210000001");
  });

  it("keeps foreign numbers only with their country code", () => {
    expect(normalizePhone("+44 7700 900123")).toBe("+447700900123");
    expect(normalizePhone("7700 900123")).toBeNull();
    expect(normalizePhone("abc")).toBeNull();
  });

  it("recognises Portuguese mobiles for MB WAY", () => {
    expect(isPortugueseMobile("+351912345678")).toBe(true);
    expect(isPortugueseMobile("+351210000001")).toBe(false);
    expect(isPortugueseMobile("+447700900123")).toBe(false);
  });

  it("formats national numbers for display", () => {
    expect(formatPhone("+351912345678")).toBe("912 345 678");
    expect(formatPhone("+447700900123")).toBe("+447700900123");
  });
});

describe("NIF", () => {
  it("checks the mod-11 digit", () => {
    expect(isValidNif("123456789")).toBe(true);
    expect(isValidNif("123456780")).toBe(false);
    expect(isValidNif("501234560")).toBe(true);
    expect(isValidNif("999999990")).toBe(true);
  });

  it("rejects bad prefixes and lengths", () => {
    expect(isValidNif("412345678")).toBe(false);
    expect(isValidNif("12345")).toBe(false);
  });
});

describe("postal code and email", () => {
  it("normalises postal codes", () => {
    expect(normalizePostalCode("4000123")).toBe("4000-123");
    expect(normalizePostalCode("4000-123")).toBe("4000-123");
    expect(normalizePostalCode("4750")).toBeNull();
  });

  it("suggests a fix for common domain typos, never for correct ones", () => {
    expect(suggestEmailDomain("ana@gmial.com")).toBe("ana@gmail.com");
    expect(suggestEmailDomain("ana@hotmial.com")).toBe("ana@hotmail.com");
    expect(suggestEmailDomain("ana@gmail.com")).toBeNull();
    expect(suggestEmailDomain("ana@lagar.pt")).toBeNull();
  });
});
