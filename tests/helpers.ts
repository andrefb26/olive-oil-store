import { execSync } from "node:child_process";
import type { Product } from "@prisma/client";
import { prisma } from "@/lib/server/prisma";
import type { ResolvedCart } from "@/lib/server/cart";
import type { ValidCheckout } from "@/lib/server/checkout";

let migrated = false;

/** Applies migrations once, then empties every table. */
export async function resetDatabase() {
  if (!migrated) {
    execSync("npx prisma migrate deploy", { env: { ...process.env }, stdio: "ignore" });
    migrated = true;
  }
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename::text AS tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);
}

export async function makeProduct(data: Partial<Product> = {}) {
  return prisma.product.create({
    data: {
      slug: `oil-${Math.random().toString(36).slice(2, 8)}`,
      name: "Azeite Virgem Extra",
      nameEn: "Extra Virgin Olive Oil",
      volume: "0,75 L",
      priceCents: 900,
      weightGrams: 1150,
      ...data,
    },
  });
}

export function cartOf(...lines: [Product, number][]): ResolvedCart {
  const resolved = lines.map(([product, quantity]) => ({ product, quantity, totalCents: product.priceCents * quantity }));
  return {
    lines: resolved,
    subtotalCents: resolved.reduce((s, l) => s + l.totalCents, 0),
    itemCount: resolved.reduce((s, l) => s + l.quantity, 0),
  };
}

export function checkoutData(overrides: Partial<ValidCheckout> = {}): ValidCheckout {
  return {
    email: "cliente@example.pt",
    emailConfirm: "cliente@example.pt",
    name: "Ana Silva",
    phone: "+351912345678",
    deliveryMethod: "PICKUP",
    recipientName: "",
    address: "",
    country: "PT",
    postalCode: null,
    city: "",
    notes: "",
    nif: null,
    billingDifferent: false,
    billingName: "",
    billingAddress: "",
    billingPostalCode: null,
    billingCity: "",
    billingCountry: "PT",
    paymentMethod: "",
    acceptTerms: true,
    newsletter: false,
    ...overrides,
  };
}
