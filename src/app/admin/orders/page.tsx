import { T } from "@/components/lang-provider";
import { Msg } from "@/components/shop/money";
import { LocalizedInput } from "@/components/shop/localized-input";
import Link from "next/link";
import type { OrderStatus } from "@prisma/client";
import { requireStaff } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { DELIVERY_METHOD, ORDER_STATUS } from "@/lib/shop/labels";
import { AdminHeader, euros, Flash, when, type SearchParams } from "../admin-ui";

export default async function AdminOrders({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireStaff("/admin/orders");
  const query = await searchParams;
  const status = query.status && query.status in ORDER_STATUS ? (query.status as OrderStatus) : null;
  const search = (query.q ?? "").trim().slice(0, 100);

  const orders = await prisma.order.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(search
        ? { OR: [{ number: { contains: search } }, { email: { contains: search, mode: "insensitive" } }, { name: { contains: search, mode: "insensitive" } }] }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 300,
  });

  return (
    <>
      <AdminHeader title={<T pt="Encomendas" en="Orders" />} current="/admin/orders" isAdmin={user.role === "ADMIN"} />
      <Flash query={query} />
      <form className="admin-inline" style={{ marginBottom: "1.5rem" }}>
        <div className="shop-field">
          <label htmlFor="status"><T pt="Estado" en="Status" /></label>
          <select id="status" name="status" defaultValue={status ?? ""}>
            <option value=""><T pt="Todos" en="All" /></option>
            {Object.entries(ORDER_STATUS).map(([value, label]) => (
              <option key={value} value={value}>
                <Msg text={label} />
              </option>
            ))}
          </select>
        </div>
        <div className="shop-field">
          <label htmlFor="q"><T pt="Procurar" en="Search" /></label>
          <LocalizedInput id="q" name="q" defaultValue={search} placeholder={{ pt: "Número, nome ou email", en: "Number, name or email" }} />
        </div>
        <button className="shop-button is-outline" type="submit">
          <T pt="Filtrar" en="Filter" />
        </button>
      </form>

      <table className="shop-table">
        <thead>
          <tr>
            <th><T pt="Número" en="Number" /></th>
            <th><T pt="Data" en="Date" /></th>
            <th><T pt="Cliente" en="Customer" /></th>
            <th><T pt="Entrega" en="Delivery" /></th>
            <th><T pt="Estado" en="Status" /></th>
            <th className="is-num">Total</th>
            <th>
              <span className="sr-only"><T pt="Detalhes" en="Details" /></span>
            </th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.id}>
              <td>
                <Link href={`/admin/orders/${order.id}`} className="underline underline-offset-4">
                  {order.number}
                </Link>
              </td>
              <td>{when(order.createdAt)}</td>
              <td>
                {order.name}
                <br />
                <span className="shop-muted">{order.email}</span>
              </td>
              <td><Msg text={DELIVERY_METHOD[order.deliveryMethod]} /></td>
              <td>
                <span className={`shop-status is-${order.status}`}><Msg text={ORDER_STATUS[order.status]} /></span>
              </td>
              <td className="is-num">{euros(order.totalCents)}</td>
              <td>
                <Link href={`/admin/orders/${order.id}`} className="underline underline-offset-4 whitespace-nowrap">
                  <T pt="Ver detalhes →" en="View details →" />
                </Link>
              </td>
            </tr>
          ))}
          {orders.length === 0 && (
            <tr>
              <td colSpan={7} className="shop-muted">
                <T pt="Sem encomendas." en="No orders." />
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </>
  );
}
