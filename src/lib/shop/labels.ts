// User-facing names for database values, in both site languages.

export type Bilingual = { pt: string; en: string };

export const MAX_QUANTITY = 99;

// Readable by client JS so the nav badge can show the count without making
// every page dynamic. Holds only a number; the cart itself is httpOnly.
export const CART_COUNT_COOKIE = "cart_count";

export const ORDER_STATUS: Record<string, Bilingual> = {
  PENDING: { pt: "Por pagar", en: "Awaiting payment" },
  PAID: { pt: "Paga", en: "Paid" },
  PREPARING: { pt: "Em preparação", en: "Being prepared" },
  READY_FOR_PICKUP: { pt: "Pronta para levantar", en: "Ready for pickup" },
  SHIPPED: { pt: "Enviada", en: "Shipped" },
  DELIVERED: { pt: "Entregue", en: "Delivered" },
  CANCELLED: { pt: "Cancelada", en: "Cancelled" },
  FAILED: { pt: "Falhada", en: "Failed" },
  REFUNDED: { pt: "Reembolsada", en: "Refunded" },
};

export const PAYMENT_STATUS: Record<string, Bilingual> = {
  PENDING: { pt: "Pendente", en: "Pending" },
  PAID: { pt: "Pago", en: "Paid" },
  FAILED: { pt: "Falhado", en: "Failed" },
  REFUNDED: { pt: "Reembolsado", en: "Refunded" },
  PARTIALLY_REFUNDED: { pt: "Parcialmente reembolsado", en: "Partially refunded" },
  CANCELLED: { pt: "Cancelado", en: "Cancelled" },
  EXPIRED: { pt: "Expirado", en: "Expired" },
};

export const DELIVERY_METHOD: Record<string, Bilingual & { description: Bilingual }> = {
  PICKUP: {
    pt: "Levantamento no lagar",
    en: "Pick up at the mill",
    description: {
      pt: "Levanta a encomenda no lagar, em Cossourado. Sem custos.",
      en: "Collect your order at the mill in Cossourado. Free of charge.",
    },
  },
  CARRIER: {
    pt: "Entrega por transportadora",
    en: "Home delivery",
    description: {
      pt: "Entrega na morada à sua escolha. O custo depende do peso e do destino.",
      en: "Delivered to the address you choose. The cost depends on weight and destination.",
    },
  },
};

export const PAYMENT_METHOD: Record<string, Bilingual & { description: Bilingual }> = {
  MBWAY: {
    pt: "MB WAY",
    en: "MB WAY",
    description: {
      pt: "Recebe um pedido no telemóvel e confirma na aplicação MB WAY.",
      en: "You get a request on your phone and confirm it in the MB WAY app.",
    },
  },
  MULTIBANCO: {
    pt: "Referência Multibanco",
    en: "Multibanco reference",
    description: {
      pt: "Pague no homebanking ou numa caixa automática. A encomenda é preparada assim que o pagamento entrar.",
      en: "Pay through home banking or at an ATM. We prepare the order as soon as the payment arrives.",
    },
  },
  CARD: {
    pt: "Cartão de crédito ou débito",
    en: "Credit or debit card",
    description: {
      pt: "Visa e Mastercard, numa página de pagamento segura da ifthenpay.",
      en: "Visa and Mastercard, on a secure ifthenpay payment page.",
    },
  },
};

export const SHIPPING_ZONE: Record<string, Bilingual> = {
  MAINLAND: { pt: "Portugal Continental", en: "Mainland Portugal" },
};

// Shown before purchase, as the terms (section 5) promise. Counted from payment.
// Mainland: the terms.
export const DELIVERY_TIME: Record<string, Bilingual> = {
  MAINLAND: { pt: "2 a 3 dias úteis", en: "2 to 3 business days" },
};

export const ROLE: Record<string, Bilingual> = {
  ADMIN: { pt: "Administrador", en: "Administrator" },
  STAFF: { pt: "Trabalhador", en: "Staff" },
  CUSTOMER: { pt: "Cliente", en: "Customer" },
};
