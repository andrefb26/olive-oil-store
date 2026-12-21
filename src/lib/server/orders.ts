import "server-only";
import type { User } from "@prisma/client";
import type { Bilingual } from "@/lib/shop/labels";
import { canViewOrder, orderAccessToken } from "./access";
import { prisma } from "./prisma";
import { availableMethods, hasLiveInstructions, startPayment } from "./payments";
import { OutOfStockError, releaseStock, reserveStock } from "./stock";

/** Everything an order page shows. Null when missing OR not allowed: the two are indistinguishable on purpose. */
export async function loadOrderForViewer(orderId: string, token: string | null, user: User | null) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      lines: true,
      payments: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!order || !canViewOrder(order, token, user)) return null;

  const payment = order.payments[0] ?? null;
  const canPay = ["PENDING", "FAILED"].includes(order.status) && !hasLiveInstructions(payment) && availableMethods(order).length > 0;
  return {
    order,
    payment,
    canPay,
    paymentMethods: canPay ? availableMethods(order) : [],
    // Every link on the page must carry the token, or a guest loses access on the first click.
    token: orderAccessToken(order.id),
  };
}

export type RetryResult = { redirectUrl: string } | { error: Bilingual };

/** Retry payment on an unpaid order, by its owner or a holder of its link. */
export async function retryPayment({
  orderId,
  token,
  user,
  method,
}: {
  orderId: string;
  token: string | null;
  user: User | null;
  method: string;
}): Promise<RetryResult> {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { lines: true, payments: { orderBy: { createdAt: "desc" } } } });
  if (!order || !canViewOrder(order, token, user)) {
    return { error: { pt: "Encomenda não encontrada.", en: "Order not found." } };
  }

  const back = user && order.userId === user.id ? `/account/orders/${order.id}` : `/order/${order.id}?t=${orderAccessToken(order.id)}`;
  if (!["PENDING", "FAILED"].includes(order.status) || hasLiveInstructions(order.payments[0])) return { redirectUrl: back };

  const methods = availableMethods(order);
  if (!methods.includes(method as (typeof methods)[number])) {
    return { error: { pt: "Escolha um meio de pagamento disponível.", en: "Choose an available payment method." } };
  }

  // A FAILED order had its stock released: reserve it again first.
  const revived = order.status === "FAILED";
  if (revived) {
    try {
      await prisma.$transaction(async (tx) => {
        const products = await tx.product.findMany({ where: { id: { in: order.lines.map((l) => l.productId) } } });
        await reserveStock(
          tx,
          order.lines.map((line) => ({ product: products.find((p) => p.id === line.productId)!, quantity: line.quantity })),
        );
        await tx.order.update({ where: { id: order.id }, data: { status: "PENDING" } });
      });
    } catch (error) {
      if (error instanceof OutOfStockError) {
        return {
          error: {
            pt: `Já não temos stock de ${error.product.name} ${error.product.volume} para esta encomenda. Contacte-nos.`,
            en: `We no longer have stock of ${error.product.nameEn} ${error.product.volume} for this order. Please contact us.`,
          },
        };
      }
      throw error;
    }
  }

  try {
    // Each attempt is numbered, so a retry starts a fresh payment.
    const started = await startPayment({ order: { ...order, status: "PENDING" }, method, attempt: order.payments.length });
    // MB WAY / Multibanco: the new instructions show on the order page.
    return { redirectUrl: started.redirectUrl ?? back };
  } catch (error) {
    console.error("[orders] payment retry failed:", (error as Error).message);
    if (revived) {
      await prisma.$transaction(async (tx) => {
        await releaseStock(tx, order.lines);
        await tx.order.update({ where: { id: order.id }, data: { status: "FAILED" } });
      });
    }
    return {
      error: {
        pt: "Não foi possível iniciar o pagamento. Tente outro meio de pagamento ou tente de novo dentro de momentos.",
        en: "We could not start the payment. Try another payment method, or try again in a moment.",
      },
    };
  }
}
