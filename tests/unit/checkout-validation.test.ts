import { describe, expect, it } from "vitest";
import { validateCheckout, type CheckoutFields } from "@/lib/server/checkout";

const base: CheckoutFields = {
  email: "Ana@Example.pt",
  emailConfirm: "ana@example.pt",
  name: "Ana Silva",
  phone: "912 345 678",
  deliveryMethod: "PICKUP",
  recipientName: "",
  address: "",
  country: "PT",
  postalCode: "",
  city: "",
  notes: "",
  nif: "",
  billingDifferent: false,
  billingName: "",
  billingAddress: "",
  billingPostalCode: "",
  billingCity: "",
  billingCountry: "PT",
  paymentMethod: "",
  acceptTerms: true,
  newsletter: false,
};

describe("checkout validation", () => {
  it("accepts a pickup order and normalises contact data", () => {
    const result = validateCheckout(base);
    expect("data" in result && result.data).toMatchObject({ email: "ana@example.pt", phone: "+351912345678", deliveryMethod: "PICKUP" });
  });

  it("requires the address only for carrier delivery", () => {
    const result = validateCheckout({ ...base, deliveryMethod: "CARRIER" });
    expect("errors" in result && Object.keys(result.errors).sort()).toEqual(["address", "city", "postalCode", "recipientName"]);
  });

  it("delivers only to mainland Portugal and points the rest to the mill", () => {
    const carrier = { ...base, deliveryMethod: "CARRIER", recipientName: "Anna", address: "Rua A, 1", city: "Vila Exemplo" };
    const pt = validateCheckout({ ...carrier, country: "PT", postalCode: "4000-123" });
    expect("data" in pt && pt.data.postalCode).toBe("4000-123");
    const badPostal = validateCheckout({ ...carrier, country: "PT", postalCode: "10115" });
    expect("errors" in badPostal && badPostal.errors.postalCode?.en).toContain("1234-567");
    const de = validateCheckout({ ...carrier, country: "DE", postalCode: "10115" });
    expect("errors" in de && de.errors.country?.pt).toContain("contacte o lagar");
    const azores = validateCheckout({ ...carrier, country: "PT", postalCode: "9500-123" });
    expect("errors" in azores && azores.errors.postalCode?.pt).toContain("contacte o lagar");
  });

  it("still takes a foreign billing address", () => {
    const billing = { billingDifferent: true, billingName: "Anna", billingAddress: "Hauptstr. 1", billingCity: "Berlin", billingCountry: "DE", billingPostalCode: "10115" };
    const result = validateCheckout({ ...base, ...billing });
    expect("data" in result && result.data.billingPostalCode).toBe("10115");
  });

  it("explains a mismatched email with a suggestion", () => {
    const result = validateCheckout({ ...base, email: "ana@gmial.com", emailConfirm: "ana@gmail.com" });
    expect("errors" in result && result.errors.emailConfirm?.pt).toContain("ana@gmail.com");
  });

  it("rejects invalid NIF, missing terms and half a billing address", () => {
    const result = validateCheckout({ ...base, nif: "123456780", acceptTerms: false, billingDifferent: true, billingName: "X" });
    expect("errors" in result && Object.keys(result.errors).sort()).toEqual(
      ["acceptTerms", "billingAddress", "billingCity", "billingPostalCode", "nif"].sort(),
    );
  });

  it("gives every error in both languages", () => {
    const result = validateCheckout({ ...base, email: "", name: "", phone: "", deliveryMethod: "" });
    if (!("errors" in result)) throw new Error("expected errors");
    for (const message of Object.values(result.errors)) {
      expect(message?.pt).toBeTruthy();
      expect(message?.en).toBeTruthy();
    }
  });
});
