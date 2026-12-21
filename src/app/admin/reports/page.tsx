import { T } from "@/components/lang-provider";
import { Msg } from "@/components/shop/money";
import { requireAdmin } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { DELIVERY_METHOD, ORDER_STATUS } from "@/lib/shop/labels";
import { AdminHeader, euros } from "../admin-ui";

const PAID = ["PAID", "PREPARING", "READY_FOR_PICKUP", "SHIPPED", "DELIVERED"] as const;

export default async function AdminReports() {
  await requireAdmin("/admin/reports");
  const since = new Date();
  since.setMonth(since.getMonth() - 11, 1);
  since.setHours(0, 0, 0, 0);

  const [byStatus, byDelivery, recent, products] = await Promise.all([
    prisma.order.groupBy({ by: ["status"], _count: { _all: true }, _sum: { totalCents: true } }),
    prisma.order.groupBy({
      by: ["deliveryMethod"],
      where: { status: { in: [...PAID] } },
      _count: { _all: true },
      _sum: { totalCents: true, shippingCents: true },
    }),
    prisma.order.findMany({ where: { createdAt: { gte: since }, status: { in: [...PAID] } }, select: { createdAt: true, totalCents: true } }),
    prisma.orderLine.groupBy({
      by: ["productName", "volume"],
      where: { order: { status: { in: [...PAID] } } },
      _sum: { quantity: true },
    }),
  ]);

  // Monthly sales over the last 12 months, aggregated in memory (small scale).
  const byMonth = new Map<string, { count: number; cents: number }>();
  for (const order of recent) {
    const key = order.createdAt.toISOString().slice(0, 7);
    const entry = byMonth.get(key) ?? { count: 0, cents: 0 };
    entry.count += 1;
    entry.cents += order.totalCents;
    byMonth.set(key, entry);
  }

  return (
    <>
      <AdminHeader title={<T pt="Relatórios" en="Reports" />} current="/admin/reports" isAdmin />
      <div className="shop-grid">
        <div>
          <section className="shop-section">
            <h2><T pt="Vendas pagas por mês" en="Paid sales by month" /></h2>
            <table className="shop-table">
              <thead>
                <tr>
                  <th><T pt="Mês" en="Month" /></th>
                  <th className="is-num"><T pt="Encomendas" en="Orders" /></th>
                  <th className="is-num">Total</th>
                </tr>
              </thead>
              <tbody>
                {[...byMonth.entries()]
                  .sort((a, b) => b[0].localeCompare(a[0]))
                  .map(([month, v]) => (
                    <tr key={month}>
                      <td>{month}</td>
                      <td className="is-num">{v.count}</td>
                      <td className="is-num">{euros(v.cents)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </section>
          <section className="shop-section">
            <h2><T pt="Unidades vendidas" en="Units sold" /></h2>
            <table className="shop-table">
              <tbody>
                {products.map((p) => (
                  <tr key={`${p.productName}-${p.volume}`}>
                    <td>
                      {p.productName} · {p.volume}
                    </td>
                    <td className="is-num">{p._sum.quantity ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
        <div>
          <section className="shop-section">
            <h2><T pt="Por estado" en="By status" /></h2>
            <table className="shop-table">
              <tbody>
                {byStatus.map((row) => (
                  <tr key={row.status}>
                    <td><Msg text={ORDER_STATUS[row.status]} /></td>
                    <td className="is-num">{row._count._all}</td>
                    <td className="is-num">{euros(row._sum.totalCents ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="shop-section">
            <h2><T pt="Por entrega (pagas)" en="By delivery (paid)" /></h2>
            <table className="shop-table">
              <tbody>
                {byDelivery.map((row) => (
                  <tr key={row.deliveryMethod}>
                    <td><Msg text={DELIVERY_METHOD[row.deliveryMethod]} /></td>
                    <td className="is-num">{row._count._all}</td>
                    <td className="is-num">
                      {euros(row._sum.totalCents ?? 0)}
                      <br />
                      <span className="shop-muted"><T pt="portes" en="shipping" /> {euros(row._sum.shippingCents ?? 0)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    </>
  );
}
