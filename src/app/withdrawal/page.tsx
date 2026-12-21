import type { Metadata } from "next";
import Link from "next/link";
import { T } from "@/components/lang-provider";
import { WithdrawalForm } from "./withdrawal-form";

// The withdrawal function the law requires on online shops (Directive
// 2023/2673, art. 11-A CRD): reachable from every page (footer), the terms,
// the order page and the order emails, during the whole withdrawal period.

export const metadata: Metadata = {
  title: "Livre resolução · Lagar de Azeite de Cossourado",
  description: "Resolver o contrato de uma compra no Lagar de Azeite de Cossourado.",
};

export default async function WithdrawalPage({ searchParams }: { searchParams: Promise<{ order?: string | string[] }> }) {
  const { order } = await searchParams;
  return (
    <div className="shop-page shop-narrow">
      <p className="shop-kicker">
        <T pt="Livre resolução" en="Right of withdrawal" />
      </p>
      <h1>
        <T pt="Resolver o contrato" en="Withdraw from a purchase" />
      </h1>
      <p className="shop-lead">
        <T
          pt="Pode desistir de uma compra, sem indicar motivo, nos 14 dias seguintes à receção do produto. Preencha os dados e confirme: enviamos de imediato para o seu email a confirmação, com a data e a hora em que recebemos a declaração."
          en="You can withdraw from a purchase, without giving a reason, within 14 days after you receive the product. Fill in your details and confirm: we immediately email you a confirmation with the date and time we received your statement."
        />
      </p>
      <WithdrawalForm orderNumber={typeof order === "string" ? order.slice(0, 40) : ""} />
      <p className="shop-muted">
        <T pt="Como devolver e quando reembolsamos: " en="How to return the products and when we refund: " />
        <Link href="/terms#terms-6">
          <T pt="secção 6 dos Termos e condições" en="section 6 of the Terms and conditions" />
        </Link>
        .
      </p>
    </div>
  );
}
