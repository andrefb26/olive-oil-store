// Fills the admin with sample orders (every status, payment method and
// delivery type, spread over the last 6 months) for screenshots.
// All use @exemplo.invalid emails, so --remove deletes exactly these.
//
//   npm run db:demo-orders            (adds 40, with a customer account per person)
//   npm run db:demo-orders -- --users  (accounts only, for orders added before)
//   npm run db:demo-orders -- --remove

import { PrismaClient, type OrderStatus, type PaymentMethod, type PaymentStatus } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const DOMAIN = "@exemplo.invalid";
const COUNT = 40;

const PEOPLE = [
  ["Maria Fernandes", "Rua de Santo António 12", "4750-310", "Barcelos"],
  ["João Pereira", "Av. da Liberdade 210", "1250-147", "Lisboa"],
  ["Ana Costa", "Rua do Almada 88", "4050-036", "Porto"],
  ["Rui Martins", "Rua Direita 5", "3500-116", "Viseu"],
  ["Sofia Rodrigues", "Largo do Paço 3", "4700-424", "Braga"],
  ["Carlos Almeida", "Rua da Sé 40", "8000-138", "Faro"],
  ["Inês Sousa", "Rua Ferreira Borges 17", "3000-180", "Coimbra"],
  ["Pedro Gomes", "Rua 31 de Janeiro 9", "4900-526", "Viana do Castelo"],
  ["Beatriz Lopes", "Av. Central 61", "4710-229", "Braga"],
  ["Miguel Carvalho", "Rua de Aveiro 22", "3800-120", "Aveiro"],
  ["Helena Ribeiro", "Rua das Flores 101", "4050-265", "Porto"],
  ["Tiago Oliveira", "Rua Augusta 150", "1100-053", "Lisboa"],
] as const;

// Weighted so the dashboard looks like a real shop: mostly finished orders.
const STATUSES: OrderStatus[] = [
  ...Array<OrderStatus>(14).fill("DELIVERED"), ...Array<OrderStatus>(5).fill("SHIPPED"),
  ...Array<OrderStatus>(4).fill("PAID"), ...Array<OrderStatus>(4).fill("PREPARING"),
  ...Array<OrderStatus>(3).fill("READY_FOR_PICKUP"), ...Array<OrderStatus>(4).fill("PENDING"),
  "CANCELLED", "CANCELLED", "FAILED", "FAILED", "REFUNDED",
];
const METHODS: PaymentMethod[] = ["MBWAY", "MULTIBANCO", "CARD"];
const DAY = 24 * 60 * 60 * 1000;

const pick = <T>(list: readonly T[], i: number) => list[i % list.length];
const digits = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join("");

function paymentStatus(status: OrderStatus): PaymentStatus {
  if (status === "PENDING") return "PENDING";
  if (status === "FAILED") return "EXPIRED";
  if (status === "CANCELLED") return "CANCELLED";
  if (status === "REFUNDED") return "REFUNDED";
  return "PAID";
}

async function add() {
  const products = await prisma.product.findMany({ orderBy: { sortOrder: "asc" } });
  if (products.length === 0) throw new Error("No products: run npm run db:seed first.");
  const now = Date.now();

  for (let i = 0; i < COUNT; i++) {
    const status = STATUSES[i % STATUSES.length];
    // Newest first in the list: pending/preparing orders are recent, delivered ones older.
    const ageDays = ["PENDING", "PAID", "PREPARING", "READY_FOR_PICKUP"].includes(status) ? i % 4 : 5 + ((i * 37) % 175);
    const createdAt = new Date(now - ageDays * DAY - ((i * 7919) % DAY));
    const year = createdAt.getFullYear();
    const pickup = status === "READY_FOR_PICKUP" || i % 4 === 0;
    const [name, address, postalCode, city] = pick(PEOPLE, i);
    const method = pick(METHODS, i);

    const lines = products.slice(0, 1 + (i % products.length)).map((p, j) => ({
      productId: p.id, productName: p.name, volume: p.volume, unitPriceCents: p.priceCents, quantity: 1 + ((i + j) % 3),
    }));
    const subtotalCents = lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
    const shippingCents = pickup ? 0 : 514 + (i % 5) * 27;
    const totalCents = subtotalCents + shippingCents;
    // Pending ones expire in 30 days, so the nightly cleanup leaves them pending meanwhile.
    const expiresAt = new Date((status === "PENDING" ? now + 30 * DAY : createdAt.getTime() + 3 * DAY));
    const paid = paymentStatus(status) === "PAID" || status === "REFUNDED";
    const shipped = !pickup && (status === "SHIPPED" || status === "DELIVERED");

    await prisma.$transaction(async (tx) => {
      const seq = await tx.orderSequence.upsert({
        where: { key: `order-${year}` }, update: { value: { increment: 1 } }, create: { key: `order-${year}`, value: 1 },
      });
      await tx.order.create({
        data: {
          number: `${year}-${String(seq.value).padStart(4, "0")}`,
          status, locale: i % 6 === 5 ? "en" : "pt", createdAt,
          email: `${name.split(" ")[0].toLowerCase()}.${i}${DOMAIN}`, name, phone: `+3519${pick(["1", "3", "6"], i)}${digits(7)}`,
          deliveryMethod: pickup ? "PICKUP" : "CARRIER", shippingCents, subtotalCents, totalCents,
          ...(pickup ? {} : { recipientName: name, address, postalCode, city, country: "PT" }),
          nif: i % 3 === 0 ? `2${digits(8)}` : null,
          termsAcceptedAt: createdAt, termsVersion: "1", newsletter: i % 5 === 0,
          ...(shipped ? { carrier: pick(["CTT", "CTT_EXPRESSO"], i), trackingCode: `DA${digits(9)}PT`, shippedAt: new Date(createdAt.getTime() + 2 * DAY) } : {}),
          ...(status === "DELIVERED" ? { deliveredAt: new Date(createdAt.getTime() + (pickup ? 3 : 4) * DAY) } : {}),
          lines: { create: lines },
          payments: {
            create: {
              provider: method === "CARD" ? "STRIPE" : "IFTHENPAY", method, status: paymentStatus(status), amountCents: totalCents,
              refundedCents: status === "REFUNDED" ? totalCents : 0, createdAt,
              paidAt: paid ? new Date(createdAt.getTime() + 20 * 60 * 1000) : null,
              methodSummary: method === "CARD" ? `visa ****${digits(4)}` : null,
              ...(method === "MULTIBANCO" ? { mbEntity: "11249", mbReference: digits(9), expiresAt } : {}),
              ...(method === "MBWAY" ? { expiresAt } : {}),
              failureReason: status === "FAILED" ? "Pagamento não efetuado dentro do prazo" : null,
            },
          },
        },
      });
    });
  }
  console.log(`Added ${COUNT} demo orders.`);
  await linkUsers();
}

// One verified customer account per person, holding all of that person's demo orders.
// No password: they show in the admin but nobody can sign in with them.
async function linkUsers() {
  const orders = await prisma.order.findMany({ where: { email: { endsWith: DOMAIN } }, orderBy: { createdAt: "asc" } });
  for (const [name, address, postalCode, city] of PEOPLE) {
    const own = orders.filter((o) => o.name === name);
    if (own.length === 0) continue;
    const email = `${name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ /g, ".")}${DOMAIN}`;
    const first = own[0];
    const since = new Date(first.createdAt.getTime() - 2 * DAY);
    const data = {
      name, phone: first.phone, address, postalCode, city, nif: own.find((o) => o.nif)?.nif ?? null,
      newsletter: own.some((o) => o.newsletter), newsletterSince: own.some((o) => o.newsletter) ? since : null,
    };
    const user = await prisma.user.upsert({
      where: { email },
      update: data,
      create: { ...data, email, role: "CUSTOMER", emailVerifiedAt: since, createdAt: since },
    });
    await prisma.order.updateMany({ where: { id: { in: own.map((o) => o.id) } }, data: { userId: user.id, email, phone: first.phone } });
  }
  console.log("Linked demo orders to customer accounts.");
}

async function remove() {
  const { count } = await prisma.order.deleteMany({ where: { email: { endsWith: DOMAIN } } });
  const users = await prisma.user.deleteMany({ where: { email: { endsWith: DOMAIN }, role: "CUSTOMER" } });
  console.log(`Removed ${count} demo orders and ${users.count} demo accounts.`);
}

(process.argv.includes("--remove") ? remove() : process.argv.includes("--users") ? linkUsers() : add())
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
