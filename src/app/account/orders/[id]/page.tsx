import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderView } from "@/components/shop/order-view";
import { requireUser } from "@/lib/server/auth";
import { loadOrderForViewer } from "@/lib/server/orders";
import { onlinePaymentsEnabled } from "@/lib/server/payments";

export const metadata: Metadata = { title: "Encomenda · Lagar de Azeite de Cossourado", robots: { index: false } };

export default async function AccountOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const user = await requireUser(`/account/orders/${id}`);
  const data = await loadOrderForViewer(id, null, user);
  // Filtered by owner: a customer never sees someone else's order by id.
  if (!data || data.order.userId !== user.id) notFound();

  return (
    <OrderView
      {...data}
      linkToken={null}
      isNew={query.new === "1"}
      returnedFromPayment={query.paid === "1"}
      onlinePayments={onlinePaymentsEnabled()}
      backLink={{ href: "/account/orders", label: { pt: "As minhas encomendas", en: "My orders" } }}
    />
  );
}
