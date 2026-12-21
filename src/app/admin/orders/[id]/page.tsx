import { T } from "@/components/lang-provider";
import { Msg } from "@/components/shop/money";
import { ConfirmButton } from "@/app/admin/confirm-button";
import Link from "next/link";
import { countryByCode } from "@/lib/shop/countries";
import { SHIPPING_SERVICE } from "@/lib/server/shipping";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/server/auth";
import { orderAccessToken } from "@/lib/server/access";
import { prisma } from "@/lib/server/prisma";
import { CARRIERS, CARRIER_IDS, carrierLabel, trackingUrl } from "@/lib/shop/carriers";
import { DELIVERY_METHOD, ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from "@/lib/shop/labels";
import { formatPhone } from "@/lib/shop/validation";
import { markInvoiceSent, refundOrder, setOrderStatus, shipOrder } from "../../actions";
import { INVOICE_SENT_ACTION, WITHDRAWAL_ACTION } from "@/lib/server/withdrawal";
import { AdminNav, centsToInput, euros, Flash, when, type SearchParams } from "../../admin-ui";

export default async function AdminOrder({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const { id } = await params;
  const user = await requireStaff(`/admin/orders/${id}`);
  const isAdmin = user.role === "ADMIN";
  const query = await searchParams;

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      lines: { include: { product: { select: { weightGrams: true } } } },
      user: { select: { id: true, name: true, email: true } },
      payments: { orderBy: { createdAt: "desc" } },
      notifications: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!order) notFound();

  const payment = order.payments[0] ?? null;
  const paid = order.payments.find((p) => ["PAID", "PARTIALLY_REFUNDED"].includes(p.status));
  const canRefund = isAdmin && paid && paid.refundedCents < paid.amountCents;
  const history = await prisma.auditLog.findMany({
    where: { targetId: order.id, action: { in: [INVOICE_SENT_ACTION, WITHDRAWAL_ACTION] } },
    orderBy: { createdAt: "asc" },
  });
  const detail = (entry: { details: string | null }) => JSON.parse(entry.details ?? "{}") as Record<string, string | null>;
  const invoicesSent = history
    .filter((e) => e.action === INVOICE_SENT_ACTION)
    .map((e) => ({ ...e, invoiceNumber: detail(e).invoiceNumber }));
  const withdrawals = history
    .filter((e) => e.action === WITHDRAWAL_ACTION)
    .map((e) => {
      const d = detail(e);
      return { id: e.id, createdAt: e.createdAt, name: d.name, email: d.email, details: d.details };
    });
  const isPaid = ["PAID", "PREPARING", "READY_FOR_PICKUP", "SHIPPED", "DELIVERED"].includes(order.status);
  const tracking = trackingUrl(order.carrier, order.trackingCode);

  return (
    <>
      <p style={{ marginBottom: "1rem" }}>
        <Link href="/admin/orders"><T pt="← Todas as encomendas" en="← All orders" /></Link>
      </p>
      <p className="shop-kicker"><T pt="Painel de gestão" en="Management panel" /></p>
      <h1>Encomenda {order.number}</h1>
      <AdminNav current="/admin/orders" isAdmin={isAdmin} />
      <Flash query={query} />
      {withdrawals.map((w) => (
        <p key={w.id} className="shop-alert is-error" role="alert">
          <T
            pt={<>Livre resolução pedida em {when(w.createdAt)} por {w.name} ({w.email}). Produtos: {w.details || "toda a encomenda"}. Reembolsar até 14 dias após esta data (pode aguardar pela devolução ou pela prova de envio).</>}
            en={<>Withdrawal requested on {when(w.createdAt)} by {w.name} ({w.email}). Products: {w.details || "the whole order"}. Refund within 14 days of this date (you may wait for the return or proof of shipment).</>}
          />
        </p>
      ))}

      <div className="shop-grid">
        <div>
          <section className="shop-section">
            <h2><T pt="Estado" en="Status" /></h2>
            <p style={{ marginBottom: "1rem" }}>
              <span className={`shop-status is-${order.status}`}><Msg text={ORDER_STATUS[order.status]} /></span>{" "}
              <span className="shop-muted">· <T pt="criada" en="created" /> {when(order.createdAt)}</span>
            </p>
            <form action={setOrderStatus} className="admin-inline">
              <input type="hidden" name="id" value={order.id} />
              <div className="shop-field">
                <label htmlFor="status"><T pt="Mudar estado" en="Change status" /></label>
                <select id="status" name="status" defaultValue={order.status}>
                  {Object.entries(ORDER_STATUS)
                    // FAILED is set only by the payment flow; listed only to show an order already in it.
                    .filter(([value]) => value !== "FAILED" || order.status === "FAILED")
                    .map(([value, label]) => (
                      <option key={value} value={value}>
                        <Msg text={label} />
                      </option>
                    ))}
                </select>
              </div>
              <ConfirmButton className="shop-button is-outline" message={<T pt="Mudar o estado desta encomenda? “Pronta para levantar” envia um email ao cliente e “Cancelada” devolve o stock." en="Change the status of this order? “Ready for pickup” emails the customer and “Cancelled” returns the stock." />}>
                <T pt="Guardar" en="Save" />
              </ConfirmButton>
            </form>
            <p className="shop-hint" style={{ marginTop: "0.5rem" }}>
              <T pt="“Pronta para levantar” avisa o cliente. Cancelar devolve o stock. Para “Enviada” use a expedição." en="“Ready for pickup” notifies the customer. Cancelling returns the stock. For “Shipped”, use the shipment form." />
            </p>
          </section>

          {order.deliveryMethod === "CARRIER" && (
            <section className="shop-section">
              <h2><T pt="Expedição" en="Shipment" /></h2>
              {order.trackingCode && (
                <p style={{ marginBottom: "1rem" }}>
                  {carrierLabel(order.carrier)} ·{" "}
                  {tracking ? (
                    <a href={tracking} target="_blank" rel="noopener noreferrer">
                      {order.trackingCode}
                    </a>
                  ) : (
                    order.trackingCode
                  )}
                  {order.shippedAt && <span className="shop-muted"> · {when(order.shippedAt)}</span>}
                </p>
              )}
              <form action={shipOrder} className="admin-inline">
                <input type="hidden" name="id" value={order.id} />
                <div className="shop-field">
                  <label htmlFor="carrier"><T pt="Transportadora" en="Carrier" /></label>
                  <select id="carrier" name="carrier" defaultValue={order.carrier ?? "CTT_EXPRESSO"}>
                    {CARRIER_IDS.map((carrierId) => (
                      <option key={carrierId} value={carrierId}>
                        {CARRIERS[carrierId].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="shop-field">
                  <label htmlFor="trackingCode"><T pt="Código de rastreio" en="Tracking code" /></label>
                  <input id="trackingCode" name="trackingCode" defaultValue={order.trackingCode ?? ""} required />
                </div>
                <ConfirmButton message={<T pt="Marcar como enviada e enviar ao cliente um email com o código de rastreio?" en="Mark as shipped and email the customer the tracking code?" />}>
                  {order.trackingCode ? <T pt="Atualizar e avisar" en="Update and notify" /> : <T pt="Marcar como enviada e avisar" en="Mark as shipped and notify" />}
                </ConfirmButton>
              </form>
            </section>
          )}

          <section className="shop-section">
            <h2><T pt="Artigos" en="Items" /></h2>
            <table className="shop-table">
              <tbody>
                {order.lines.map((line) => (
                  <tr key={line.id}>
                    <td>
                      {line.productName} · {line.volume}
                    </td>
                    <td className="is-num">{line.quantity} ×</td>
                    <td className="is-num">{euros(line.unitPriceCents)}</td>
                    <td className="is-num">{euros(line.unitPriceCents * line.quantity)}</td>
                  </tr>
                ))}
                <tr>
                  <td colSpan={3}><T pt="Envio" en="Shipping" /> (<Msg text={DELIVERY_METHOD[order.deliveryMethod]} />)</td>
                  <td className="is-num">{euros(order.shippingCents)}</td>
                </tr>
                <tr>
                  <th colSpan={3}>Total</th>
                  <th className="is-num">{euros(order.totalCents)}</th>
                </tr>
              </tbody>
            </table>
          </section>

          <section className="shop-section">
            <h2><T pt="Pagamentos" en="Payments" /></h2>
            {order.payments.length === 0 ? (
              <p className="shop-muted"><T pt="Sem pagamento em linha (combinar com o cliente)." en="No online payment (arrange with the customer)." /></p>
            ) : (
              <table className="shop-table">
                <thead>
                  <tr>
                    <th><T pt="Data" en="Date" /></th>
                    <th><T pt="Meio" en="Method" /></th>
                    <th><T pt="Estado" en="Status" /></th>
                    <th className="is-num"><T pt="Montante" en="Amount" /></th>
                  </tr>
                </thead>
                <tbody>
                  {order.payments.map((p) => (
                    <tr key={p.id}>
                      <td>{when(p.createdAt)}</td>
                      <td>
                        <Msg text={PAYMENT_METHOD[p.method]} />
                        {p.methodSummary && <span className="shop-muted"> · {p.methodSummary}</span>}
                        {p.mbReference && (
                          <span className="shop-muted">
                            <br />
                            Ent. {p.mbEntity} · Ref. {p.mbReference}
                          </span>
                        )}
                        {p.failureReason && (
                          <span className="shop-error">
                            <br />
                            {p.failureReason}
                          </span>
                        )}
                      </td>
                      <td><Msg text={PAYMENT_STATUS[p.status]} /></td>
                      <td className="is-num">
                        {euros(p.amountCents)}
                        {p.refundedCents > 0 && <span className="shop-muted"> (−{euros(p.refundedCents)})</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {canRefund && paid && (
              <form action={refundOrder} className="admin-inline" style={{ marginTop: "1rem" }}>
                <input type="hidden" name="id" value={order.id} />
                <div className="shop-field">
                  <label htmlFor="amount"><T pt="Reembolso já feito na ifthenpay ou por transferência (vazio = tudo)" en="Refund already made in ifthenpay or by bank transfer (empty = all)" /></label>
                  <input id="amount" name="amount" inputMode="decimal" placeholder={centsToInput(paid.amountCents - paid.refundedCents)} />
                </div>
                <ConfirmButton className="shop-button is-outline" message={<T pt="Registar o reembolso? Faça-o só depois de o dinheiro já ter sido devolvido na ifthenpay ou por transferência." en="Record the refund? Only do this once the money has been returned in ifthenpay or by bank transfer." />}>
                  <T pt="Registar reembolso" en="Record refund" />
                </ConfirmButton>
              </form>
            )}
          </section>

          <section className="shop-section">
            <h2><T pt="Fatura" en="Invoice" /></h2>
            {invoicesSent.length > 0 ? (
              <ul className="shop-muted">
                {invoicesSent.map((entry) => (
                  <li key={entry.id}>
                    <T pt="Fatura" en="Invoice" /> {entry.invoiceNumber} <T pt="enviada em" en="sent on" /> {when(entry.createdAt)}
                    {entry.actorName && <T pt={` por ${entry.actorName}`} en={` by ${entry.actorName}`} />}
                  </li>
                ))}
              </ul>
            ) : isPaid ? (
              <p className="shop-alert">
                <T
                  pt={`Emitir no ATOMgest e enviar ao cliente (${order.email}) até 5 dias úteis após o pagamento. Os dados de faturação estão em «Cliente».`}
                  en={`Issue it in ATOMgest and send it to the customer (${order.email}) within 5 business days of payment. The billing details are under “Customer”.`}
                />
              </p>
            ) : (
              <p className="shop-muted"><T pt="Emite-se depois de o pagamento ser confirmado." en="Issued after the payment is confirmed." /></p>
            )}
            {isPaid && (
              <form action={markInvoiceSent} className="admin-inline" style={{ marginTop: "1rem" }}>
                <input type="hidden" name="id" value={order.id} />
                <div className="shop-field">
                  <label htmlFor="invoiceNumber"><T pt="N.º da fatura emitida no ATOMgest" en="Number of the invoice issued in ATOMgest" /></label>
                  <input id="invoiceNumber" name="invoiceNumber" maxLength={40} required />
                </div>
                <ConfirmButton className="shop-button is-outline" message={<T pt="Marcar a fatura como enviada ao cliente?" en="Mark the invoice as sent to the customer?" />}>
                  <T pt="Marcar fatura como enviada" en="Mark invoice as sent" />
                </ConfirmButton>
              </form>
            )}
          </section>

          <section className="shop-section">
            <h2><T pt="Notificações enviadas" en="Notifications sent" /></h2>
            {order.notifications.length === 0 ? (
              <p className="shop-muted"><T pt="Nenhuma." en="None." /></p>
            ) : (
              <table className="shop-table">
                <tbody>
                  {order.notifications.map((n) => (
                    <tr key={n.id}>
                      <td>{when(n.createdAt)}</td>
                      <td>{n.event}</td>
                      <td>
                        {n.channel} · {n.channel === "EMAIL" ? n.destination : formatPhone(n.destination)}
                      </td>
                      <td>
                        {n.status}
                        {n.failureReason && <span className="shop-muted"> · {n.failureReason}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>

        <aside className="shop-summary">
          <h2><T pt="Cliente" en="Customer" /></h2>
          <dl className="shop-dl">
            <dt><T pt="Nome" en="Name" /></dt>
            <dd>{order.name}</dd>
            <dt>Email</dt>
            <dd>
              <a href={`mailto:${order.email}`}>{order.email}</a>
            </dd>
            {order.phone && (
              <>
                <dt><T pt="Telefone" en="Phone" /></dt>
                <dd>
                  <a href={`tel:${order.phone}`}>{formatPhone(order.phone)}</a>
                </dd>
              </>
            )}
            <dt><T pt="Conta" en="Account" /></dt>
            <dd>{order.user ? order.user.email : <T pt="Sem conta" en="No account" />}</dd>
            {order.nif && (
              <>
                <dt><T pt="NIF" en="Tax number (NIF)" /></dt>
                <dd>{order.nif}</dd>
              </>
            )}
            <dt><T pt="Idioma" en="Language" /></dt>
            <dd>{order.locale.toUpperCase()}</dd>
          </dl>
          {order.deliveryMethod === "CARRIER" && (
            <>
              <h2 style={{ marginTop: "1rem" }}><T pt="Morada de entrega" en="Delivery address" /></h2>
              <p>
                {order.recipientName}
                <br />
                {order.address}
                <br />
                {order.postalCode} {order.city}
                <br />
                {countryByCode(order.country) ? <Msg text={countryByCode(order.country)} /> : order.country}
              </p>
              <p className="shop-muted">
                <T pt="Serviço usado no preço:" en="Service used for pricing:" /> {SHIPPING_SERVICE}
              </p>
            </>
          )}
          {order.billingAddress && (
            <>
              <h2 style={{ marginTop: "1rem" }}><T pt="Faturação" en="Billing" /></h2>
              <p>
                {order.billingName}
                <br />
                {order.billingAddress}
                <br />
                {order.billingPostalCode} {order.billingCity}
                <br />
                {countryByCode(order.billingCountry) ? <Msg text={countryByCode(order.billingCountry)} /> : order.billingCountry}
              </p>
            </>
          )}
          {order.notes && (
            <>
              <h2 style={{ marginTop: "1rem" }}><T pt="Notas" en="Notes" /></h2>
              <p style={{ whiteSpace: "pre-line" }}>{order.notes}</p>
            </>
          )}
          <p className="shop-muted" style={{ marginTop: "1rem" }}>
            <T pt="Termos aceites" en="Terms accepted" /> {order.termsAcceptedAt ? when(order.termsAcceptedAt) : "—"} (<T pt="versão" en="version" /> {order.termsVersion ?? "—"})
          </p>
          <p className="shop-muted">
            <a href={`/order/${order.id}?t=${orderAccessToken(order.id)}`} target="_blank" rel="noopener noreferrer">
              <T pt="Página do cliente" en="Customer page" />
            </a>{" "}
            {payment?.status === "PENDING" && <>· <T pt="pagamento por confirmar" en="payment not confirmed" /></>}
          </p>
        </aside>
      </div>
    </>
  );
}
