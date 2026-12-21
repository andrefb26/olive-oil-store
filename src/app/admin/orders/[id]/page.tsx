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
        <Link href="/admin/orders">← Todas as encomendas</Link>
      </p>
      <p className="shop-kicker">Painel de gestão</p>
      <h1>Encomenda {order.number}</h1>
      <AdminNav current="/admin/orders" isAdmin={isAdmin} />
      <Flash query={query} />
      {withdrawals.map((w) => (
        <p key={w.id} className="shop-alert is-error" role="alert">
          Livre resolução pedida em {when(w.createdAt)} por {w.name} ({w.email}). Produtos: {w.details || "toda a encomenda"}. Reembolsar
          até 14 dias após esta data (pode aguardar pela devolução ou pela prova de envio).
        </p>
      ))}

      <div className="shop-grid">
        <div>
          <section className="shop-section">
            <h2>Estado</h2>
            <p style={{ marginBottom: "1rem" }}>
              <span className={`shop-status is-${order.status}`}>{ORDER_STATUS[order.status].pt}</span>{" "}
              <span className="shop-muted">· criada {when(order.createdAt)}</span>
            </p>
            <form action={setOrderStatus} className="admin-inline">
              <input type="hidden" name="id" value={order.id} />
              <div className="shop-field">
                <label htmlFor="status">Mudar estado</label>
                <select id="status" name="status" defaultValue={order.status}>
                  {Object.entries(ORDER_STATUS)
                    // FAILED is set only by the payment flow; listed only to show an order already in it.
                    .filter(([value]) => value !== "FAILED" || order.status === "FAILED")
                    .map(([value, label]) => (
                      <option key={value} value={value}>
                        {label.pt}
                      </option>
                    ))}
                </select>
              </div>
              <ConfirmButton className="shop-button is-outline" message="Mudar o estado desta encomenda? “Pronta para levantar” envia um email ao cliente e “Cancelada” devolve o stock.">
                Guardar
              </ConfirmButton>
            </form>
            <p className="shop-hint" style={{ marginTop: "0.5rem" }}>
              “Pronta para levantar” avisa o cliente. Cancelar devolve o stock. Para “Enviada” use a expedição.
            </p>
          </section>

          {order.deliveryMethod === "CARRIER" && (
            <section className="shop-section">
              <h2>Expedição</h2>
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
                  <label htmlFor="carrier">Transportadora</label>
                  <select id="carrier" name="carrier" defaultValue={order.carrier ?? "CTT_EXPRESSO"}>
                    {CARRIER_IDS.map((carrierId) => (
                      <option key={carrierId} value={carrierId}>
                        {CARRIERS[carrierId].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="shop-field">
                  <label htmlFor="trackingCode">Código de rastreio</label>
                  <input id="trackingCode" name="trackingCode" defaultValue={order.trackingCode ?? ""} required />
                </div>
                <ConfirmButton message="Marcar como enviada e enviar ao cliente um email com o código de rastreio?">
                  {order.trackingCode ? "Atualizar e avisar" : "Marcar como enviada e avisar"}
                </ConfirmButton>
              </form>
            </section>
          )}

          <section className="shop-section">
            <h2>Artigos</h2>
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
                  <td colSpan={3}>Envio ({DELIVERY_METHOD[order.deliveryMethod].pt})</td>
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
            <h2>Pagamentos</h2>
            {order.payments.length === 0 ? (
              <p className="shop-muted">Sem pagamento em linha (combinar com o cliente).</p>
            ) : (
              <table className="shop-table">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Meio</th>
                    <th>Estado</th>
                    <th className="is-num">Montante</th>
                  </tr>
                </thead>
                <tbody>
                  {order.payments.map((p) => (
                    <tr key={p.id}>
                      <td>{when(p.createdAt)}</td>
                      <td>
                        {PAYMENT_METHOD[p.method].pt}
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
                      <td>{PAYMENT_STATUS[p.status].pt}</td>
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
                  <label htmlFor="amount">Reembolso já feito na ifthenpay ou por transferência (vazio = tudo)</label>
                  <input id="amount" name="amount" inputMode="decimal" placeholder={centsToInput(paid.amountCents - paid.refundedCents)} />
                </div>
                <ConfirmButton className="shop-button is-outline" message="Registar o reembolso? Faça-o só depois de o dinheiro já ter sido devolvido na ifthenpay ou por transferência.">
                  Registar reembolso
                </ConfirmButton>
              </form>
            )}
          </section>

          <section className="shop-section">
            <h2>Fatura</h2>
            {invoicesSent.length > 0 ? (
              <ul className="shop-muted">
                {invoicesSent.map((entry) => (
                  <li key={entry.id}>
                    Fatura {entry.invoiceNumber} enviada em {when(entry.createdAt)}
                    {entry.actorName ? ` por ${entry.actorName}` : ""}
                  </li>
                ))}
              </ul>
            ) : isPaid ? (
              <p className="shop-alert">
                Emitir no programa de faturação e enviar ao cliente ({order.email}) até 5 dias úteis após o pagamento. Os dados de faturação estão em
                «Cliente».
              </p>
            ) : (
              <p className="shop-muted">Emite-se depois de o pagamento ser confirmado.</p>
            )}
            {isPaid && (
              <form action={markInvoiceSent} className="admin-inline" style={{ marginTop: "1rem" }}>
                <input type="hidden" name="id" value={order.id} />
                <div className="shop-field">
                  <label htmlFor="invoiceNumber">N.º da fatura emitida no programa de faturação</label>
                  <input id="invoiceNumber" name="invoiceNumber" maxLength={40} required />
                </div>
                <ConfirmButton className="shop-button is-outline" message="Marcar a fatura como enviada ao cliente?">
                  Marcar fatura como enviada
                </ConfirmButton>
              </form>
            )}
          </section>

          <section className="shop-section">
            <h2>Notificações enviadas</h2>
            {order.notifications.length === 0 ? (
              <p className="shop-muted">Nenhuma.</p>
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
          <h2>Cliente</h2>
          <dl className="shop-dl">
            <dt>Nome</dt>
            <dd>{order.name}</dd>
            <dt>Email</dt>
            <dd>
              <a href={`mailto:${order.email}`}>{order.email}</a>
            </dd>
            {order.phone && (
              <>
                <dt>Telefone</dt>
                <dd>
                  <a href={`tel:${order.phone}`}>{formatPhone(order.phone)}</a>
                </dd>
              </>
            )}
            <dt>Conta</dt>
            <dd>{order.user ? order.user.email : "Sem conta"}</dd>
            {order.nif && (
              <>
                <dt>NIF</dt>
                <dd>{order.nif}</dd>
              </>
            )}
            <dt>Idioma</dt>
            <dd>{order.locale.toUpperCase()}</dd>
          </dl>
          {order.deliveryMethod === "CARRIER" && (
            <>
              <h2 style={{ marginTop: "1rem" }}>Morada de entrega</h2>
              <p>
                {order.recipientName}
                <br />
                {order.address}
                <br />
                {order.postalCode} {order.city}
                <br />
                {countryByCode(order.country)?.pt ?? order.country}
              </p>
              <p className="shop-muted">
                Serviço usado no preço: {SHIPPING_SERVICE}
              </p>
            </>
          )}
          {order.billingAddress && (
            <>
              <h2 style={{ marginTop: "1rem" }}>Faturação</h2>
              <p>
                {order.billingName}
                <br />
                {order.billingAddress}
                <br />
                {order.billingPostalCode} {order.billingCity}
                <br />
                {countryByCode(order.billingCountry)?.pt ?? order.billingCountry}
              </p>
            </>
          )}
          {order.notes && (
            <>
              <h2 style={{ marginTop: "1rem" }}>Notas</h2>
              <p style={{ whiteSpace: "pre-line" }}>{order.notes}</p>
            </>
          )}
          <p className="shop-muted" style={{ marginTop: "1rem" }}>
            Termos aceites {order.termsAcceptedAt ? when(order.termsAcceptedAt) : "—"} (versão {order.termsVersion ?? "—"})
          </p>
          <p className="shop-muted">
            <a href={`/order/${order.id}?t=${orderAccessToken(order.id)}`} target="_blank" rel="noopener noreferrer">
              Página do cliente
            </a>{" "}
            {payment?.status === "PENDING" && "· pagamento por confirmar"}
          </p>
        </aside>
      </div>
    </>
  );
}
