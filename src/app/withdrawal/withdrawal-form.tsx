"use client";

import { useActionState } from "react";
import { useLang } from "@/components/lang-provider";
import { Field } from "@/components/shop/field";
import { Msg } from "@/components/shop/money";
import { withdrawalAction, type WithdrawalState } from "./actions";

export function WithdrawalForm({ orderNumber }: { orderNumber: string }) {
  const { t, lang } = useLang();
  const [state, formAction, pending] = useActionState<WithdrawalState, FormData>(withdrawalAction, {});

  if (state.receivedAt) {
    const when = new Intl.DateTimeFormat(lang === "pt" ? "pt-PT" : "en-GB", {
      dateStyle: "long",
      timeStyle: "medium",
      timeZone: "Europe/Lisbon",
    }).format(new Date(state.receivedAt));
    return (
      <p className="shop-alert is-success" role="status">
        {t(
          `Recebemos a sua declaração de livre resolução em ${when}. Enviámos a confirmação para o seu email.`,
          `We received your withdrawal statement on ${when}. We have sent the confirmation to your email.`,
        )}
      </p>
    );
  }

  return (
    <form action={formAction} className="shop-form" noValidate>
      <input type="hidden" name="locale" value={lang} />
      {state.errors?.general && (
        <p className="shop-alert is-error" role="alert">
          <Msg text={state.errors.general} />
        </p>
      )}
      <Field name="name" label={t("Nome", "Name")} autoComplete="name" required maxLength={120} defaultValue={state.values?.name} error={state.errors?.name} />
      <Field
        name="email"
        type="email"
        label={t("Email para a confirmação", "Email for the confirmation")}
        autoComplete="email"
        required
        defaultValue={state.values?.email}
        error={state.errors?.email}
      />
      <Field
        name="orderNumber"
        label={t("Número da encomenda", "Order number")}
        hint={t("Está no email da encomenda, por exemplo 2026-0007.", "It is in the order email, for example 2026-0007.")}
        required
        maxLength={40}
        defaultValue={state.values?.orderNumber ?? orderNumber}
        error={state.errors?.orderNumber}
      />
      <Field
        name="details"
        multiline
        maxLength={1000}
        label={t("Produtos (opcional)", "Products (optional)")}
        hint={t("Deixe em branco para resolver toda a encomenda.", "Leave blank to withdraw from the whole order.")}
        defaultValue={state.values?.details}
      />
      <div>
        <button type="submit" className="shop-button" disabled={pending}>
          {pending ? "…" : t("Confirmar a livre resolução", "Confirm withdrawal")}
        </button>
      </div>
    </form>
  );
}
