import type { Metadata } from "next";
import Link from "next/link";
import { PhoneLink } from "@/components/contact-links";
import {
  Blank,
  ExternalLink,
  LegalPage,
  type LegalSection,
} from "@/components/legal-page";
import { BUSINESS } from "@/lib/business";
import { pageMetadata, toPageMetadata } from "@/lib/page-metadata";

export const metadata: Metadata = toPageMetadata(pageMetadata.terms);

// The sales email in the legal text. It is not BUSINESS.email (the contact
// form inbox), so it stays here.
const SALES_EMAIL = "geral@lagar-demo.example";

const email = <a href={`mailto:${SALES_EMAIL}`}>{SALES_EMAIL}</a>;
const phone = (
  <PhoneLink number={BUSINESS.phones.mobile.e164}>
    {BUSINESS.phones.mobile.display}
  </PhoneLink>
);
const contactPage = (
  <Link href="/contact">https://www.lagar-demo.example/contact</Link>
);
const section1 = <a href="#terms-1">1</a>;

// The Portuguese text is the owner's legal draft (Minuta, 1 December 2026),
// word for word, except where a comment says otherwise. The English is a
// translation of it.
const SECTIONS: LegalSection[] = [
  {
    id: "terms-1",
    title: {
      pt: "1. Quem vende e como contactar",
      en: "1. Who sells and how to contact us",
    },
    pt: (
      <>
        <p>
          O Lagar de Azeite de Cossourado é a denominação do estabelecimento
          explorado por MARIA LUCILIA GONÇALVES VILA CHÃ, empresária em nome
          individual, NIF 000000000, com morada na Rua do Exemplo, 1,
          4750-000 Cossourado, Barcelos.
        </p>
        <p>
          Para questões sobre compras, entregas, devoluções ou reclamações,
          contacte {email} ou {phone} (chamada para a rede móvel nacional).
          Página de contactos: {contactPage}
        </p>
      </>
    ),
    en: (
      <>
        <p>
          Lagar de Azeite de Cossourado is the trading name of the business run
          by MARIA LUCILIA GONÇALVES VILA CHÃ, sole trader, tax number (NIF)
          000000000, with address at Rua do Exemplo, 1, 4750-000
          Cossourado, Barcelos.
        </p>
        <p>
          For questions about purchases, deliveries, returns, or complaints,
          contact {email} or {phone} (call to a Portuguese mobile network).
          Contact page: {contactPage}
        </p>
      </>
    ),
  },
  {
    id: "terms-2",
    title: {
      pt: "2. A que compras se aplicam estas condições?",
      en: "2. Which purchases do these terms apply to?",
    },
    pt: (
      <p>
        Estas condições regulam as compras de azeite para consumo particular
        efetuadas em https://www.lagar-demo.example. As marcações
        para transformação de azeitona entregue por produtores e as respetivas
        condições de prestação do serviço são tratadas diretamente com o
        lagar. A cada compra aplica-se a versão das condições apresentada na
        data da encomenda.
      </p>
    ),
    en: (
      <p>
        These terms govern purchases of olive oil for private consumption made
        at https://www.lagar-demo.example. Bookings to mill olives
        delivered by producers, and the terms of that service, are arranged
        directly with the mill. Each purchase is subject to the version of
        these terms shown on the date of the order.
      </p>
    ),
  },
  {
    id: "terms-3",
    title: {
      pt: "3. Produtos, preços e portes",
      en: "3. Products, prices and delivery costs",
    },
    pt: (
      <p>
        Cada ficha de produto identifica a categoria de azeite, a quantidade
        líquida, o formato da embalagem e a restante informação alimentar
        aplicável. Os preços são apresentados em euros e incluem os impostos
        aplicáveis. Antes de confirmar a encomenda, o cliente vê os artigos,
        as quantidades, o custo da entrega e o total a pagar.
      </p>
    ),
    en: (
      <p>
        Each product page states the category of olive oil, the net quantity,
        the type of packaging and the other food information that applies.
        Prices are in euros and include the applicable taxes. Before confirming
        the order, the customer sees the items, the quantities, the delivery
        cost and the total to pay.
      </p>
    ),
  },
  {
    id: "terms-4",
    title: { pt: "4. Como encomendar e pagar", en: "4. How to order and pay" },
    pt: (
      <>
        <p>
          Selecione os artigos e as quantidades, indique os dados necessários
          à faturação e à entrega e escolha uma das modalidades disponíveis.
          Pode rever e corrigir os dados antes de confirmar a compra com
          obrigação de pagamento. Os meios de pagamento aceites são MB WAY,
          Multibanco, Visa e Mastercard. O contrato é celebrado quando o
          cliente confirma a encomenda através do botão «Encomendar com
          obrigação de pagar» e a loja recebe essa confirmação.
        </p>
        <p>
          Enviamos para o e-mail indicado a confirmação da compra, com a
          referência da encomenda, os artigos, o total, as condições aplicáveis
          e a informação sobre livre resolução. Em caso de indisponibilidade
          posterior, contactamos o cliente e reembolsamos os montantes pagos
          pelo produto indisponível no prazo legal máximo de 30 dias a contar
          do conhecimento da indisponibilidade. Qualquer substituição depende
          do acordo do cliente.
        </p>
      </>
    ),
    en: (
      <>
        <p>
          Select the items and quantities, give the details needed for
          invoicing and delivery, and choose one of the available options. You
          can review and correct your details before you confirm the purchase
          with an obligation to pay. We accept MB WAY, Multibanco, Visa and
          Mastercard. The contract is concluded when the customer confirms the
          order with the “Order with obligation to pay” button and the shop
          receives that confirmation.
        </p>
        <p>
          We send a purchase confirmation to the email address given, with the
          order reference, the items, the total, the applicable terms and
          information about the right of withdrawal. If a product later becomes
          unavailable, we contact the customer and refund the amounts paid for
          it within the legal maximum of 30 days from when we learn it is
          unavailable. Any replacement needs the customer’s agreement.
        </p>
      </>
    ),
  },
  {
    id: "terms-5",
    title: {
      pt: "5. Onde e quando entregamos?",
      en: "5. Where and when do we deliver?",
    },
    pt: (
      <>
        <p>
          Entregamos em Portugal continental. Envios para as Regiões Autónomas
          dos Açores e da Madeira ou para outros países podem ser combinados
          diretamente com o lagar. Expedimos as encomendas até
          ao dia útil seguinte ao da confirmação do pagamento. As encomendas
          recebidas e com pagamento confirmado até às 12h00 de um dia útil
          (hora de Portugal continental) podem ser expedidas nesse mesmo dia.
          Em Portugal continental, a entrega está prevista entre o 2.º e o 3.º
          dia útil após a confirmação do pagamento. O prazo
          aplicável e os portes são apresentados antes da compra. Salvo acordo
          diferente, a entrega ocorre até 30 dias após a celebração do
          contrato. O cliente deve indicar uma morada completa e comunicar
          qualquer erro logo que o detete.
        </p>
        <p>
          O risco de perda ou dano passa para o cliente quando este ou um
          terceiro por si indicado recebe os produtos. Se o cliente contratar
          por sua iniciativa um transportador diferente dos propostos pelo
          lagar, o risco transfere-se com a entrega a esse transportador. Se o
          prazo acordado for ultrapassado, o cliente pode fixar um prazo
          adicional adequado e resolver o contrato se a entrega continuar por
          fazer. Pode resolver de imediato nos casos legalmente previstos,
          incluindo quando a data de entrega acordada era essencial.
        </p>
      </>
    ),
    en: (
      <>
        <p>
          We deliver to mainland Portugal. Shipping to the Autonomous Regions of
          the Azores and Madeira or to other countries can be arranged directly
          with the mill. We dispatch orders by the
          business day after payment is confirmed. Orders received with payment
          confirmed by 12:00 on a business day (mainland Portugal time) can be
          dispatched the same day. In mainland Portugal, delivery is expected
          between the 2nd and 3rd business day after payment is confirmed. The delivery time and delivery costs that apply are
          shown before purchase. Unless otherwise agreed, delivery takes place
          within 30 days after the contract is concluded. The customer must
          give a complete address and report any error as soon as they notice
          it.
        </p>
        <p>
          The risk of loss or damage passes to the customer when the customer,
          or a third party they name, receives the products. If the customer
          chooses to hire a carrier other than those the mill offers, the risk
          passes when the products are handed to that carrier. If the agreed
          delivery time is exceeded, the customer can set a suitable additional
          period and cancel the contract if the delivery is still not made. The
          customer can cancel at once in the cases the law provides for,
          including when the agreed delivery date was essential.
        </p>
      </>
    ),
  },
  {
    id: "terms-6",
    title: {
      pt: "6. Como desistir de uma compra?",
      en: "6. How do I withdraw from a purchase?",
    },
    // The draft says "o formulário da página seguinte" (the form on the next
    // page). On the web the form is a section below, so the text links to it.
    // The draft's "[Inserir ligação à função de livre resolução da loja e
    // testar a confirmação eletrónica de receção.]" is the /withdrawal link
    // below; its emailed receipt is covered by tests/integration/withdrawal.
    pt: (
      <>
        <p>
          Pode resolver o contrato, sem indicar motivo, nos 14 dias seguintes
          ao dia em que recebe o produto. Se uma mesma encomenda incluir vários
          bens entregues separadamente, o prazo conta-se da receção do último.
          Basta enviar, antes de o prazo terminar, uma declaração inequívoca
          por e-mail ou por carta para os contactos da secção {section1}. Pode
          usar o{" "}
          <a href="#withdrawal-form">formulário facultativo de livre resolução</a>
          . Também pode fazê-lo online, em{" "}
          <Link href="/withdrawal">Resolver o contrato aqui</Link>: enviamos de
          imediato para o seu e-mail a confirmação de receção, com a data e a
          hora.
        </p>
        <p>
          Devolva os produtos para Rua do Exemplo, 1, 4750-000 Cossourado,
          Barcelos até 14 dias depois de comunicar a decisão. Embale as
          garrafas ou garrafões de modo a evitar quebras ou fugas. Os custos
          diretos do envio de retorno ficam a cargo do cliente quando este
          tiver sido previamente informado desse encargo. O cliente responde
          apenas pela depreciação resultante de manuseamento que exceda o
          necessário para verificar a natureza, as características e o
          funcionamento do bem.
        </p>
        <p>
          Quando o contrato é integralmente resolvido, reembolsamos os
          pagamentos recebidos, incluindo a entrega normal mais económica que
          disponibilizámos. O suplemento de uma entrega mais cara escolhida
          pelo cliente fica excluído. O reembolso é feito até 14 dias após a
          comunicação, pelo meio de pagamento original, salvo acordo expresso
          em contrário e sem custos. Podemos aguardar pela receção dos bens ou
          pela prova do seu envio, consoante o que ocorrer primeiro, salvo se
          nos tivermos oferecido para os recolher.
        </p>
        <p>
          A abertura da caixa exterior de transporte, por si só, mantém o
          direito de livre resolução. Para um produto selado cuja devolução
          seja inviável por razões de saúde ou higiene, a exceção legal
          aplica-se se o selo tiver sido retirado após a entrega. Uma anomalia
          do produto pode sempre ser comunicada nos termos da secção seguinte.
        </p>
      </>
    ),
    en: (
      <>
        <p>
          You can cancel the contract, without giving a reason, within 14 days
          after the day you receive the product. If one order includes several
          goods delivered separately, the period starts when you receive the
          last one. Before the period ends, send a clear statement by email or
          by letter to the contacts in section {section1}. You can use the{" "}
          <a href="#withdrawal-form">optional withdrawal form</a>. You can
          also do it online at{" "}
          <Link href="/withdrawal">Withdraw from contract here</Link>: we
          immediately email you a receipt with the date and time.
        </p>
        <p>
          Return the products to Rua do Exemplo, 1, 4750-000 Cossourado,
          Barcelos within 14 days after you tell us your decision. Pack the
          bottles or jugs so that they do not break or leak. The customer pays
          the direct cost of the return shipment when told of this cost in
          advance. The customer is liable only for loss in value caused by
          handling beyond what is necessary to check the nature,
          characteristics and functioning of the goods.
        </p>
        <p>
          When the whole contract is cancelled, we refund the payments
          received, including the cheapest standard delivery we offered. The
          extra cost of a more expensive delivery chosen by the customer is
          excluded. We refund within 14 days after your statement, by the
          original payment method unless expressly agreed otherwise, and at no
          cost to you. We can wait until we receive the goods or proof that you
          sent them, whichever comes first, unless we offered to collect them.
        </p>
        <p>
          Opening the outer shipping box does not, by itself, remove the right
          of withdrawal. For a sealed product that cannot be returned for
          health or hygiene reasons, the legal exception applies if the seal
          was removed after delivery. You can always report a fault in the
          product under the next section.
        </p>
      </>
    ),
  },
  {
    id: "terms-7",
    title: {
      pt: "7. Garrafa partida, fuga ou produto incorreto",
      en: "7. Broken bottle, leak or wrong product",
    },
    pt: (
      <>
        <p>
          Se a caixa apresentar manchas de azeite ou danos visíveis na entrega,
          peça, se possível, que a ocorrência fique registada junto da
          transportadora. Se descobrir uma fuga ao abrir a caixa, contacte
          diretamente o lagar assim que possível. Indique o artigo afetado, a
          quantidade perdida que conseguir estimar e, se disponíveis, a
          referência da encomenda e o lote.
        </p>
        <p>
          Se puder fazê-lo em segurança, antes de limpar ou alterar a
          embalagem, fotografe o recipiente inteiro, a tampa e o anel de
          segurança, a zona da fuga e o interior da caixa. Guarde o recipiente
          afetado, a tampa e a caixa, se for seguro. Quando for necessário
          examiná-los, o lagar combina consigo a recolha sem custos. Em caso de
          vidro partido, evite manusear os fragmentos. A falta de fotografia ou
          de registo junto da transportadora não impede a apreciação da
          reclamação.
        </p>
        <p>
          Respondemos pelas faltas de conformidade nos termos do Decreto-Lei
          n.º 84/2021, de 18 de outubro. A apreciação tem em conta a natureza
          do azeite, a sua durabilidade e as condições de conservação
          indicadas. O consumidor pode exercer os direitos de reposição da
          conformidade sem encargos, redução do preço ou resolução do contrato
          nas condições legais. Se a falta se manifestar nos primeiros 30 dias
          após a entrega, pode pedir a substituição imediata ou a resolução. O
          lagar suporta os encargos necessários à resolução de uma falta de
          conformidade que lhe seja imputável.
        </p>
      </>
    ),
    en: (
      <>
        <p>
          If the box shows oil stains or visible damage on delivery, ask the
          carrier, if possible, to record the incident. If you find a leak when
          you open the box, contact the mill directly as soon as possible. Give
          the affected item, your estimate of the quantity lost and, if
          available, the order reference and the batch number.
        </p>
        <p>
          If you can do it safely, before you clean or change the packaging,
          take photos of the whole container, the cap and the safety ring, the
          area of the leak and the inside of the box. Keep the affected
          container, the cap and the box, if it is safe. When they need to be
          examined, the mill arranges a collection with you at no cost. If
          glass is broken, avoid handling the pieces. A missing photo or
          carrier record does not prevent us from assessing the complaint.
        </p>
        <p>
          We are liable for any lack of conformity under Decree-Law no.
          84/2021 of 18 October. The assessment takes into account the nature
          of olive oil, its durability and the storage conditions stated. The
          consumer can exercise the rights to have conformity restored at no
          cost, to a price reduction or to cancel the contract, under the legal
          conditions. If the lack of conformity appears within the first 30
          days after delivery, the consumer can ask for immediate replacement
          or cancellation. The mill pays the costs needed to remedy a lack of
          conformity for which it is responsible.
        </p>
      </>
    ),
  },
  {
    id: "terms-8",
    title: {
      pt: "8. Reclamações e resolução de litígios",
      en: "8. Complaints and dispute resolution",
    },
    pt: (
      <p>
        Pode contactar diretamente o lagar ou utilizar o Livro de Reclamações
        Eletrónico em{" "}
        <ExternalLink href="https://www.livroreclamacoes.pt">
          www.livroreclamacoes.pt
        </ExternalLink>
        . O consumidor pode recorrer ao CIAB — Centro de Informação, Mediação e
        Arbitragem de Consumo, cuja área de competência territorial abrange o
        concelho de Barcelos. Contactos:{" "}
        <a href="mailto:geral@ciab.pt">geral@ciab.pt</a> e{" "}
        <ExternalLink href="https://ciab.pt">https://ciab.pt</ExternalLink>.
        Pode consultar as restantes entidades competentes em{" "}
        <ExternalLink href="https://meiosral.justica.gov.pt">
          https://meiosral.justica.gov.pt
        </ExternalLink>
        . Mantém-se o direito de recorrer aos tribunais. Nos conflitos de
        consumo de reduzido valor económico, o consumidor pode optar
        expressamente pela arbitragem necessária ou mediação nos termos legais.
      </p>
    ),
    en: (
      <p>
        You can contact the mill directly or use the Electronic Complaints Book
        (Livro de Reclamações Eletrónico) at{" "}
        <ExternalLink href="https://www.livroreclamacoes.pt">
          www.livroreclamacoes.pt
        </ExternalLink>
        . The consumer can go to CIAB (Centro de Informação, Mediação e
        Arbitragem de Consumo), the consumer information, mediation and
        arbitration centre whose territory includes the municipality of
        Barcelos. Contacts: <a href="mailto:geral@ciab.pt">geral@ciab.pt</a>{" "}
        and <ExternalLink href="https://ciab.pt">https://ciab.pt</ExternalLink>
        . You can find the other competent bodies at{" "}
        <ExternalLink href="https://meiosral.justica.gov.pt">
          https://meiosral.justica.gov.pt
        </ExternalLink>
        . You keep the right to go to court. In consumer disputes of low
        economic value, the consumer can expressly choose mandatory arbitration
        or mediation under the law.
      </p>
    ),
  },
  {
    id: "withdrawal-form",
    title: {
      pt: "Formulário facultativo de livre resolução",
      en: "Optional withdrawal form",
    },
    pt: (
      <div className="legal-form">
        <p>
          Destinatária: MARIA LUCILIA GONÇALVES VILA CHÃ, Lagar de Azeite de
          Cossourado, Rua do Exemplo, 1, 4750-000 Cossourado, Barcelos.
          E-mail: {email}.
        </p>
        <p>
          Pela presente comunico/comunicamos que resolvo/resolvemos o contrato
          de compra e venda relativo aos seguintes bens:
        </p>
        <p className="legal-field">
          <Blank />
        </p>
        <p className="legal-field">
          Encomendados em <Blank /> / recebidos em <Blank />
        </p>
        <p className="legal-field">
          Nome do(s) consumidor(es): <Blank />
        </p>
        <p className="legal-field">
          Morada do(s) consumidor(es): <Blank />
        </p>
        <p className="legal-field">
          Data: <Blank />
        </p>
        <p className="legal-field">
          Assinatura(s), apenas se enviado em papel: <Blank />
        </p>
      </div>
    ),
    en: (
      <div className="legal-form">
        <p>
          To: MARIA LUCILIA GONÇALVES VILA CHÃ, Lagar de Azeite de Cossourado,
          Rua do Exemplo, 1, 4750-000 Cossourado, Barcelos. Email: {email}.
        </p>
        <p>
          I/We hereby give notice that I/we withdraw from my/our contract of
          sale of the following goods:
        </p>
        <p className="legal-field">
          <Blank />
        </p>
        <p className="legal-field">
          Ordered on <Blank /> / received on <Blank />
        </p>
        <p className="legal-field">
          Name of consumer(s): <Blank />
        </p>
        <p className="legal-field">
          Address of consumer(s): <Blank />
        </p>
        <p className="legal-field">
          Date: <Blank />
        </p>
        <p className="legal-field">
          Signature of consumer(s), only if this form is sent on paper:{" "}
          <Blank />
        </p>
      </div>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      metadata={pageMetadata.terms}
      title={{
        pt: "Termos e condições de venda",
        en: "Terms and conditions of sale",
      }}
      sections={SECTIONS}
    />
  );
}
