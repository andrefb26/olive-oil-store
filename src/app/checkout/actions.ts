"use server";

import { redirect } from "next/navigation";
import type { Locale } from "@prisma/client";
import { clearCart, readCart, resolveCart } from "@/lib/server/cart";
import {
  placeOrder,
  readCheckoutForm,
  validateCheckout,
  type CheckoutFields,
  type FieldErrors,
} from "@/lib/server/checkout";
import { rateLimit } from "@/lib/server/rate-limit";
import { getCurrentUser } from "@/lib/server/session";
import { estimateCarrierCost } from "@/lib/server/shipping";

export type CheckoutState = { errors: FieldErrors; values?: Partial<CheckoutFields> };

export async function placeOrderAction(_previous: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const fields = readCheckoutForm(formData);

  if (!(await rateLimit("checkout", 30, 15 * 60 * 1000))) {
    return {
      values: fields,
      errors: { general: { pt: "Demasiadas tentativas. Aguarde alguns minutos.", en: "Too many attempts. Please wait a few minutes." } },
    };
  }

  const validated = validateCheckout(fields);
  if ("errors" in validated) return { errors: validated.errors, values: fields };

  const cart = await resolveCart(await readCart());
  if (cart.lines.length === 0) redirect("/cart");

  const locale: Locale = formData.get("locale") === "en" ? "en" : "pt";

  let destination: string;
  try {
    const result = await placeOrder({ data: validated.data, cart, user: await getCurrentUser(), locale });
    if (!result.ok) return { errors: result.errors, values: fields };
    if (result.clearCart) await clearCart();
    destination = result.redirectUrl;
  } catch (error) {
    console.error("[checkout] unexpected:", (error as Error).message);
    return {
      values: fields,
      errors: {
        general: {
          pt: "Algo correu mal do nosso lado. A sua encomenda não foi registada; tente novamente dentro de momentos.",
          en: "Something went wrong on our side. Your order was not placed; please try again in a moment.",
        },
      },
    };
  }

  // Outside the try: redirect() works by throwing.
  redirect(destination);
}

/** Shipping estimate while the form is filled in. The order recomputes it. */
export async function estimateShippingAction(postalCode: string) {
  const cart = await resolveCart(await readCart());
  return estimateCarrierCost(cart.lines, typeof postalCode === "string" ? postalCode.slice(0, 20) : null);
}
