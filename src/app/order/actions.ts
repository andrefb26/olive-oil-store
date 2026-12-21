"use server";

import { redirect } from "next/navigation";
import type { Bilingual } from "@/lib/shop/labels";
import { retryPayment } from "@/lib/server/orders";
import { rateLimit } from "@/lib/server/rate-limit";
import { getCurrentUser } from "@/lib/server/session";

export type PayState = { error?: Bilingual };

export async function payOrderAction(_previous: PayState, formData: FormData): Promise<PayState> {
  if (!(await rateLimit("checkout", 30, 15 * 60 * 1000))) {
    return { error: { pt: "Demasiadas tentativas. Aguarde alguns minutos.", en: "Too many attempts. Please wait a few minutes." } };
  }

  const result = await retryPayment({
    orderId: String(formData.get("orderId") ?? ""),
    token: String(formData.get("t") ?? "") || null,
    user: await getCurrentUser(),
    method: String(formData.get("paymentMethod") ?? ""),
  });
  if ("error" in result) return { error: result.error };
  redirect(result.redirectUrl);
}
