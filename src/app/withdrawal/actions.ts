"use server";

import type { Bilingual } from "@/lib/shop/labels";
import { rateLimit } from "@/lib/server/rate-limit";
import { submitWithdrawal } from "@/lib/server/withdrawal";

export type WithdrawalState = {
  errors?: Record<string, Bilingual>;
  values?: Record<string, string>;
  receivedAt?: string;
};

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

export async function withdrawalAction(_previous: WithdrawalState, form: FormData): Promise<WithdrawalState> {
  const values = { name: text(form, "name"), email: text(form, "email"), orderNumber: text(form, "orderNumber"), details: text(form, "details") };
  // Every statement sends an email to the address typed in: keep it from being used to spam others.
  if (!(await rateLimit("withdrawal", 10, 60 * 60 * 1000))) {
    return {
      values,
      errors: { general: { pt: "Demasiados pedidos. Tente mais tarde ou escreva-nos por email.", en: "Too many requests. Try again later or email us." } },
    };
  }

  const result = await submitWithdrawal({ ...values, locale: form.get("locale") === "en" ? "en" : "pt" });
  if (!result.ok) return { values, errors: result.errors };
  return { receivedAt: result.receivedAt.toISOString() };
}
