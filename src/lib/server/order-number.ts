import "server-only";
import type { Prisma } from "@prisma/client";
import { isUniqueViolation, prisma } from "./prisma";

// Readable order numbers: 2026-0007.
//
// A count() is not a reservation: two parallel checkouts would read the same
// count. The OrderSequence counter is incremented atomically by the database.
// It also self-heals: if the counter ever falls behind existing orders
// (a partial restore, an import), a collision resyncs it and retries in a NEW
// transaction, because the rollback undoes the increment too.

const MAX_ATTEMPTS = 5;

const keyFor = (year: number) => `order-${year}`;

export function formatOrderNumber(year: number, value: number): string {
  return `${year}-${String(value).padStart(4, "0")}`;
}

async function highestUsed(year: number): Promise<number> {
  const orders = await prisma.order.findMany({
    where: { number: { startsWith: `${year}-` } },
    select: { number: true },
  });
  return orders.reduce((max, { number }) => {
    const seq = Number(number.slice(String(year).length + 1));
    return Number.isInteger(seq) && seq > max ? seq : max;
  }, 0);
}

/** Moves the counter ahead of what exists. Runs outside any checkout transaction. */
export async function syncSequence(year = new Date().getFullYear()): Promise<number> {
  const key = keyFor(year);
  const used = await highestUsed(year);
  const current = await prisma.orderSequence.findUnique({ where: { key } });
  if (current && current.value >= used) return current.value;
  await prisma.orderSequence.upsert({ where: { key }, update: { value: used }, create: { key, value: used } });
  return used;
}

async function reserve(tx: Prisma.TransactionClient, year: number): Promise<string> {
  const sequence = await tx.orderSequence.upsert({
    where: { key: keyFor(year) },
    update: { value: { increment: 1 } },
    create: { key: keyFor(year), value: 1 },
  });
  return formatOrderNumber(year, sequence.value);
}

/** Runs `create(tx, number)` in a transaction, retrying with a fresh number on collision. */
export async function createWithOrderNumber<T>(
  create: (tx: Prisma.TransactionClient, number: string) => Promise<T>,
  year = new Date().getFullYear(),
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    try {
      return await prisma.$transaction(async (tx) => create(tx, await reserve(tx, year)));
    } catch (error) {
      if (!isUniqueViolation(error, "number")) throw error;
      lastError = error;
      await syncSequence(year);
    }
  }
  throw lastError;
}
