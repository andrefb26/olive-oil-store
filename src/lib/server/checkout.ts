import "server-only";
import type { DeliveryMethod, Locale, Order, OrderLine, User } from "@prisma/client";
import type { Bilingual } from "@/lib/shop/labels";
import {
  isPortugueseMobile,
  isValidEmail,
  isValidNif,
  normalizeEmail,
  normalizeNif,
  normalizePhone,
  normalizePostalCode,
  suggestEmailDomain,
} from "@/lib/shop/validation";
import { config } from "./config";
import { prisma } from "./prisma";
import type { ResolvedCart } from "./cart";
import { shippingCost, zoneFor } from "./shipping";
import { countryByCode, normalizeForeignPostalCode } from "@/lib/shop/countries";
import { OutOfStockError, releaseStock, reserveStock } from "./stock";
import { createWithOrderNumber } from "./order-number";
import { availableMethods, configuredMethods, startPayment } from "./payments";
import { notify } from "./notifications";
import { orderAccessToken } from "./access";
import { sendAccountLink } from "./account-links";

// The rules that govern checkout:
//  1. MONEY. Subtotal, shipping and total are ALWAYS computed here from the
//     database. No amount ever comes from the form, the cart or the provider.
//  2. OPTIONAL ACCOUNT. Guests buy too; their order page is reached by link.
//  3. ONE TRANSACTION. Stock reservation, order number and the order itself
//     live or die together.
//  4. ERRORS ARE MESSAGES. Out of stock, MB WAY refused or a gateway down
//     come back as an explanation next to a still-filled form.

export type CheckoutFields = {
  email: string;
  emailConfirm: string;
  name: string;
  phone: string;
  deliveryMethod: string;
  recipientName: string;
  address: string;
  country: string;
  postalCode: string;
  city: string;
  notes: string;
  nif: string;
  billingDifferent: boolean;
  billingName: string;
  billingAddress: string;
  billingPostalCode: string;
  billingCity: string;
  billingCountry: string;
  paymentMethod: string;
  acceptTerms: boolean;
  newsletter: boolean;
};

export type FieldErrors = Partial<Record<keyof CheckoutFields | "general", Bilingual>>;

export type ValidCheckout = Omit<CheckoutFields, "deliveryMethod" | "phone" | "nif" | "postalCode" | "billingPostalCode"> & {
  deliveryMethod: DeliveryMethod;
  phone: string;
  nif: string | null;
  postalCode: string | null;
  billingPostalCode: string | null;
};

const text = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").trim().slice(0, max);
const checked = (form: FormData, key: string) => ["on", "true", "1"].includes(String(form.get(key) ?? ""));

export function readCheckoutForm(form: FormData): CheckoutFields {
  return {
    email: text(form, "email", 200),
    emailConfirm: text(form, "emailConfirm", 200),
    name: text(form, "name", 120),
    phone: text(form, "phone", 40),
    deliveryMethod: text(form, "deliveryMethod", 20),
    recipientName: text(form, "recipientName", 120),
    address: text(form, "address", 200),
    country: text(form, "country", 2).toUpperCase(),
    postalCode: text(form, "postalCode", 20),
    city: text(form, "city", 120),
    notes: text(form, "notes", 500),
    nif: text(form, "nif", 20),
    billingDifferent: checked(form, "billingDifferent"),
    billingName: text(form, "billingName", 120),
    billingAddress: text(form, "billingAddress", 200),
    billingPostalCode: text(form, "billingPostalCode", 20),
    billingCity: text(form, "billingCity", 120),
    billingCountry: text(form, "billingCountry", 2).toUpperCase(),
    paymentMethod: text(form, "paymentMethod", 30),
    acceptTerms: checked(form, "acceptTerms"),
    newsletter: checked(form, "newsletter"),
  };
}

const POSTAL_CODE_ERROR: Bilingual = {
  pt: "Código postal inválido. Use o formato 1234-567.",
  en: "Invalid postal code. Use the format 1234-567.",
};
const NOT_SHIPPED: Bilingual = {
  pt: "Só entregamos em Portugal continental. Para a Madeira, os Açores ou outros países, contacte o lagar.",
  en: "We only deliver in mainland Portugal. For Madeira, the Azores or other countries, please contact the mill.",
};
const FOREIGN_POSTAL_CODE_ERROR: Bilingual = { pt: "Código postal inválido.", en: "Invalid postal code." };
const COUNTRY_ERROR: Bilingual = { pt: "Não entregamos nesse país.", en: "We do not deliver to that country." };

/** Portugal's 1234-567, a plain code elsewhere; the error explains which. */
function postalCodeFor(country: string, value: string): { code: string | null; error: Bilingual } {
  return country === "PT"
    ? { code: normalizePostalCode(value), error: POSTAL_CODE_ERROR }
    : { code: normalizeForeignPostalCode(value), error: FOREIGN_POSTAL_CODE_ERROR };
}

export function validateCheckout(fields: CheckoutFields): { data: ValidCheckout } | { errors: FieldErrors } {
  const errors: FieldErrors = {};

  const email = normalizeEmail(fields.email);
  if (!email) errors.email = { pt: "Indique o seu email.", en: "Enter your email." };
  else if (!isValidEmail(email)) errors.email = { pt: "Email inválido.", en: "Invalid email." };

  // Typed twice: a confirmation sent to a mistyped address leaves the
  // customer not knowing what they bought.
  if (email && normalizeEmail(fields.emailConfirm) !== email) {
    const suggestion = suggestEmailDomain(email);
    errors.emailConfirm = suggestion
      ? { pt: `Os emails não coincidem. Queria escrever ${suggestion}?`, en: `The emails do not match. Did you mean ${suggestion}?` }
      : {
          pt: "Os emails não coincidem. Verifique se escreveu o mesmo nos dois campos.",
          en: "The emails do not match. Check that both fields are the same.",
        };
  }

  if (fields.name.length < 2) errors.name = { pt: "Indique o seu nome.", en: "Enter your name." };

  const phone = normalizePhone(fields.phone);
  if (!fields.phone) errors.phone = { pt: "Indique um número de telemóvel.", en: "Enter a mobile number." };
  else if (!phone) {
    errors.phone = {
      pt: "Número de telefone inválido. Use 9 dígitos ou +351…",
      en: "Invalid phone number. Use 9 digits, or include the country code (+44…).",
    };
  }

  const deliveryMethod = fields.deliveryMethod === "CARRIER" ? "CARRIER" : fields.deliveryMethod === "PICKUP" ? "PICKUP" : null;
  if (!deliveryMethod) errors.deliveryMethod = { pt: "Escolha um método de entrega.", en: "Choose a delivery method." };

  let postalCode: string | null = null;
  if (deliveryMethod === "CARRIER") {
    if (!fields.recipientName) errors.recipientName = { pt: "Indique o nome de quem recebe.", en: "Enter the recipient's name." };
    if (!fields.address) errors.address = { pt: "Indique a morada de entrega.", en: "Enter the delivery address." };
    if (!fields.city) errors.city = { pt: "Indique a localidade.", en: "Enter the town or city." };
    // Orders to the islands or abroad are arranged by contacting the mill.
    if (fields.country !== "PT") errors.country = NOT_SHIPPED;
    const postal = postalCodeFor(fields.country, fields.postalCode);
    postalCode = postal.code;
    if (!fields.postalCode) errors.postalCode = { pt: "Indique o código postal.", en: "Enter the postal code." };
    else if (!postalCode) errors.postalCode = postal.error;
    else if (fields.country === "PT" && !zoneFor("PT", postalCode)) errors.postalCode = NOT_SHIPPED;
  }

  const nif = normalizeNif(fields.nif);
  if (nif && !isValidNif(nif)) errors.nif = { pt: "NIF inválido.", en: "Invalid NIF (Portuguese tax number)." };

  // Either a complete billing address or none: invoicing rejects half of one.
  let billingPostalCode: string | null = null;
  if (fields.billingDifferent) {
    if (!fields.billingName) errors.billingName = { pt: "Indique o nome para a fatura.", en: "Enter the name for the invoice." };
    if (!fields.billingAddress) errors.billingAddress = { pt: "Indique a morada de faturação.", en: "Enter the billing address." };
    if (!fields.billingCity) errors.billingCity = { pt: "Indique a localidade de faturação.", en: "Enter the billing town or city." };
    if (!countryByCode(fields.billingCountry)) errors.billingCountry = COUNTRY_ERROR;
    const postal = postalCodeFor(fields.billingCountry, fields.billingPostalCode);
    billingPostalCode = postal.code;
    if (!fields.billingPostalCode) errors.billingPostalCode = { pt: "Indique o código postal de faturação.", en: "Enter the billing postal code." };
    else if (!billingPostalCode) errors.billingPostalCode = postal.error;
  }

  // Acceptance is the legal basis of the sale; its date is stored as proof.
  if (!fields.acceptTerms) {
    errors.acceptTerms = {
      pt: "É preciso aceitar os Termos e Condições para finalizar a compra.",
      en: "You need to accept the Terms and Conditions to place the order.",
    };
  }

  if (Object.keys(errors).length > 0) return { errors };

  return {
    data: {
      ...fields,
      email,
      emailConfirm: email,
      phone: phone!,
      deliveryMethod: deliveryMethod!,
      postalCode,
      nif,
      billingPostalCode,
    },
  };
}

/** Payment-method check: "the shop does not take that" vs "that does not suit you". */
export function checkPaymentMethod(method: string, phone: string): { method: string | null } | { error: Bilingual } {
  const configured = configuredMethods();
  // Nothing configured: orders are recorded and payment arranged by hand.
  if (configured.length === 0) return { method: null };
  if (!method) return { error: { pt: "Escolha como quer pagar.", en: "Choose how you want to pay." } };

  if (!availableMethods({ phone }).some((m) => m === method)) {
    if (method === "MBWAY" && configured.includes("MBWAY") && !isPortugueseMobile(phone)) {
      return {
        error: {
          pt: "O MB WAY exige um número de telemóvel português. Corrija o número ou escolha outro meio de pagamento.",
          en: "MB WAY requires a Portuguese mobile number. Correct the number or choose another payment method.",
        },
      };
    }
    return {
      error: { pt: "Esse meio de pagamento não está disponível para esta encomenda.", en: "That payment method is not available for this order." },
    };
  }
  return { method };
}

export type PlaceOrderResult =
  | { ok: true; order: Order; redirectUrl: string; clearCart: boolean }
  | { ok: false; errors: FieldErrors };

/**
 * Where to send the customer once the order exists: their account if they are
 * signed in as its owner, else the order's link. Guest orders also belong to
 * an account now, but one the buyer may not have opened yet.
 */
export function confirmationPath(order: Pick<Order, "id" | "userId">, viewer: Pick<User, "id"> | null): string {
  return viewer && order.userId === viewer.id
    ? `/account/orders/${order.id}?new=1`
    : `/order/${order.id}?t=${orderAccessToken(order.id)}&new=1`;
}

/**
 * Every order belongs to an account: a guest order goes to the account with
 * its email, made now if there is none. A new or unconfirmed account gets the
 * "Ative a sua conta" email; it cannot be signed into before the owner opens
 * it, so typing someone else's email shows them nothing. Never fails the order.
 */
async function attachToAccount(order: Order, data: ValidCheckout, locale: Locale) {
  const carrier = data.deliveryMethod === "CARRIER";
  try {
    const account = await prisma.user.upsert({
      where: { email: data.email },
      update: {},
      create: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        nif: data.nif,
        address: carrier ? data.address : null,
        postalCode: carrier ? data.postalCode : null,
        city: carrier ? data.city : null,
        newsletter: data.newsletter,
        newsletterSince: data.newsletter ? new Date() : null,
        role: "CUSTOMER",
      },
    });
    await prisma.order.update({ where: { id: order.id }, data: { userId: account.id } });
    if (!account.emailVerifiedAt) await sendAccountLink(account, "activate", locale);
  } catch (error) {
    console.error("[checkout] could not attach the order to an account:", (error as Error).message);
  }
}

export async function placeOrder({
  data,
  cart,
  user,
  locale,
}: {
  data: ValidCheckout;
  cart: ResolvedCart;
  user: User | null;
  locale: Locale;
}): Promise<PlaceOrderResult> {
  if (cart.lines.length === 0) {
    return { ok: false, errors: { general: { pt: "O carrinho está vazio.", en: "Your cart is empty." } } };
  }

  const payment = checkPaymentMethod(data.paymentMethod, data.phone);
  if ("error" in payment) return { ok: false, errors: { paymentMethod: payment.error } };

  const carrier = data.deliveryMethod === "CARRIER";
  const shippingCents = await shippingCost({ method: data.deliveryMethod, lines: cart.lines, country: data.country, postalCode: data.postalCode });
  const totalCents = cart.subtotalCents + shippingCents;

  let order: Order & { lines: OrderLine[] };
  try {
    order = await createWithOrderNumber(async (tx, number) => {
      await reserveStock(tx, cart.lines);
      return tx.order.create({
        data: {
          number,
          userId: user?.id ?? null,
          status: "PENDING",
          locale,
          email: data.email,
          name: data.name,
          phone: data.phone,
          deliveryMethod: data.deliveryMethod,
          shippingCents,
          subtotalCents: cart.subtotalCents,
          totalCents,
          recipientName: carrier ? data.recipientName : null,
          address: carrier ? data.address : null,
          postalCode: carrier ? data.postalCode : null,
          city: carrier ? data.city : null,
          country: carrier ? data.country : null,
          notes: data.notes || null,
          nif: data.nif,
          billingName: data.billingDifferent ? data.billingName : null,
          billingAddress: data.billingDifferent ? data.billingAddress : null,
          billingPostalCode: data.billingDifferent ? data.billingPostalCode : null,
          billingCity: data.billingDifferent ? data.billingCity : null,
          billingCountry: data.billingDifferent ? data.billingCountry : null,
          termsAcceptedAt: new Date(),
          termsVersion: config.termsVersion,
          newsletter: data.newsletter,
          lines: {
            create: cart.lines.map((line) => ({
              productId: line.product.id,
              productName: line.product.name,
              volume: line.product.volume,
              unitPriceCents: line.product.priceCents,
              quantity: line.quantity,
            })),
          },
        },
        include: { lines: true },
      });
    });
  } catch (error) {
    if (error instanceof OutOfStockError) {
      const p = error.product;
      return {
        ok: false,
        errors: {
          general: {
            pt: `Já não temos stock suficiente de ${p.name} ${p.volume}. Ajuste a quantidade no carrinho e tente de novo.`,
            en: `We no longer have enough stock of ${p.nameEn} ${p.volume}. Adjust the quantity in your cart and try again.`,
          },
        },
      };
    }
    throw error;
  }

  if (!user) await attachToAccount(order, data, locale);

  // Keep the newsletter choice on the profile too, so it is not stuck on one order.
  if (user && user.newsletter !== data.newsletter) {
    await prisma.user.update({ where: { id: user.id }, data: { newsletter: data.newsletter, newsletterSince: data.newsletter ? new Date() : null } });
  }

  if (!payment.method) {
    await notify("ORDER_CREATED", { order, payment: null });
    return { ok: true, order, redirectUrl: confirmationPath(order, user), clearCart: true };
  }

  let started;
  try {
    started = await startPayment({ order, method: payment.method });
  } catch (error) {
    // The gateway refused or is down. The order exists with stock reserved:
    // mark it failed, return the stock, and explain.
    const reason = (error as Error).message;
    console.error("[checkout] payment start failed:", reason);
    await abandonOrder(order, reason);
    return {
      ok: false,
      errors: {
        paymentMethod: {
          pt: "Não foi possível iniciar o pagamento. Tente outro meio de pagamento ou tente de novo dentro de momentos.",
          en: "We could not start the payment. Try another payment method, or try again in a moment.",
        },
      },
    };
  }

  // Redirect (card): keep the cart, so someone who gives up on the card
  // page comes back to it as they left it.
  if (started.redirectUrl) return { ok: true, order, redirectUrl: started.redirectUrl, clearCart: false };

  // MB WAY and Multibanco stay here: the instructions are the order page.
  await notify("ORDER_CREATED", { order, payment: started.payment });
  return { ok: true, order, redirectUrl: confirmationPath(order, user), clearCart: true };
}

async function abandonOrder(order: Order & { lines: OrderLine[] }, reason: string) {
  try {
    await prisma.$transaction(async (tx) => {
      await releaseStock(tx, order.lines);
      await tx.order.update({
        where: { id: order.id },
        data: { status: "FAILED", notes: [order.notes, `Falha ao iniciar pagamento: ${reason}`].filter(Boolean).join("\n") },
      });
    });
  } catch (error) {
    // At worst a PENDING order is left over, visible and fixable in the admin.
    console.error("[checkout] could not abandon order:", (error as Error).message);
  }
}

