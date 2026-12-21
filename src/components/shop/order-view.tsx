import Link from "next/link";
import type { Order, OrderLine, Payment } from "@prisma/client";
import { T } from "@/components/lang-provider";
import { Money } from "./money";
import { PayAgainForm } from "./pay-again-form";
import { businessAddressLine } from "@/lib/shop/business";
import { OPENING_HOURS, hoursLine } from "@/lib/business";
import { carrierLabel, trackingUrl } from "@/lib/shop/carriers";
import { DELIVERY_METHOD, ORDER_STATUS } from "@/lib/shop/labels";
import { formatPhone } from "@/lib/shop/validation";
import { countryByCode } from "@/lib/shop/countries";

type Props = {
  order: Order & { lines: OrderLine[] };
  payment: Payment | null;
  canPay: boolean;
  paymentMethods: string[];
  /** Carried on every link so guests keep access. Null on account pages. */
  linkToken: string | null;
  isNew?: boolean;
  returnedFromPayment?: boolean;
  onlinePayments: boolean;
  backLink?: { href: string; label: { pt: string; en: string } };
};

const dateFormat = {
  pt: new Intl.DateTimeFormat("pt-PT", { dateStyle: "long", timeStyle: "short" }),
  en: new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short" }),
};

// Orders that were paid and not yet cancelled or refunded can be withdrawn from.
const WITHDRAWABLE = new Set<Order["status"]>(["PAID", "PREPARING", "READY_FOR_PICKUP", "SHIPPED", "DELIVERED"]);

function When({ date }: { date: Date }) {
  return <T pt={dateFormat.pt.format(date)} en={dateFormat.en.format(date)} />;
}

export function OrderView(props: Props) {
  const { order, payment } = props;
  const status = ORDER_STATUS[order.status];
  const pendingPayment = payment?.status === "PENDING" && (!payment.expiresAt || payment.expiresAt > new Date());
  const tracking = trackingUrl(order.carrier, order.trackingCode);

  return (
    <div className="shop-page">
      {props.backLink && (
        <p style={{ marginBottom: "1.5rem" }}>
          <Link href={props.backLink.href}>
            ← <T pt={props.backLink.label.pt} en={props.backLink.label.en} />
          </Link>
        </p>
      )}
      <p className="shop-kicker">
        <T pt="Encomenda" en="Order" />
      </p>
      <h1>{order.number}</h1>
      <p className="shop-lead">
        <span className={`shop-status is-${order.status}`}>
          <T pt={status.pt} en={status.en} />
        </span>{" "}
        <span className="shop-muted">
          · <When date={order.createdAt} />
        </span>
      </p>

      {props.isNew && (
        <p className="shop-alert is-success" style={{ marginBottom: "1.5rem" }}>
          <T
            pt={`Obrigado! Recebemos a sua encomenda e enviámos a confirmação para ${order.email}.`}
            en={`Thank you! We received your order and sent a confirmation to ${order.email}.`}
          />
        </p>
      )}
      {props.returnedFromPayment && (
        <p className="shop-alert is-success" style={{ marginBottom: "1.5rem" }}>
          {order.status === "PENDING" ? (
            <T
              pt="Obrigado! Estamos a confirmar o pagamento com a ifthenpay; recarregue a página dentro de instantes para ver o estado."
              en="Thank you! We are confirming the payment with ifthenpay; reload the page in a moment to see the status."
            />
          ) : (
            <T pt="Pagamento confirmado. Obrigado!" en="Payment confirmed. Thank you!" />
          )}
        </p>
      )}

      <div className="shop-grid">
        <div>
          {pendingPayment && payment.method === "MULTIBANCO" && payment.mbEntity && (
            <section className="shop-section">
              <h2>
                <T pt="Pagamento por Multibanco" en="Pay by Multibanco" />
              </h2>
              <dl className="shop-reference">
                <dt>
                  <T pt="Entidade" en="Entity" />
                </dt>
                <dd>{payment.mbEntity}</dd>
                <dt>
                  <T pt="Referência" en="Reference" />
                </dt>
                <dd>{payment.mbReference?.replace(/(\d{3})(?=\d)/g, "$1 ")}</dd>
                <dt>
                  <T pt="Montante" en="Amount" />
                </dt>
                <dd>
                  <Money cents={payment.amountCents} />
                </dd>
                {payment.expiresAt && (
                  <>
                    <dt>
                      <T pt="Validade" en="Valid until" />
                    </dt>
                    <dd>
                      <When date={payment.expiresAt} />
                    </dd>
                  </>
                )}
              </dl>
              <p className="shop-muted" style={{ marginTop: "0.75rem" }}>
                <T
                  pt="Pague no homebanking ou numa caixa automática. Preparamos a encomenda assim que o pagamento entrar."
                  en="Pay through home banking or at an ATM. We prepare your order as soon as the payment arrives."
                />
              </p>
            </section>
          )}

          {pendingPayment && payment.method === "MBWAY" && (
            <section className="shop-section">
              <h2>
                <T pt="Confirme no MB WAY" en="Confirm in MB WAY" />
              </h2>
              <p className="shop-alert">
                <T
                  pt={`Enviámos um pedido de pagamento para ${formatPhone(order.phone)}. Abra a aplicação MB WAY e confirme nos próximos minutos.`}
                  en={`We sent a payment request to ${formatPhone(order.phone)}. Open the MB WAY app and confirm within the next few minutes.`}
                />
              </p>
            </section>
          )}

          {pendingPayment && payment.externalRef?.startsWith("demo-") && (
            <section className="shop-section">
              <p className="shop-alert">
                <T
                  pt="Demonstração: este pagamento é simulado. Use o botão abaixo para o confirmar como se o tivesse feito no MB WAY, no homebanking ou com o cartão."
                  en="Demo: this payment is simulated. Use the button below to confirm it as if you had paid in MB WAY, home banking or by card."
                />
              </p>
              <p style={{ marginTop: "0.75rem" }}>
                <Link
                  className="shop-button"
                  href={`/demo-pay/${payment.id}${props.linkToken ? `?t=${props.linkToken}` : ""}`}
                >
                  <T pt="Simular pagamento" en="Simulate payment" />
                </Link>
              </p>
            </section>
          )}

          {order.status === "PENDING" && !payment && !props.onlinePayments && (
            <p className="shop-alert" style={{ marginBottom: "1.5rem" }}>
              <T
                pt="Vamos contactá-lo para combinar o pagamento."
                en="We will contact you to arrange payment."
              />
            </p>
          )}

          {props.canPay && (
            <section className="shop-section">
              {order.status === "FAILED" && (
                <p className="shop-alert is-error" style={{ marginBottom: "1rem" }}>
                  <T
                    pt="O pagamento desta encomenda não foi concluído. Pode tentar de novo."
                    en="Payment for this order was not completed. You can try again."
                  />
                </p>
              )}
              <PayAgainForm orderId={order.id} token={props.linkToken} methods={props.paymentMethods} />
            </section>
          )}

          <section className="shop-section">
            <h2>
              <T pt="Artigos" en="Items" />
            </h2>
            <ul className="shop-lines">
              {order.lines.map((line) => (
                <li className="shop-line" key={line.id}>
                  <div>
                    <p className="shop-line-name">{line.productName}</p>
                    <p className="shop-muted">
                      {line.volume} · <Money cents={line.unitPriceCents} />
                    </p>
                  </div>
                  <span>× {line.quantity}</span>
                  <span className="shop-line-total">
                    <Money cents={line.unitPriceCents * line.quantity} />
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="shop-section">
            <h2>
              <T pt="Entrega" en="Delivery" />
            </h2>
            <p style={{ marginBottom: "0.75rem" }}>
              <T pt={DELIVERY_METHOD[order.deliveryMethod].pt} en={DELIVERY_METHOD[order.deliveryMethod].en} />
            </p>
            {order.deliveryMethod === "PICKUP" ? (
              <p className="shop-muted">
                {businessAddressLine()}
                <br />
                {OPENING_HOURS.map((period) => (
                  <span key={period.short.en} style={{ display: "block" }}>
                    <T {...hoursLine(period)} />
                  </span>
                ))}
              </p>
            ) : (
              <p className="shop-muted">
                {order.recipientName}
                <br />
                {order.address}
                <br />
                {order.postalCode} {order.city}
                {order.country && order.country !== "PT" && (
                  <>
                    <br />
                    <T pt={countryByCode(order.country)?.pt ?? order.country} en={countryByCode(order.country)?.en ?? order.country} />
                  </>
                )}
              </p>
            )}
            {order.trackingCode && (
              <dl className="shop-dl" style={{ marginTop: "1rem" }}>
                <dt>
                  <T pt="Transportadora" en="Carrier" />
                </dt>
                <dd>{carrierLabel(order.carrier)}</dd>
                <dt>
                  <T pt="Rastreio" en="Tracking" />
                </dt>
                <dd>
                  {tracking ? (
                    <a href={tracking} target="_blank" rel="noopener noreferrer">
                      {order.trackingCode}
                    </a>
                  ) : (
                    order.trackingCode
                  )}
                </dd>
              </dl>
            )}
          </section>
        </div>

        <aside className="shop-summary">
          <h2>
            <T pt="Total" en="Total" />
          </h2>
          <div className="shop-sum-row">
            <span>
              <T pt="Subtotal" en="Subtotal" />
            </span>
            <Money cents={order.subtotalCents} />
          </div>
          <div className="shop-sum-row">
            <span>
              <T pt="Envio" en="Shipping" />
            </span>
            {order.shippingCents === 0 ? <T pt="Grátis" en="Free" /> : <Money cents={order.shippingCents} />}
          </div>
          <div className="shop-sum-row is-total">
            <span>
              <T pt="Total" en="Total" />
            </span>
            <Money cents={order.totalCents} />
          </div>
          {payment?.status === "PAID" && payment.methodSummary && (
            <p className="shop-muted">
              <T pt="Pago com " en="Paid with " />
              {payment.methodSummary}
            </p>
          )}
          {WITHDRAWABLE.has(order.status) && (
            <p className="shop-muted" style={{ marginTop: "1rem" }}>
              <Link href={`/withdrawal?order=${encodeURIComponent(order.number)}`}>
                <T pt="Resolver o contrato aqui" en="Withdraw from contract here" />
              </Link>
            </p>
          )}
        </aside>
      </div>

      {props.linkToken && !order.userId && (
        <section className="shop-section" style={{ marginTop: "2rem" }}>
          <h2>
            <T pt="Guardar as suas encomendas" en="Keep track of your orders" />
          </h2>
          <p className="shop-muted" style={{ marginBottom: "1rem" }}>
            <T
              pt="Crie uma conta com este email para ver esta encomenda e as próximas num só sítio."
              en="Create an account with this email to see this order and future ones in one place."
            />
          </p>
          <Link
            className="shop-button is-outline"
            href={`/account/register?order=${order.id}&t=${props.linkToken}&email=${encodeURIComponent(order.email)}`}
          >
            <T pt="Criar conta" en="Create account" />
          </Link>
        </section>
      )}
    </div>
  );
}
