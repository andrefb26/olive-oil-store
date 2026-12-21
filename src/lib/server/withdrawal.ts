import "server-only";
import type { Bilingual } from "@/lib/shop/labels";
import { BUSINESS } from "@/lib/shop/business";
import { isValidEmail, normalizeEmail } from "@/lib/shop/validation";
import { audit } from "./audit";
import { sendEmail } from "./email";
import { prisma } from "./prisma";

// The online withdrawal function (Directive 2023/2673, art. 11-A of the
// Consumer Rights Directive, in force since 19 June 2026). The customer gives
// their name, identifies the order and gives an email for the receipt; we
// answer at once, on a durable medium (email), with what they sent and the
// date and time we received it.
//
// A statement is accepted even when the order number matches nothing: a typo
// must not cost the customer their right. The shop sees whether it matched.

export const WITHDRAWAL_ACTION = "WITHDRAWAL_REQUESTED";
// Audit actions shown on the admin order page (kept together with the one above).
export const INVOICE_SENT_ACTION = "INVOICE_SENT";

export type WithdrawalInput = {
  name: string;
  email: string;
  orderNumber: string;
  details: string;
  locale: "pt" | "en";
};

export type WithdrawalResult =
  | { ok: true; receivedAt: Date; matched: boolean }
  | { ok: false; errors: Record<string, Bilingual> };

const REQUIRED: Bilingual = { pt: "Campo obrigatório.", en: "Required." };

function receivedAtText(date: Date, lang: "pt" | "en") {
  return new Intl.DateTimeFormat(lang === "pt" ? "pt-PT" : "en-GB", {
    dateStyle: "long",
    timeStyle: "medium",
    timeZone: "Europe/Lisbon",
  }).format(date);
}

export async function submitWithdrawal(input: WithdrawalInput): Promise<WithdrawalResult> {
  const name = input.name.trim().slice(0, 120);
  const email = normalizeEmail(input.email);
  const orderNumber = input.orderNumber.trim().slice(0, 40);
  const details = input.details.trim().slice(0, 1000);

  const errors: Record<string, Bilingual> = {};
  if (!name) errors.name = REQUIRED;
  if (!email) errors.email = REQUIRED;
  else if (!isValidEmail(email)) errors.email = { pt: "Email inválido.", en: "Invalid email." };
  if (!orderNumber) errors.orderNumber = REQUIRED;
  if (Object.keys(errors).length) return { ok: false, errors };

  const order = await prisma.order.findUnique({ where: { number: orderNumber } });
  const matched = Boolean(order);
  const receivedAt = new Date();

  await audit(null, WITHDRAWAL_ACTION, order?.id ?? null, {
    name,
    email,
    orderNumber,
    details: details || null,
    matched,
    emailMatchesOrder: order ? order.email === email : null,
    receivedAt: receivedAt.toISOString(),
  });

  const lang = input.locale;
  const when = receivedAtText(receivedAt, lang);
  const scope = details || (lang === "pt" ? "Toda a encomenda" : "The whole order");

  const receipt =
    lang === "pt"
      ? {
          subject: `Recebemos a sua declaração de livre resolução — encomenda ${orderNumber}`,
          text:
            `Olá ${name},\n\nRecebemos a sua declaração de livre resolução em ${when} (hora de Portugal continental).\n\n` +
            `Declaração recebida:\n  Nome: ${name}\n  Email: ${email}\n  Encomenda: ${orderNumber}\n  Produtos: ${scope}\n\n` +
            `Devolva os produtos para ${BUSINESS.address.street}, ${BUSINESS.address.postalCode} ${BUSINESS.address.place} ` +
            `até 14 dias depois desta declaração, bem embalados para evitar quebras ou fugas. ` +
            `Reembolsamos até 14 dias após a declaração, pelo meio de pagamento original; podemos aguardar pela receção ` +
            `dos produtos ou pela prova do seu envio. As condições completas estão na secção 6 dos Termos e condições.\n\n` +
            `Se tiver alguma dúvida, responda a este email ou escreva para ${BUSINESS.email}.\n\n${BUSINESS.name}`,
        }
      : {
          subject: `We received your withdrawal statement — order ${orderNumber}`,
          text:
            `Hello ${name},\n\nWe received your withdrawal statement on ${when} (mainland Portugal time).\n\n` +
            `Statement received:\n  Name: ${name}\n  Email: ${email}\n  Order: ${orderNumber}\n  Products: ${scope}\n\n` +
            `Send the products back to ${BUSINESS.address.street}, ${BUSINESS.address.postalCode} ${BUSINESS.address.place} ` +
            `within 14 days of this statement, packed so they do not break or leak. ` +
            `We refund within 14 days of the statement, by the original payment method; we can wait until we receive ` +
            `the products or proof that you sent them. The full conditions are in section 6 of the Terms and conditions.\n\n` +
            `If you have any questions, reply to this email or write to ${BUSINESS.email}.\n\n${BUSINESS.name}`,
        };

  const alert = {
    subject: `Livre resolução pedida — encomenda ${orderNumber}${matched ? "" : " (NÃO ENCONTRADA)"}`,
    text:
      `Declaração de livre resolução recebida em ${receivedAtText(receivedAt, "pt")}.\n\n` +
      `Nome: ${name}\nEmail: ${email}\nEncomenda: ${orderNumber}${matched ? "" : " — nenhuma encomenda com este número"}\n` +
      (order && order.email !== email ? `Atenção: o email não é o da encomenda (${order.email}).\n` : "") +
      `Produtos: ${details || "toda a encomenda"}\n\nO reembolso tem de ser feito até 14 dias após esta data.`,
  };

  // The statement is valid once received; a failed email must not undo it.
  for (const message of [{ to: email, ...receipt }, { to: BUSINESS.email, ...alert }]) {
    try {
      await sendEmail(message);
    } catch (error) {
      console.error("[withdrawal] email failed:", (error as Error).message);
    }
  }

  return { ok: true, receivedAt, matched };
}
