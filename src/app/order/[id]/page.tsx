import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderView } from "@/components/shop/order-view";
import { loadOrderForViewer } from "@/lib/server/orders";
import { onlinePaymentsEnabled } from "@/lib/server/payments";
import { getCurrentUser } from "@/lib/server/session";

export const metadata: Metadata = {
  title: "Encomenda · Lagar de Azeite de Cossourado",
  robots: { index: false, follow: false },
  // The URL carries an access token; never send it to another site.
  referrer: "no-referrer",
};

export default async function GuestOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const data = await loadOrderForViewer(id, query.t ?? null, await getCurrentUser());
  // Same answer for "does not exist" and "not yours": no probing for real ids.
  if (!data) notFound();

  return (
    <OrderView
      {...data}
      linkToken={data.token}
      isNew={query.new === "1"}
      returnedFromPayment={query.paid === "1"}
      onlinePayments={onlinePaymentsEnabled()}
    />
  );
}
