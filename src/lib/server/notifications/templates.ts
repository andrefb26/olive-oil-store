import "server-only";
import type { Order, OrderLine, Payment } from "@prisma/client";
import { formatMoney } from "@/lib/shop/money";
import { carrierLabel, trackingUrl } from "@/lib/shop/carriers";
import { BUSINESS, businessAddressLine } from "@/lib/shop/business";
import { OPENING_HOURS, hoursLine } from "@/lib/business";
import { DELIVERY_METHOD } from "@/lib/shop/labels";
import { config } from "../config";
import { orderUrl } from "../access";

// The text of every notification, in one place. Email and SMS come from the
// same data so a customer never gets the Multibanco reference by email and
// something else by SMS.
//  • SMS are short on purpose: every 160 characters is a billed segment.
//  • No full addresses or NIFs: messages end up in gateway logs.

export type Message = { subject: string; text: string; sms: string };

type Lang = "pt" | "en";
const SIGNATURE = BUSINESS.name;

function firstName(name: string, lang: Lang) {
  return name.trim().split(/\s+/)[0] || (lang === "pt" ? "cliente" : "there");
}

function dateLong(date: Date, lang: Lang) {
  return new Intl.DateTimeFormat(lang === "pt" ? "pt-PT" : "en-GB", { dateStyle: "long" }).format(date);
}

function paymentInstructions(payment: Payment | null | undefined, lang: Lang) {
  if (!payment || payment.status === "PAID") return { email: "", sms: "" };
  const amount = formatMoney(payment.amountCents, lang);

  if (payment.method === "MULTIBANCO" && payment.mbEntity && payment.mbReference) {
    const until = payment.expiresAt
      ? `\n${lang === "pt" ? "Validade" : "Valid until"}: ${dateLong(payment.expiresAt, lang)}`
      : "";
    return lang === "pt"
      ? {
          email:
            `\nPague por Multibanco (homebanking ou caixa automática):\n` +
            `  Entidade:   ${payment.mbEntity}\n  Referência: ${payment.mbReference}\n  Montante:   ${amount}${until}\n`,
          sms: `Multibanco Ent.${payment.mbEntity} Ref.${payment.mbReference} ${amount}.`,
        }
      : {
          email:
            `\nPay by Multibanco (home banking or ATM):\n` +
            `  Entity:    ${payment.mbEntity}\n  Reference: ${payment.mbReference}\n  Amount:    ${amount}${until}\n`,
          sms: `Multibanco Ent.${payment.mbEntity} Ref.${payment.mbReference} ${amount}.`,
        };
  }

  if (payment.method === "MBWAY") {
    return lang === "pt"
      ? {
          email: `\nEnviámos um pedido MB WAY para o seu telemóvel.\nAbra a aplicação MB WAY e confirme ${amount}.\n`,
          sms: `Confirme ${amount} na app MB WAY.`,
        }
      : {
          email: `\nWe sent an MB WAY request to your phone.\nOpen the MB WAY app and confirm ${amount}.\n`,
          sms: `Confirm ${amount} in the MB WAY app.`,
        };
  }

  return { email: "", sms: "" };
}

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/**
 * The confirmation of the contract on a durable medium (DL 24/2014, art. 6):
 * what was bought, the price, who sells, the terms accepted and how to
 * withdraw. It goes in both the "received" and the "paid" email, because a
 * card order skips the first one.
 */
function contractSummary(order: Order, lines: OrderLine[], lang: Lang): string {
  const money = (cents: number) => formatMoney(cents, lang);
  const items = lines.map((l) => `  ${l.quantity} × ${l.productName} ${l.volume} — ${money(l.unitPriceCents * l.quantity)}`).join("\n");
  const delivery = DELIVERY_METHOD[order.deliveryMethod][lang];
  const shipping = order.shippingCents === 0 ? (lang === "pt" ? "grátis" : "free") : money(order.shippingCents);
  const seller = `${BUSINESS.name} — ${BUSINESS.legalName}, NIF ${BUSINESS.nif.replace(/^PT/, "")}, ${businessAddressLine()}, ${BUSINESS.email}`;
  const terms = `${config.appUrl}/terms`;
  const withdraw = `${config.appUrl}/withdrawal?order=${encodeURIComponent(order.number)}`;
  const version = order.termsVersion ? ` (${lang === "pt" ? "versão" : "version"} ${order.termsVersion})` : "";

  if (lang === "en") {
    return (
      `\nOrder summary ${order.number}\n${items}\n  ${delivery}: ${shipping}\n  Total (VAT included): ${money(order.totalCents)}\n\n` +
      `Seller: ${seller}\nTerms and conditions${version}: ${terms}\n\n` +
      `Right of withdrawal: you can withdraw from this purchase, without giving a reason, within 14 days after you receive the products. ` +
      `Do it online at ${withdraw}, or send a clear statement by email to ${BUSINESS.email} or by letter to the address above. ` +
      `You pay the direct cost of returning the products. We refund within 14 days of your statement, by the original payment method.\n`
    );
  }
  return (
    `\nResumo da encomenda ${order.number}\n${items}\n  ${delivery}: ${shipping}\n  Total (IVA incluído): ${money(order.totalCents)}\n\n` +
    `Vendedor: ${seller}\nTermos e condições${version}: ${terms}\n\n` +
    `Livre resolução: pode desistir desta compra, sem indicar motivo, nos 14 dias seguintes à receção dos produtos. ` +
    `Faça-o online em ${withdraw}, ou envie uma declaração inequívoca por email para ${BUSINESS.email} ou por carta para a morada acima. ` +
    `Os custos diretos da devolução ficam a seu cargo. Reembolsamos até 14 dias após a declaração, pelo meio de pagamento original.\n`
  );
}

export function orderCreated({ order, payment, lines = [] }: { order: Order; payment?: Payment | null; lines?: OrderLine[] }): Message {
  const lang = order.locale;
  const steps = paymentInstructions(payment, lang);
  const link = orderUrl(order.id);
  const total = formatMoney(order.totalCents, lang);
  const pickup = order.deliveryMethod === "PICKUP";

  if (lang === "en") {
    return {
      subject: `Order ${order.number} received`,
      text:
        `Hello ${firstName(order.name, lang)},\n\nWe received your order ${order.number}, totalling ${total}.\n` +
        steps.email +
        `\n${pickup ? "We will let you know when it is ready to collect at the mill." : "We will send you the tracking code as soon as it ships."}\n\n` +
        `Follow it here: ${link}\n` +
        contractSummary(order, lines, lang) +
        `\nThank you,\n${SIGNATURE}`,
      sms: oneLine(`${SIGNATURE}: order ${order.number} received, ${total}. ${steps.sms} ${link}`),
    };
  }

  return {
    subject: `Encomenda ${order.number} registada`,
    text:
      `Olá ${firstName(order.name, lang)},\n\nRecebemos a sua encomenda ${order.number}, no total de ${total}.\n` +
      steps.email +
      `\n${pickup ? "Assim que estiver pronta, avisamos para levantar no lagar." : "Assim que seguir, enviamos o código de rastreio."}\n\n` +
      `Acompanhe aqui: ${link}\n` +
      contractSummary(order, lines, lang) +
      `\nObrigado,\n${SIGNATURE}`,
    sms: oneLine(`${SIGNATURE}: encomenda ${order.number} registada, ${total}. ${steps.sms} ${link}`),
  };
}

export function paymentConfirmed({ order, lines = [] }: { order: Order; lines?: OrderLine[] }): Message {
  const lang = order.locale;
  const link = orderUrl(order.id);
  const total = formatMoney(order.totalCents, lang);

  if (lang === "en") {
    return {
      subject: `Payment confirmed — order ${order.number}`,
      text:
        `Hello ${firstName(order.name, lang)},\n\nWe received your payment of ${total} for order ${order.number}. ` +
        `We are starting to prepare it.\n\nFollow it here: ${link}\n` +
        contractSummary(order, lines, lang) +
        `\nThank you,\n${SIGNATURE}`,
      sms: `${SIGNATURE}: payment of ${total} confirmed (order ${order.number}). ${link}`,
    };
  }

  return {
    subject: `Pagamento confirmado — encomenda ${order.number}`,
    text:
      `Olá ${firstName(order.name, lang)},\n\nRecebemos o pagamento de ${total} da encomenda ${order.number}. ` +
      `Vamos começar a prepará-la.\n\nAcompanhe aqui: ${link}\n` +
      contractSummary(order, lines, lang) +
      `\nObrigado,\n${SIGNATURE}`,
    sms: `${SIGNATURE}: pagamento de ${total} confirmado (encomenda ${order.number}). ${link}`,
  };
}

export function orderShipped({ order }: { order: Order }): Message {
  const lang = order.locale;
  const url = trackingUrl(order.carrier, order.trackingCode);
  const carrier = carrierLabel(order.carrier);
  const link = orderUrl(order.id);

  if (lang === "en") {
    const tracking = url ? `Track it at: ${url}\nTracking code: ${order.trackingCode}\n` : `Tracking code: ${order.trackingCode}\n`;
    return {
      subject: `Order ${order.number} is on its way`,
      text:
        `Hello ${firstName(order.name, lang)},\n\nOrder ${order.number} shipped today with ${carrier}.\n\n${tracking}` +
        `\nOrder details: ${link}\n\nThank you,\n${SIGNATURE}`,
      sms: `${SIGNATURE}: order ${order.number} shipped with ${carrier}. ${url ?? `Tracking ${order.trackingCode}`}`,
    };
  }

  const tracking = url ? `Siga a entrega em: ${url}\nCódigo de rastreio: ${order.trackingCode}\n` : `Código de rastreio: ${order.trackingCode}\n`;
  return {
    subject: `Encomenda ${order.number} a caminho`,
    text:
      `Olá ${firstName(order.name, lang)},\n\nA encomenda ${order.number} seguiu hoje por ${carrier}.\n\n${tracking}` +
      `\nDetalhes da encomenda: ${link}\n\nObrigado,\n${SIGNATURE}`,
    sms: `${SIGNATURE}: encomenda ${order.number} expedida por ${carrier}. ${url ?? `Rastreio ${order.trackingCode}`}`,
  };
}

export function readyForPickup({ order }: { order: Order }): Message {
  const lang = order.locale;
  const link = orderUrl(order.id);
  const hours = OPENING_HOURS.map((period) => hoursLine(period)[lang]).join("\n  ");

  if (lang === "en") {
    return {
      subject: `Order ${order.number} is ready to collect`,
      text:
        `Hello ${firstName(order.name, lang)},\n\nOrder ${order.number} is ready to collect at the mill.\n\n` +
        `  ${businessAddressLine()}\n\nOpening hours:\n  ${hours}\n\n` +
        `Please bring your order number. Details: ${link}\n\nThank you,\n${SIGNATURE}`,
      sms: `${SIGNATURE}: order ${order.number} is ready to collect in ${BUSINESS.address.place}. Bring your order number.`,
    };
  }

  return {
    subject: `Encomenda ${order.number} pronta para levantar`,
    text:
      `Olá ${firstName(order.name, lang)},\n\nA encomenda ${order.number} já está pronta para levantar no lagar.\n\n` +
      `  ${businessAddressLine()}\n\nHorário:\n  ${hours}\n\n` +
      `Traga consigo o número da encomenda. Detalhes: ${link}\n\nObrigado,\n${SIGNATURE}`,
    sms: `${SIGNATURE}: encomenda ${order.number} pronta para levantar em ${BUSINESS.address.place}. Traga o número da encomenda.`,
  };
}
