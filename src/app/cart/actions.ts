"use server";

import { prisma } from "@/lib/server/prisma";
import { readCart, writeCart } from "@/lib/server/cart";
import { rateLimit } from "@/lib/server/rate-limit";
import { canBuy } from "@/lib/server/stock";
import { MAX_QUANTITY, type Bilingual } from "@/lib/shop/labels";

export type AddToCartResult = { ok: true } | { ok: false; error: Bilingual };

const TOO_MANY: Bilingual = {
  pt: "Demasiados pedidos em pouco tempo. Aguarde um momento.",
  en: "Too many requests. Please wait a moment.",
};

function quantityOf(value: unknown, min: number): number | null {
  const q = Number(value);
  return Number.isInteger(q) && q >= min && q <= MAX_QUANTITY ? q : null;
}

export async function addToCart(slug: string, quantity = 1): Promise<AddToCartResult> {
  if (!(await rateLimit("cart", 120, 15 * 60 * 1000))) return { ok: false, error: TOO_MANY };

  const q = quantityOf(quantity, 1);
  const product = typeof slug === "string" ? await prisma.product.findUnique({ where: { slug } }) : null;
  if (!q || !product || !canBuy(product)) {
    return { ok: false, error: { pt: "Este produto já não está disponível.", en: "This product is no longer available." } };
  }

  const cart = await readCart();
  let next = Math.min((cart[slug] ?? 0) + q, MAX_QUANTITY);
  if (product.manageStock) next = Math.min(next, product.stock);
  await writeCart({ ...cart, [slug]: next });
  return { ok: true };
}

/** Form action: sets an exact quantity; 0 removes the line. */
export async function setCartQuantity(formData: FormData): Promise<void> {
  if (!(await rateLimit("cart", 120, 15 * 60 * 1000))) return;

  const slug = String(formData.get("slug") ?? "");
  const quantity = quantityOf(formData.get("quantity"), 0);
  if (!slug || quantity === null) return;

  const cart = await readCart();
  if (quantity === 0) delete cart[slug];
  else cart[slug] = quantity;
  await writeCart(cart);
}
