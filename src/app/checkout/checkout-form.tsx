"use client";

import Link from "next/link";
import { startTransition, useActionState, useRef, useState } from "react";
import { Lock } from "lucide-react";
import { T, useLang } from "@/components/lang-provider";
import { Field } from "@/components/shop/field";
import { Money, Msg } from "@/components/shop/money";
import { PaymentLogos } from "@/components/shop/payment-logos";
import { DELIVERY_METHOD, DELIVERY_TIME, PAYMENT_METHOD, SHIPPING_ZONE } from "@/lib/shop/labels";
import { splitVat } from "@/lib/shop/money";
import { COUNTRIES } from "@/lib/shop/countries";
import { estimateShippingAction, placeOrderAction, type CheckoutState } from "./actions";

type Line = { id: string; name: string; nameEn: string; volume: string; quantity: number; totalCents: number };

/** Country picker styled like the other fields; Portugal first, then alphabetical in the page language. */
function CountrySelect({ name, value, onChange, error }: { name: string; value: string; onChange: (code: string) => void; error?: { pt: string; en: string } }) {
  const { t, lang } = useLang();
  const id = `field-${name}`;
  const sorted = [...COUNTRIES].sort((a, b) => (a.code === "PT" ? -1 : b.code === "PT" ? 1 : a[lang].localeCompare(b[lang], lang)));
  return (
    <div className="shop-field">
      <label htmlFor={id}>{t("País", "Country")}</label>
      <select id={id} name={name} value={value} onChange={(e) => onChange(e.target.value)} autoComplete="country" aria-invalid={error ? true : undefined}>
        <option value="" disabled>
          {t("Escolha o país", "Choose a country")}
        </option>
        {sorted.map((c) => (
          <option key={c.code} value={c.code}>
            {c[lang]}
          </option>
        ))}
      </select>
      {error && <p className="shop-error">{t(error.pt, error.en)}</p>}
    </div>
  );
}

type Estimate = { zone: string; service: string; costCents: number };

type Props = {
  signedIn: boolean;
  lines: Line[];
  subtotalCents: number;
  /** From a signed-in customer's saved postal code; null otherwise. */
  initialShipping: Estimate | null;
  paymentMethods: string[];
  onlinePayments: boolean;
  vatPercent: number;
  prefill: Record<string, string | boolean>;
};

export function CheckoutForm(props: Props) {
  const { t, lang } = useLang();
  const [state, action, pending] = useActionState<CheckoutState, FormData>(placeOrderAction, { errors: {} });
  const values = { ...props.prefill, ...state.values } as Record<string, string | boolean | undefined>;
  const errors = state.errors;

  const [delivery, setDelivery] = useState(String(values.deliveryMethod || "PICKUP"));
  const [billingDifferent, setBillingDifferent] = useState(Boolean(values.billingDifferent));
  // No price until the postal code is known: a guess would show the wrong cost.
  const [shipping, setShipping] = useState<Estimate | null>(props.initialShipping);
  // A complete postal code we do not ship to (Madeira, Azores).
  const [unserved, setUnserved] = useState(false);
  const [billingCountry, setBillingCountry] = useState(String(values.billingCountry || "PT"));

  const shippingCents = delivery === "CARRIER" ? (shipping?.costCents ?? 0) : 0;
  const shippingPending = delivery === "CARRIER" && !shipping;
  const total = props.subtotalCents + shippingCents;
  const vat = splitVat(total, props.vatPercent).vat;
  const str = (key: string) => (typeof values[key] === "string" ? (values[key] as string) : "");

  // Only the latest request may set the price: answers can arrive out of order.
  const request = useRef(0);
  const updateShipping = async (postalCode: string) => {
    const id = ++request.current;
    // Mainland or islands is told by the first 4 digits of the postal code.
    if (postalCode.replace(/\D/g, "").length < 4) {
      setShipping(null);
      setUnserved(false);
      return;
    }
    let estimate: Estimate | null = null;
    let answered = false;
    try {
      estimate = await estimateShippingAction(postalCode);
      answered = true;
    } catch {
      // Offline or refused: no price shown; the order recomputes it anyway.
    }
    if (id !== request.current) return;
    setShipping(estimate);
    setUnserved(answered && !estimate);
  };
  const pendingText = unserved ? t("Contacte o lagar", "Contact the mill") : t("Indique o código postal", "Enter the postal code");

  return (
    <div className="shop-page">
      <p className="shop-kicker">
        <T pt="Checkout" en="Checkout" />
      </p>
      <h1>
        <T pt="Finalizar compra" en="Complete your order" />
      </h1>
      {!props.signedIn && (
        <p className="shop-lead">
          <T
            pt="Não precisa de criar conta: ao encomendar, criamos uma com o seu email e enviamos-lhe um link para a ativar. "
            en="No need to sign up: when you order, we make an account with your email and send you a link to activate it. "
          />
          <Link href="/account/login?next=/checkout" className="underline underline-offset-4 whitespace-nowrap">
            <T pt="Já tem conta? Inicie sessão" en="Have an account? Sign in" />
          </Link>
        </p>
      )}

      <form
        className="shop-grid"
        style={{ marginTop: props.signedIn ? "2rem" : 0 }}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => action(data));
        }}
      >
        <input type="hidden" name="locale" value={lang} />
        <div>
          {errors.general && (
            <p className="shop-alert is-error" role="alert" style={{ marginBottom: "1.5rem" }}>
              <Msg text={errors.general} />
            </p>
          )}

          <section className="shop-section shop-form">
            <h2>
              <T pt="Contacto" en="Contact" />
            </h2>
            <div className="shop-row">
              <Field name="email" type="email" label={t("Email", "Email")} defaultValue={str("email")} error={errors.email} autoComplete="email" maxLength={200} />
              <Field
                name="emailConfirm"
                type="email"
                label={t("Confirme o email", "Confirm email")}
                defaultValue={str("emailConfirm")}
                error={errors.emailConfirm}
                autoComplete="email"
                maxLength={200}
              />
            </div>
            <div className="shop-row">
              <Field name="name" label={t("Nome", "Name")} defaultValue={str("name")} error={errors.name} autoComplete="name" maxLength={120} />
              <Field
                name="phone"
                type="tel"
                inputMode="tel"
                label={t("Telemóvel", "Mobile phone")}
                defaultValue={str("phone")}
                error={errors.phone}
                autoComplete="tel"
                maxLength={40}
                hint={t("Para o MB WAY e para a transportadora.", "For MB WAY and the carrier.")}
              />
            </div>
          </section>

          <section className="shop-section shop-form">
            <h2>
              <T pt="Entrega" en="Delivery" />
            </h2>
            <fieldset className="shop-fieldset">
              <legend className="sr-only">
                <T pt="Método de entrega" en="Delivery method" />
              </legend>
              {(["PICKUP", "CARRIER"] as const).map((method) => (
                <label className="shop-choice" key={method}>
                  <input
                    type="radio"
                    name="deliveryMethod"
                    value={method}
                    checked={delivery === method}
                    onChange={() => setDelivery(method)}
                  />
                  <span className="shop-choice-title">
                    <T pt={DELIVERY_METHOD[method].pt} en={DELIVERY_METHOD[method].en} />
                  </span>
                  <span className="shop-choice-price">
                    {method === "PICKUP" || shipping?.costCents === 0 ? <T pt="Grátis" en="Free" /> : shipping ? <Money cents={shipping.costCents} /> : null}
                  </span>
                  <span className="shop-choice-text">
                    <T pt={DELIVERY_METHOD[method].description.pt} en={DELIVERY_METHOD[method].description.en} />
                  </span>
                </label>
              ))}
            </fieldset>
            <p className="shop-hint">
              <T
                pt="Entregamos apenas em Portugal continental. Para envios para a Madeira, os Açores ou fora de Portugal, "
                en="We only deliver in mainland Portugal. For shipping to Madeira, the Azores or outside Portugal, "
              />
              <Link href="/contact">
                <T pt="contacte o lagar" en="contact the mill" />
              </Link>
              .
            </p>
            {errors.country && (
              <p className="shop-error">
                <Msg text={errors.country} />
              </p>
            )}
            {errors.deliveryMethod && (
              <p className="shop-error">
                <Msg text={errors.deliveryMethod} />
              </p>
            )}

            <div className="shop-form" hidden={delivery !== "CARRIER"}>
              <Field name="recipientName" label={t("Nome de quem recebe", "Recipient's name")} defaultValue={str("recipientName")} error={errors.recipientName} maxLength={120} />
              <Field name="address" label={t("Morada", "Address")} defaultValue={str("address")} error={errors.address} autoComplete="street-address" maxLength={200} />
              <input type="hidden" name="country" value="PT" />
              <div className="shop-row is-postal">
                <Field
                  name="postalCode"
                  label={t("Código postal", "Postal code")}
                  defaultValue={str("postalCode")}
                  error={errors.postalCode}
                  autoComplete="postal-code"
                  placeholder="1234-567"
                  maxLength={20}
                  onChange={updateShipping}
                />
                <Field name="city" label={t("Localidade", "Town / city")} defaultValue={str("city")} error={errors.city} autoComplete="address-level2" maxLength={120} />
              </div>
              {unserved && (
                <p className="shop-error" role="alert">
                  <T
                    pt="Só entregamos em Portugal continental. Para a Madeira e os Açores, contacte o lagar."
                    en="We only deliver in mainland Portugal. For Madeira and the Azores, please contact the mill."
                  />
                </p>
              )}
              <p className="shop-hint">
                {shipping ? (
                  <T
                    pt={`Zona: ${SHIPPING_ZONE[shipping.zone]?.pt ?? ""}. Envio por ${shipping.service}. Prazo previsto: ${DELIVERY_TIME[shipping.zone]?.pt ?? ""} após o pagamento.`}
                    en={`Zone: ${SHIPPING_ZONE[shipping.zone]?.en ?? ""}. Sent by ${shipping.service}. Expected delivery: ${DELIVERY_TIME[shipping.zone]?.en ?? ""} after payment.`}
                  />
                ) : (
                  <T pt="O custo do envio aparece depois de indicar o código postal." en="The shipping cost appears once you enter the postal code." />
                )}
              </p>
            </div>
            <Field name="notes" multiline label={t("Notas (opcional)", "Notes (optional)")} defaultValue={str("notes")} maxLength={500} />
          </section>

          <section className="shop-section shop-form">
            <h2>
              <T pt="Faturação" en="Invoice details" />
            </h2>
            <Field
              name="nif"
              inputMode="numeric"
              label={t("NIF (opcional)", "Portuguese tax number, NIF (optional)")}
              defaultValue={str("nif")}
              error={errors.nif}
              maxLength={20}
              hint={t("Sem NIF, a fatura sai em nome de consumidor final.", "Without a NIF the invoice is issued to a final consumer.")}
            />
            <label className="shop-check">
              <input type="checkbox" name="billingDifferent" checked={billingDifferent} onChange={(e) => setBillingDifferent(e.target.checked)} />
              <T pt="Usar outra morada na fatura" en="Use a different billing address" />
            </label>
            <div className="shop-form" hidden={!billingDifferent}>
              <Field name="billingName" label={t("Nome na fatura", "Name on invoice")} defaultValue={str("billingName")} error={errors.billingName} maxLength={120} />
              <Field name="billingAddress" label={t("Morada de faturação", "Billing address")} defaultValue={str("billingAddress")} error={errors.billingAddress} maxLength={200} />
              <CountrySelect name="billingCountry" value={billingCountry} onChange={setBillingCountry} error={errors.billingCountry} />
              <div className="shop-row is-postal">
                <Field name="billingPostalCode" label={t("Código postal", "Postal code")} defaultValue={str("billingPostalCode")} error={errors.billingPostalCode} placeholder={billingCountry === "PT" ? "1234-567" : undefined} maxLength={20} />
                <Field name="billingCity" label={t("Localidade", "Town / city")} defaultValue={str("billingCity")} error={errors.billingCity} maxLength={120} />
              </div>
            </div>
          </section>

          <section className="shop-section shop-form">
            <h2>
              <T pt="Pagamento" en="Payment" />
            </h2>
            {props.onlinePayments ? (
              <fieldset className="shop-fieldset">
                <legend className="sr-only">
                  <T pt="Meio de pagamento" en="Payment method" />
                </legend>
                {props.paymentMethods.map((method, index) => (
                  <label className="shop-choice" key={method}>
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={method}
                      defaultChecked={str("paymentMethod") ? str("paymentMethod") === method : index === 0}
                    />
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
            ) : (
              <p className="shop-alert">
                <T
                  pt="Os pagamentos em linha ainda não estão ativos. A encomenda fica registada e contactamo-lo para combinar o pagamento."
                  en="Online payments are not active yet. Your order will be recorded and we will contact you to arrange payment."
                />
              </p>
            )}
            {errors.paymentMethod && (
              <p className="shop-error" role="alert">
                <Msg text={errors.paymentMethod} />
              </p>
            )}
          </section>
        </div>

        <aside className="shop-summary">
          <h2>
            <T pt="A sua encomenda" en="Your order" />
          </h2>
          {props.lines.map((line) => (
            <div className="shop-sum-row" key={line.id}>
              <span>
                {line.quantity} × <T pt={line.name} en={line.nameEn} /> {line.volume}
              </span>
              <Money cents={line.totalCents} />
            </div>
          ))}
          <div className="shop-sum-row">
            <span>
              <T pt="Envio" en="Shipping" />
            </span>
            {shippingPending ? <span className="shop-muted">{pendingText}</span> : shippingCents === 0 ? <T pt="Grátis" en="Free" /> : <Money cents={shippingCents} />}
          </div>
          <div className="shop-sum-row is-total">
            <span>
              <T pt="Total" en="Total" />
            </span>
            <span>
              <Money cents={total} />
              {shippingPending && <T pt=" + envio" en=" + shipping" />}
            </span>
          </div>
          <p className="shop-muted">
            <T pt="IVA incluído (" en="Includes VAT (" />
            {props.vatPercent}%): <Money cents={vat} />
          </p>

          <label className="shop-check" style={{ marginTop: "0.6rem" }}>
            <input type="checkbox" name="acceptTerms" defaultChecked={values.acceptTerms === true} aria-invalid={errors.acceptTerms ? true : undefined} />
            <span>
              <T pt="Li e aceito os " en="I have read and accept the " />
              <Link href="/terms" target="_blank">
                <T pt="Termos e Condições" en="Terms and Conditions" />
              </Link>
              <T pt=" e a " en=" and the " />
              <Link href="/privacy" target="_blank">
                <T pt="Política de Privacidade" en="Privacy Policy" />
              </Link>
              .
            </span>
          </label>
          {errors.acceptTerms && (
            <p className="shop-error">
              <Msg text={errors.acceptTerms} />
            </p>
          )}
          <label className="shop-check">
            <input type="checkbox" name="newsletter" defaultChecked={values.newsletter === true} />
            <T pt="Quero receber novidades do lagar por email." en="Send me news from the mill by email." />
          </label>

          {/* DL 24/2014, art. 5(3): the final button must state the obligation to pay; the terms name this label. */}
          <button type="submit" className="shop-button is-block" disabled={pending} style={{ marginTop: "0.5rem" }}>
            <Lock size={15} aria-hidden="true" />
            {pending ? t("A registar…", "Placing order…") : t("Encomendar com obrigação de pagar", "Order with obligation to pay")}
          </button>
          <p className="shop-muted">
            <T
              pt="Confirmar a encomenda implica a obrigação de a pagar."
              en="Placing the order means you agree to pay for it."
            />
          </p>
        </aside>
      </form>
    </div>
  );
}
