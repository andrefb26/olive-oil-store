import type { Metadata } from "next";
import Link from "next/link";
import { T } from "@/components/lang-provider";

export const metadata: Metadata = {
  title: "Pagamento cancelado · Lagar de Azeite de Cossourado",
  robots: { index: false, follow: false },
};

export default function PaymentCancelledPage() {
  return (
    <div className="shop-page shop-narrow">
      <p className="shop-kicker">
        <T pt="Pagamento" en="Payment" />
      </p>
      <h1>
        <T pt="Pagamento cancelado" en="Payment cancelled" />
      </h1>
      <p className="shop-lead">
        <T
          pt="Não foi cobrado nada. O seu carrinho continua como o deixou, pode voltar a tentar quando quiser."
          en="Nothing was charged. Your cart is just as you left it, so you can try again whenever you like."
        />
      </p>
      <Link href="/checkout" className="shop-button">
        <T pt="Voltar ao checkout" en="Back to checkout" />
      </Link>
    </div>
  );
}
