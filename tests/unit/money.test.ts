import { describe, expect, it } from "vitest";
import { formatMoney, pricePerLitre, splitVat, toCents, volumeInLitres } from "@/lib/shop/money";

describe("money", () => {
  it("converts without float drift", () => {
    expect(toCents("9,50")).toBe(950);
    expect(toCents(0.1 + 0.2)).toBe(30);
  });

  it("formats per language", () => {
    expect(formatMoney(1250, "pt")).toMatch(/12,50\s€/);
    expect(formatMoney(1250, "en")).toBe("€12.50");
  });

  it("splits VAT so base + VAT is always the total", () => {
    for (const total of [1, 99, 900, 1414, 5514, 123457]) {
      const { base, vat } = splitVat(total, 6);
      expect(base + vat).toBe(total);
    }
    expect(splitVat(1060, 6)).toEqual({ base: 1000, vat: 60 });
  });

  it("reads volume labels and refuses to guess", () => {
    expect(volumeInLitres("0,75 L")).toBe(0.75);
    expect(volumeInLitres("500 ml")).toBe(0.5);
    expect(volumeInLitres("5 litros")).toBe(5);
    expect(volumeInLitres("garrafa grande")).toBeNull();
  });

  it("shows the price per litre required by law", () => {
    expect(pricePerLitre(900, "0,75 L", "pt")).toMatch(/12,00\s€\/L/);
    expect(pricePerLitre(5000, "5 L", "en")).toBe("€10.00/L");
    expect(pricePerLitre(900, "???")).toBeNull();
  });
});
