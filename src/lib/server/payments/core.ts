import "server-only";
import type { Payment } from "@prisma/client";
import { prisma } from "../prisma";
import { notify } from "../notifications";
import { releaseStock } from "../stock";
import { audit } from "../audit";

// What every payment provider shares. Two invariants, whatever the provider:
//  1. What is charged is rebuilt from the SAVED order, never from the cart or
//     the form. The provider is not the source of truth for prices.
//  2. PAID is only written from an authenticated webhook, and only after the
//     amount received matches the order total. Return pages never mark paid.

export async function markPaid({
  payment,
  amountReceived,
  methodSummary,
}: {
  payment: Payment;
  amountReceived?: number | null;
  methodSummary?: string | null;
}): Promise<{ ok: boolean; reason?: string; repeated?: boolean }> {
  const order = await prisma.order.findUnique({ where: { id: payment.orderId } });
  if (!order) return { ok: false, reason: "Order not found." };

  if (Number.isInteger(amountReceived) && amountReceived !== order.totalCents) {
    // Cheap, and catches both a bug of ours and tampering.
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: "FAILED",
        failureReason: `Amount mismatch: received ${amountReceived}, expected ${order.totalCents}.`,
      },
    });
    return { ok: false, reason: "Amount mismatch." };
  }

  if (payment.status === "PAID" && order.status !== "PENDING") return { ok: true, repeated: true };

  // A late payment (a Multibanco reference paid after the order was given up)
  // still counts, but its stock had been put back: take it out again, even
  // below zero, so the oversell shows up in the admin instead of hiding.
  const revived = order.status === "FAILED" || order.status === "CANCELLED";

  const updated = await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "PAID",
        paidAt: new Date(),
        methodSummary: methodSummary || payment.methodSummary,
      },
    });
    if (revived) {
      const lines = await tx.orderLine.findMany({ where: { orderId: order.id } });
      for (const line of lines) {
        await tx.product.updateMany({
          where: { id: line.productId, manageStock: true },
          data: { stock: { decrement: line.quantity } },
        });
      }
    }
    return tx.order.update({ where: { id: order.id }, data: { status: "PAID" } });
  });

  if (revived) {
    await audit(null, "PAID_AFTER_FAILURE", order.id, { number: order.number, previousStatus: order.status });
  }

  // Never throws: a failed email must not undo the payment. Invoices are
  // issued by hand in the invoicing program (see the "Fatura" box on the admin order page).
  await notify("PAYMENT_CONFIRMED", { order: updated });

  return { ok: true };
}

/** Returns true when the order itself moved to FAILED (so its stock should be released once). */
export async function markFailed(payment: Payment, reason?: string | null): Promise<boolean> {
  const [, order] = await prisma.$transaction([
    prisma.payment.update({
      where: { id: payment.id },
      data: { status: "FAILED", failureReason: reason || "Payment declined." },
    }),
    prisma.order.updateMany({ where: { id: payment.orderId, status: "PENDING" }, data: { status: "FAILED" } }),
  ]);
  return order.count > 0;
}

/** Puts back the stock of an order that will not be fulfilled. Never throws. */
export async function releaseOrderStock(orderId: string) {
  try {
    const lines = await prisma.orderLine.findMany({ where: { orderId } });
    await prisma.$transaction(async (tx) => releaseStock(tx, lines));
  } catch (error) {
    console.error("[payments] stock release failed:", (error as Error).message);
  }
}

export async function findPayment({
  externalRef,
  orderId,
}: {
  externalRef?: string | null;
  orderId?: string | null;
}): Promise<Payment | null> {
  if (externalRef) {
    const byRef = await prisma.payment.findUnique({ where: { externalRef } });
    if (byRef) return byRef;
  }
  if (orderId) {
    return prisma.payment.findFirst({ where: { orderId }, orderBy: { createdAt: "desc" } });
  }
  return null;
}
