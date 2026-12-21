import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { T } from "@/components/lang-provider";
import { Money } from "@/components/shop/money";
import { requireUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/prisma";
import { ORDER_STATUS } from "@/lib/shop/labels";
import { AccountNav } from "../account-nav";

export const metadata: Metadata = { title: "As minhas encomendas · Lagar de Azeite de Cossourado", robots: { index: false } };

const date = { pt: new Intl.DateTimeFormat("pt-PT", { dateStyle: "medium" }), en: new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }) };

export default async function AccountOrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser("/account/orders");
  const query = await searchParams;
  const orders = await prisma.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });

  return (
    <div className="shop-page">
      <p className="shop-kicker">
        <T pt="A minha conta" en="My account" />
      </p>
      <h1>
        <T pt="Encomendas" en="Orders" />
      </h1>
      <AccountNav current="orders" isStaff={user.role !== "CUSTOMER"} />
      {query.claimed === "1" && (
        <p className="shop-alert is-success" style={{ marginBottom: "1.5rem" }}>
          <T pt="A encomenda foi associada à sua nova conta." en="The order is now linked to your new account." />
        </p>
      )}
      {orders.length === 0 ? (
        <p className="shop-muted">
          <T pt="Ainda não tem encomendas. " en="No orders yet. " />
          <Link href="/product" className="shop-next-link">
            <T pt="Ver os nossos azeites" en="See our olive oils" />
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </p>
      ) : (
        <table className="shop-table">
          <thead>
            <tr>
              <th>
                <T pt="Número" en="Number" />
              </th>
              <th>
                <T pt="Data" en="Date" />
              </th>
              <th>
                <T pt="Estado" en="Status" />
              </th>
              <th className="is-num">
                <T pt="Total" en="Total" />
              </th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td>
                  <Link href={`/account/orders/${order.id}`}>{order.number}</Link>
                </td>
                <td>
                  <T pt={date.pt.format(order.createdAt)} en={date.en.format(order.createdAt)} />
                </td>
                <td>
                  <span className={`shop-status is-${order.status}`}>
                    <T pt={ORDER_STATUS[order.status].pt} en={ORDER_STATUS[order.status].en} />
                  </span>
                </td>
                <td className="is-num">
                  <Money cents={order.totalCents} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
