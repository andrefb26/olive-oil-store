import { NextResponse } from "next/server";
import { orderTokenMatches } from "@/lib/server/access";
import { clearCart } from "@/lib/server/cart";
import { confirmationPath } from "@/lib/server/checkout";
import { prisma } from "@/lib/server/prisma";
import { getCurrentUser } from "@/lib/server/session";

// Return from Ifthenpay's card page. A Route Handler (not a page) because it
// clears the cart cookie, which a page render cannot do.
//
// This NEVER marks the order paid: only the authenticated callback does. The
// order page shows "confirming payment" until it arrives. The signed order
// token is what proves this visitor placed the order.

export async function GET(request: Request) {
  const url = new URL(request.url);
  const orderId = url.searchParams.get("order") ?? "";
  if (!orderTokenMatches(orderId, url.searchParams.get("t"))) return NextResponse.redirect(new URL("/cart", url));

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return NextResponse.redirect(new URL("/cart", url));

  await clearCart();
  return NextResponse.redirect(new URL(confirmationPath(order, await getCurrentUser()).replace("new=1", "paid=1"), url));
}
