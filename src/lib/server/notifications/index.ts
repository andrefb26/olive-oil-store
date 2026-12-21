import "server-only";
import type { NotificationChannel, NotificationEvent as AnyEvent, Order, OrderLine, Payment } from "@prisma/client";
import { config } from "../config";
import { sendEmail } from "../email";
import { isUniqueViolation, prisma } from "../prisma";
import { sendSms } from "./sms";
import * as templates from "./templates";

// Single exit for transactional notifications. Three guarantees:
//  1. NEVER THROWS. Callers are checkout and payment webhooks; an SMS gateway
//     being down must not make a confirmed payment look failed, nor return a
//     500 that makes the provider replay the event forever.
//  2. EVERYTHING IS LOGGED in the Notification table (visible in the admin).
//  3. NO REPEATS. @@unique([orderId, channel, event]) turns "already sent?"
//     into a create that fails with P2002, so a replayed webhook sends nothing.

// INVOICE_ISSUED stays in the database enum for old rows; invoices are now
// sent by hand from the invoicing program, so the shop never emits it.
type NotificationEvent = Exclude<AnyEvent, "INVOICE_ISSUED">;

type Payloads = {
  ORDER_CREATED: { order: Order; payment?: Payment | null; lines?: OrderLine[] };
  PAYMENT_CONFIRMED: { order: Order; lines?: OrderLine[] };
  ORDER_SHIPPED: { order: Order };
  READY_FOR_PICKUP: { order: Order };
};

const TEMPLATES: { [E in NotificationEvent]: (data: Payloads[E]) => templates.Message } = {
  ORDER_CREATED: templates.orderCreated,
  PAYMENT_CONFIRMED: templates.paymentConfirmed,
  ORDER_SHIPPED: templates.orderShipped,
  READY_FOR_PICKUP: templates.readyForPickup,
};

/** Reserves (order, channel, event) before sending; null when already sent. */
async function reserve(orderId: string, channel: NotificationChannel, event: NotificationEvent, destination: string) {
  try {
    return await prisma.notification.create({ data: { orderId, channel, event, destination, status: "SENT" } });
  } catch (error) {
    if (isUniqueViolation(error)) return null;
    throw error;
  }
}

export async function notify<E extends NotificationEvent>(event: E, data: Payloads[E]): Promise<void> {
  try {
    const { order } = data;
    // The two emails that confirm the contract list what was bought.
    const withLines =
      event === "ORDER_CREATED" || event === "PAYMENT_CONFIRMED"
        ? { ...data, lines: await prisma.orderLine.findMany({ where: { orderId: order.id }, orderBy: { id: "asc" } }) }
        : data;
    const message = TEMPLATES[event](withLines);

    const emailRow = await reserve(order.id, "EMAIL", event, order.email);
    if (emailRow) {
      try {
        await sendEmail({ to: order.email, subject: message.subject, text: message.text });
      } catch (error) {
        const reason = (error as Error).message;
        console.error(`[notifications] email ${event} failed:`, reason);
        await prisma.notification.update({ where: { id: emailRow.id }, data: { status: "FAILED", failureReason: reason } });
      }
    }

    if (order.phone) {
      const channel = config.sms.channel;
      const smsRow = await reserve(order.id, channel, event, order.phone);
      if (smsRow) {
        const result = await sendSms({ to: order.phone, text: message.sms, channel });
        await prisma.notification.update({ where: { id: smsRow.id }, data: result });
      }
    }
  } catch (error) {
    // Last safety net: not even a template bug may break a checkout or webhook.
    console.error(`[notifications] ${event} failed completely:`, (error as Error).message);
  }
}
