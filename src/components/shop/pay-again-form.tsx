"use client";

import { useActionState } from "react";
import { T, useLang } from "@/components/lang-provider";
import { PaymentLogos } from "@/components/shop/payment-logos";
import { PAYMENT_METHOD } from "@/lib/shop/labels";
import { payOrderAction, type PayState } from "@/app/order/actions";
import { Msg } from "./money";

export function PayAgainForm({ orderId, token, methods }: { orderId: string; token: string | null; methods: string[] }) {
  const { t } = useLang();
  const [state, action, pending] = useActionState<PayState, FormData>(payOrderAction, {});

  return (
    <form action={action} className="shop-form">
      <input type="hidden" name="orderId" value={orderId} />
      {token && <input type="hidden" name="t" value={token} />}
      <fieldset className="shop-fieldset">
        <legend className="shop-legend">
          <T pt="Pagar agora" en="Pay now" />
        </legend>
        {methods.map((method, index) => (
          <label className="shop-choice" key={method}>
            <input type="radio" name="paymentMethod" value={method} defaultChecked={index === 0} />
            <span className="shop-choice-title">
              <T pt={PAYMENT_METHOD[method].pt} en={PAYMENT_METHOD[method].en} />
            </span>
            <PaymentLogos method={method} />
            <span className="shop-choice-text">
              <T pt={PAYMENT_METHOD[method].description.pt} en={PAYMENT_METHOD[method].description.en} />
            </span>
          </label>
        ))}
      </fieldset>
      {state.error && (
        <p className="shop-error" role="alert">
          <Msg text={state.error} />
        </p>
      )}
      <div>
        <button type="submit" className="shop-button" disabled={pending}>
          {pending ? t("A iniciar…", "Starting…") : t("Pagar", "Pay")}
        </button>
      </div>
    </form>
  );
}
