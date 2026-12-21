import "server-only";
import type { Prisma, Product } from "@prisma/client";

// Stock reservation is a conditional update, never "read then subtract":
//
//     UPDATE Product SET stock = stock - q WHERE id = ? AND stock >= q
//
// The check and the subtraction are one atomic operation, so two people
// buying the last bottle cannot both get it. `count: 0` means someone else got
// there first; since this runs inside the order transaction, throwing rolls
// everything back. Only products with `manageStock` on are touched.

export class OutOfStockError extends Error {
  constructor(public product: Pick<Product, "name" | "nameEn" | "volume">) {
    super(`Out of stock: ${product.name} ${product.volume}`);
    this.name = "OutOfStockError";
  }
}

type Tx = Prisma.TransactionClient;

export async function reserveStock(
  tx: Tx,
  lines: { product: Pick<Product, "id" | "manageStock" | "name" | "nameEn" | "volume">; quantity: number }[],
) {
  for (const { product, quantity } of lines) {
    if (!product.manageStock) continue;
    const { count } = await tx.product.updateMany({
      where: { id: product.id, manageStock: true, stock: { gte: quantity } },
      data: { stock: { decrement: quantity } },
    });
    if (count === 0) throw new OutOfStockError(product);
  }
}

/** Returns stock when an order is cancelled or its payment fails. */
export async function releaseStock(tx: Tx, lines: { productId: string; quantity: number }[]) {
  for (const line of lines) {
    await tx.product.updateMany({
      where: { id: line.productId, manageStock: true },
      data: { stock: { increment: line.quantity } },
    });
  }
}

/** Can this product be bought in this quantity? Used by views. */
export function canBuy(product: Pick<Product, "available" | "manageStock" | "stock">, quantity = 1): boolean {
  if (!product.available) return false;
  if (!product.manageStock) return true;
  return product.stock >= quantity;
}
