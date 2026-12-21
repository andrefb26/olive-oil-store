import "server-only";
import { cookies } from "next/headers";
import type { Product } from "@prisma/client";
import { config } from "./config";
import { prisma } from "./prisma";
import { sign, unsign } from "./tokens";
import { CART_COUNT_COOKIE, MAX_QUANTITY } from "@/lib/shop/labels";

// The cart lives in a signed cookie as { slug: quantity } only. It never holds
// prices: those are always re-read from the database, so tampering with the
// cookie can at most ask for a different quantity.

export type Cart = Record<string, number>;

export type CartLine = { product: Product; quantity: number; totalCents: number };

export type ResolvedCart = { lines: CartLine[]; subtotalCents: number; itemCount: number };

const cookieName = () => `${config.cookiePrefix}cart`;

/** Drops anything malformed rather than failing. */
export function parseCart(raw: string | null): Cart {
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return {};

  const clean: Cart = {};
  for (const [slug, quantity] of Object.entries(data)) {
    const q = Number(quantity);
    if (slug.length <= 120 && Number.isInteger(q) && q > 0) clean[slug] = Math.min(q, MAX_QUANTITY);
  }
  return clean;
}

export async function readCart(): Promise<Cart> {
  const store = await cookies();
  return parseCart(unsign(store.get(cookieName())?.value));
}

/** Only callable from Server Actions and Route Handlers. */
export async function writeCart(cart: Cart): Promise<void> {
  const store = await cookies();
  const count = Object.values(cart).reduce((sum, q) => sum + q, 0);

  const options = {
    sameSite: "lax" as const,
    secure: config.isProduction,
    path: "/",
    maxAge: config.cartMaxAgeMs / 1000,
  };

  if (count === 0) {
    // Expire with the same attributes: a __Host- cookie can only be changed
    // (or deleted) with Secure set, which cookies().delete() does not send.
    store.set(cookieName(), "", { ...options, httpOnly: true, maxAge: 0 });
    store.set(CART_COUNT_COOKIE, "", { ...options, maxAge: 0 });
    return;
  }

  store.set(cookieName(), sign(JSON.stringify(cart)), { ...options, httpOnly: true });
  store.set(CART_COUNT_COOKIE, String(count), { ...options, httpOnly: false });
}

export async function clearCart(): Promise<void> {
  await writeCart({});
}

/** Joins the cart with current catalogue prices. Unavailable products drop out. */
export async function resolveCart(cart: Cart): Promise<ResolvedCart> {
  const slugs = Object.keys(cart);
  if (slugs.length === 0) return { lines: [], subtotalCents: 0, itemCount: 0 };

  const products = await prisma.product.findMany({
    where: { slug: { in: slugs }, available: true },
    orderBy: { sortOrder: "asc" },
  });

  const lines = products.map((product) => {
    const quantity = Math.min(cart[product.slug], MAX_QUANTITY);
    return { product, quantity, totalCents: product.priceCents * quantity };
  });

  return {
    lines,
    subtotalCents: lines.reduce((sum, line) => sum + line.totalCents, 0),
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
  };
}
