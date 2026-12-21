import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { T } from "@/components/lang-provider";
import { Money } from "@/components/shop/money";
import { canViewOrder } from "@/lib/server/access";
import { isDemoPayment } from "@/lib/server/payments/demo";
import { prisma } from "@/lib/server/prisma";
import { getCurrentUser } from "@/lib/server/session";
import { DEMO_MODE } from "@/lib/demo";
import { simulatePaymentAction } from "../actions";

export const metadata: Metadata = {
  title: "Pagamento simulado · Demo",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

// Stand-in for the provider's hosted payment page. Nothing here touches a real
// payment network and no card data is collected: the button just confirms.
export default async function DemoPayPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  if (!DEMO_MODE) notFound();
  const { id } = await params;
  const query = await searchParams;
  const token = query.t ?? null;

  const payment = await prisma.payment.findUnique({ where: { id }, include: { order: true } });
  if (!payment || !isDemoPayment(payment)) notFound();
  if (!canViewOrder(payment.order, token, await getCurrentUser())) notFound();

  const orderHref = token ? `/order/${payment.orderId}?t=${token}` : `/account/orders/${payment.orderId}`;
  const pending = payment.status === "PENDING";

  return (
    <div className="shop-page shop-narrow">
      <p className="shop-kicker">
        <T pt="Pagamento simulado" en="Simulated payment" />
      </p>
      <h1>{payment.order.number}</h1>
      <p className="shop-alert" style={{ marginBottom: "1.5rem" }}>
        <T
          pt="Esta é uma demonstração: nenhum dinheiro é movido e não são pedidos dados de cartão. Em produção, este passo é feito na página segura da ifthenpay (MB WAY, Multibanco ou cartão)."
          en="This is a demo: no money moves and no card details are asked for. In production this step happens on ifthenpay's secure page (MB WAY, Multibanco or card)."
        />
      </p>
      <dl className="shop-reference">
        <dt>
          <T pt="Montante" en="Amount" />
        </dt>
        <dd>
          <Money cents={payment.amountCents} />
        </dd>
        <dt>
          <T pt="Método" en="Method" />
        </dt>
        <dd>{payment.method === "CARD" ? "Visa / Mastercard" : payment.method === "MBWAY" ? "MB WAY" : "Multibanco"}</dd>
      </dl>

      {pending ? (
        <form action={simulatePaymentAction} style={{ marginTop: "1.5rem", display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          <input type="hidden" name="paymentId" value={payment.id} />
          {token && <input type="hidden" name="t" value={token} />}
          <button type="submit" className="shop-button">
            <T pt="Simular pagamento bem-sucedido" en="Simulate a successful payment" />
          </button>
          <Link href={payment.method === "CARD" ? "/checkout/cancelled" : orderHref} className="shop-button is-outline">
            <T pt={payment.method === "CARD" ? "Cancelar" : "Voltar à encomenda"} en={payment.method === "CARD" ? "Cancel" : "Back to order"} />
          </Link>
        </form>
      ) : (
        <p style={{ marginTop: "1.5rem" }}>
          <Link href={orderHref}>
            <T pt="Ver a encomenda" en="View the order" />
          </Link>
        </p>
      )}
    </div>
  );
}
