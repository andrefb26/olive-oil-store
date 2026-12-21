"use server";

import { notFound, redirect } from "next/navigation";
import { canViewOrder, orderAccessToken } from "@/lib/server/access";
import { clearCart } from "@/lib/server/cart";
import { markPaid } from "@/lib/server/payments/core";
import { isDemoPayment } from "@/lib/server/payments/demo";
import { prisma } from "@/lib/server/prisma";
import { getCurrentUser } from "@/lib/server/session";
import { DEMO_MODE } from "@/lib/demo";

// "Confirm" a simulated payment (demo mode only). Goes through the same
// markPaid as the real webhook, so the amount check and the PAID transition
// are exactly the production code path.
export async function simulatePaymentAction(formData: FormData) {
  if (!DEMO_MODE) notFound();
  const paymentId = String(formData.get("paymentId") ?? "");
  const token = String(formData.get("t") ?? "") || null;

  const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { order: true } });
  if (!payment || !isDemoPayment(payment)) notFound();
  if (!canViewOrder(payment.order, token, await getCurrentUser())) notFound();

  if (payment.status === "PENDING") {
    await markPaid({
      payment,
      amountReceived: payment.amountCents,
      methodSummary: payment.method === "CARD" ? "Cartão (simulação)" : payment.method === "MBWAY" ? "MB WAY (simulação)" : "Multibanco (simulação)",
    });
  }

  if (payment.method === "CARD") {
    // Same landing as the real card return: clears the cart, then the order page.
    redirect(`/checkout/success?order=${payment.orderId}&t=${orderAccessToken(payment.orderId)}`);
  }
  redirect(token ? `/order/${payment.orderId}?t=${token}&paid=1` : `/account/orders/${payment.orderId}?paid=1`);
}
