// Seeds products, shipping rates, settings and the first admin account.
// Idempotent: safe to run again; it never overwrites what an admin changed.
//
//   npm run db:seed

import { PrismaClient, type ShippingZone } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "../src/lib/server/password";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

// Slugs match the cards on /product. Prices and weights come from the old
// store and are [TO CONFIRM]: weight drives shipping, so a wrong weight gives
// wrong shipping on every order.
const PRODUCTS = [
  { slug: "azeite-virgem-extra-075l", name: "Azeite Virgem", nameEn: "Virgin Olive Oil", volume: "0,75 L", priceCents: 700, weightGrams: 1150, sortOrder: 1 },
  { slug: "azeite-virgem-2l", name: "Azeite Virgem", nameEn: "Virgin Olive Oil", volume: "2 L", priceCents: 1600, weightGrams: 1900, sortOrder: 2 },
  { slug: "azeite-virgem-5l", name: "Azeite Virgem", nameEn: "Virgin Olive Oil", volume: "5 L", priceCents: 4000, weightGrams: 4700, sortOrder: 3 },
];

// Mainland: CTT Expresso "Em Dois Dias", home delivery, table checked on
// 22/09/2026 by the old store, with 6% added to CTT's ex-VAT prices and no
// energy surcharge [TO CONFIRM the VAT rate and surcharge]. CTT bills the
// greater of real and volumetric weight; this only knows the real weight.
// Mainland only: the islands and abroad are arranged by contacting the mill.
const RATES: [ShippingZone, number, number][] = [
  ["MAINLAND", 1000, 514],
  ["MAINLAND", 2000, 541],
  ["MAINLAND", 3000, 554],
  ["MAINLAND", 4000, 585],
  ["MAINLAND", 5000, 600],
  ["MAINLAND", 6000, 613],
  ["MAINLAND", 7000, 625],
  ["MAINLAND", 8000, 640],
  ["MAINLAND", 9000, 671],
  ["MAINLAND", 10000, 692],
  ["MAINLAND", 15000, 780],
  ["MAINLAND", 20000, 918],
  ["MAINLAND", 25000, 1081],
  ["MAINLAND", 30000, 1224],
];

const SETTINGS = [
  { key: "shipping.fallbackCostCents", value: "500", description: "Custo de envio de recurso, usado quando não há escalões." },
  { key: "shipping.extraPerKgCents", value: "150", description: "Suplemento por quilo acima do escalão mais alto." },
];

async function main() {
  for (const product of PRODUCTS) {
    const existing = await prisma.product.findUnique({ where: { slug: product.slug } });
    if (!existing) await prisma.product.create({ data: product });
  }
  console.log(`Products: ${PRODUCTS.length}`);

  for (const [zone, maxWeightGrams, costCents] of RATES) {
    await prisma.shippingRate.upsert({
      where: { zone_maxWeightGrams: { zone, maxWeightGrams } },
      update: {},
      create: { zone, maxWeightGrams, costCents },
    });
  }
  console.log(`Shipping rates: ${RATES.length}`);

  for (const setting of SETTINGS) {
    await prisma.setting.upsert({ where: { key: setting.key }, update: {}, create: setting });
  }

  const email = (process.env.ADMIN_EMAIL ?? "geral@lagar-demo.example").toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (await prisma.user.findUnique({ where: { email } })) {
    console.log(`Admin already exists: ${email}`);
  } else if (!password || password.length < 10) {
    console.log("No admin created: set ADMIN_PASSWORD (10+ characters) in .env and run the seed again.");
  } else {
    await prisma.user.create({
      data: {
        name: process.env.ADMIN_NAME ?? "Administrador",
        email,
        passwordHash: await hashPassword(password),
        emailVerifiedAt: new Date(),
        role: "ADMIN",
      },
    });
    console.log(`Admin created: ${email} — change the password after the first sign-in.`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
