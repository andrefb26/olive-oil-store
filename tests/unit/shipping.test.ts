import { describe, expect, it } from "vitest";
import { costFromBrackets, totalWeightGrams, zoneFor, zoneForPostalCode } from "@/lib/server/shipping";
import { carrierLabel, trackingUrl } from "@/lib/shop/carriers";

describe("shipping zones", () => {
  it("ships only to mainland Portugal", () => {
    expect(zoneFor("pt", "4000-123")).toBe("MAINLAND");
    expect(zoneFor("PT", "9000-001")).toBeNull();
    expect(zoneFor("PT", "9500-123")).toBeNull();
    expect(zoneFor("ES", "28001")).toBeNull();
    expect(zoneFor("US", "10001")).toBeNull();
  });

  it("derives the zone from the postal code", () => {
    expect(zoneForPostalCode("4000-123")).toBe("MAINLAND");
    expect(zoneForPostalCode("9000-001")).toBe("MADEIRA");
    expect(zoneForPostalCode("9399-999")).toBe("MADEIRA");
    expect(zoneForPostalCode("9500-123")).toBe("AZORES");
  });

  it("falls back to mainland for invalid codes, so shipping never blocks checkout", () => {
    expect(zoneForPostalCode("")).toBe("MAINLAND");
    expect(zoneForPostalCode("abc")).toBe("MAINLAND");
  });
});

describe("shipping cost", () => {
  const brackets = [
    { maxWeightGrams: 1000, costCents: 514 },
    { maxWeightGrams: 2000, costCents: 541 },
    { maxWeightGrams: 30000, costCents: 1224 },
  ];

  it("uses the first bracket that fits", () => {
    expect(costFromBrackets(1000, brackets, 150)).toBe(514);
    expect(costFromBrackets(1001, brackets, 150)).toBe(541);
  });

  it("adds a surcharge per extra kilo above the heaviest bracket", () => {
    expect(costFromBrackets(30001, brackets, 150)).toBe(1224 + 150);
    expect(costFromBrackets(32500, brackets, 150)).toBe(1224 + 3 * 150);
  });

  it("takes weight from the catalogue", () => {
    const lines = [
      { product: { weightGrams: 1150 }, quantity: 2, totalCents: 1800 },
      { product: { weightGrams: 4700 }, quantity: 1, totalCents: 5000 },
    ];
    expect(totalWeightGrams(lines)).toBe(7000);
  });
});

describe("carriers", () => {
  it("builds tracking links and escapes the code", () => {
    expect(trackingUrl("DPD", "AB 12")).toBe("https://tracking.dpd.de/status/pt_PT/parcel/AB%2012");
    expect(trackingUrl("OTHER", "X1")).toBeNull();
    expect(trackingUrl("NOPE", "X1")).toBeNull();
    expect(trackingUrl("CTT", "")).toBeNull();
    expect(carrierLabel("CTT_EXPRESSO")).toBe("CTT Expresso");
  });
});
