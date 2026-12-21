import type { Metadata } from "next";
import { CookiePreferencesButton } from "@/components/cookie-consent";
import { T } from "@/components/lang-provider";
import {
  ExternalLink,
  LegalPage,
  type LegalSection,
} from "@/components/legal-page";
import { pageMetadata, toPageMetadata } from "@/lib/page-metadata";

export const metadata: Metadata = toPageMetadata(pageMetadata.privacy);

// The email in the legal text. It is not BUSINESS.email (the contact form
// inbox), so it stays here.
const PRIVACY_EMAIL = "geral@lagar-demo.example";

const email = <a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a>;
const cnpd = (
  <ExternalLink href="https://www.cnpd.pt">https://www.cnpd.pt</ExternalLink>
);
const metaCookies = "https://www.facebook.com/privacy/policies/cookies/";

// The Portuguese text is the owner's legal draft (Minuta, 1 December 2026).
// The draft's bracketed notes are filled in from what the site does today:
// the services it calls, what it stores in the browser, and the cookie
// banner (cookie-consent.tsx). Keep those parts true when the site changes.
// The English is a translation.
const SECTIONS: LegalSection[] = [
  {
    id: "privacy-controller",
    title: {
      pt: "Quem é responsável pelos seus dados?",
      en: "Who is responsible for your data?",
    },
    pt: (
      <p>
        MARIA EXEMPLO DA SILVA, empresária em nome individual, explora
        o Lagar do Vale Verde e é responsável pelo tratamento dos
        dados descritos nesta política. NIF 000000000. Morada: Rua do Exemplo, 1, 0000-000 Vale Verde, Vila Exemplo. Para questões sobre os
        seus dados ou para exercer os seus direitos, escreva para {email} ou
        para esta morada.
      </p>
    ),
    en: (
      <p>
        MARIA EXEMPLO DA SILVA, sole trader, runs Lagar do Vale Verde and is the controller of the data described in this policy.
        Tax number (NIF) 000000000. Address: Rua do Exemplo, 1, 0000-000
        Vale Verde, Vila Exemplo. For questions about your data, or to exercise your
        rights, write to {email} or to this address.
      </p>
    ),
  },
  {
    id: "privacy-purchases",
    title: { pt: "Quando compra azeite", en: "When you buy olive oil" },
    pt: (
      <>
        <p>
          Usamos o nome, os contactos, as moradas de faturação e entrega, os
          artigos encomendados e a referência e o estado do pagamento para
          aceitar e executar a encomenda, organizar a entrega e prestar apoio
          após a compra. O fundamento é a execução do contrato ou a realização
          de diligências pré-contratuais a seu pedido. Sem os dados necessários
          para identificar, contactar ou entregar ao destinatário, poderá ser
          impossível concluir a encomenda. Os campos obrigatórios são
          identificados no momento da recolha.
        </p>
        <p>
          Usamos os elementos fiscalmente necessários, incluindo o NIF quando
          aplicável, para emitir faturas e cumprir obrigações contabilísticas e
          fiscais. Conservamos a documentação fiscal, em regra, durante 10 anos,
          sem prejuízo de prazo especial previsto na lei. Para prestar apoio
          pós-venda e tratar reclamações, conservamos a referência da encomenda,
          os artigos adquiridos e o registo da entrega até três anos após a
          entrega. Eliminamos os dados meramente logísticos logo que deixem de
          ser necessários. Quando exista um litígio, conservamos os elementos
          necessários à defesa dos nossos direitos pelo tempo necessário à sua
          resolução, com fundamento nesse interesse legítimo.
        </p>
      </>
    ),
    en: (
      <>
        <p>
          We use your name, contact details, billing and delivery addresses, the
          items ordered, and the payment reference and status to accept and
          fulfil the order, arrange delivery and give support after the
          purchase. The legal basis is the performance of the contract, or steps
          taken at your request before the contract. Without the data needed to
          identify or contact you, or to deliver to the recipient, we may be
          unable to complete the order. Required fields are marked when we
          collect the data.
        </p>
        <p>
          We use the data needed for tax purposes, including the tax number
          (NIF) where applicable, to issue invoices and meet accounting and tax
          obligations. As a rule, we keep tax records for 10 years, unless the
          law sets a special period. To give after-sales support and handle
          complaints, we keep the order reference, the items bought and the
          delivery record for up to three years after delivery. We delete purely
          logistical data as soon as we no longer need it. If there is a
          dispute, we keep the data needed to defend our rights for as long as
          it takes to resolve it, on the basis of that legitimate interest.
        </p>
      </>
    ),
  },
  {
    id: "privacy-account",
    title: { pt: "A sua conta", en: "Your account" },
    pt: (
      <>
        <p>
          Pode criar uma conta no site ou, ao fazer uma encomenda sem sessão
          iniciada, criamos uma com o e-mail da encomenda, para lhe mostrar as
          suas encomendas num só sítio. A conta só fica ativa depois de abrir o
          link que enviamos para esse e-mail. Guardamos o nome, o e-mail, a
          palavra-passe (apenas numa forma cifrada que não permite lê-la) e, se
          os indicar, o telemóvel, a morada e o NIF, para preencher as próximas
          compras e mostrar o histórico das suas encomendas. O fundamento é o
          contrato de compra e de utilização da conta. Para manter a sessão
          iniciada usamos um cookie estritamente necessário.
        </p>
        <p>
          Conservamos a conta enquanto a mantiver. Pode pedir para a encerrar a
          qualquer momento, escrevendo para {email}: desativamos o acesso e
          apagamos os dados do perfil no prazo de 30 dias. As encomendas feitas
          seguem os prazos indicados em «Quando compra azeite». Uma conta
          criada no site cujo e-mail não seja confirmado, e sem encomendas, é
          apagada ao fim de 30 dias.
        </p>
      </>
    ),
    en: (
      <>
        <p>
          You can create an account on the website or, when you order without
          being signed in, we make one with the order&rsquo;s email address, so
          you can see your orders in one place. The account only works once you
          open the link we send to that address. We keep your name, email
          address, password (only in an encrypted form that cannot be read)
          and, if you give them, your mobile number, address and tax number
          (NIF), to fill in your next purchases and show your order history.
          The legal basis is the contract of sale and for using the account. A
          strictly necessary cookie keeps you signed in.
        </p>
        <p>
          We keep the account for as long as you keep it. You can ask us to
          close it at any time by writing to {email}: we disable access and
          delete the profile data within 30 days. Orders you placed follow the
          periods given under &ldquo;When you buy olive oil&rdquo;. An account
          created on the website whose email is never confirmed, and with no
          orders, is deleted after 30 days.
        </p>
      </>
    ),
  },
  {
    id: "privacy-enquiries",
    title: {
      pt: "Quando pede informações ou marca uma moagem",
      en: "When you ask for information or book a milling",
    },
    pt: (
      <p>
        Quando nos contacta, usamos os dados de contacto e o teor da mensagem
        para responder. Se pedir uma marcação para transformar a sua azeitona,
        usamos o nome, o telefone e os dados da marcação para combinar a entrega
        e avisar quando o azeite estiver disponível para levantamento. O
        fundamento é a preparação ou execução do serviço pedido. Nos pedidos
        gerais de informação, eliminamos a correspondência até seis meses após a
        última resposta. Nas marcações de moagem, eliminamos a lista de
        contactos e marcações até três meses após o encerramento da respetiva
        campanha. Se houver um levantamento, pagamento ou reclamação pendente,
        conservamos apenas os elementos necessários até à sua resolução. Os
        documentos fiscais seguem o prazo de arquivo indicado acima.
      </p>
    ),
    en: (
      <p>
        When you contact us, we use your contact details and the content of your
        message to reply. If you book the milling of your olives, we use your
        name, phone number and the booking details to arrange the delivery of
        the olives and to tell you when the oil is ready for collection. The
        legal basis is the preparation or performance of the service you asked
        for. For general requests for information, we delete the correspondence
        within six months after our last reply. For milling bookings, we delete
        the list of contacts and bookings within three months after the end of
        that season. If a collection, payment or complaint is pending, we keep
        only the data needed until it is resolved. Tax documents follow the
        retention period stated above.
      </p>
    ),
  },
  {
    id: "privacy-news",
    title: {
      pt: "Comunicações sobre a campanha",
      en: "News about the season",
    },
    pt: (
      <>
        <p>
          Se subscrever as novidades do lagar, como o anúncio da chegada do
          azeite novo, usamos o seu e-mail ou número de telemóvel para enviar
          mensagens pelos canais que escolher. A subscrição é facultativa e
          depende do seu consentimento. Pode cancelá-la gratuitamente a qualquer
          momento pelo meio indicado em cada mensagem ou escrevendo para {email}
          . Retiramos o contacto da lista do respetivo canal após o cancelamento
          ou ao fim de 24 meses desde a adesão ou a última renovação expressa do
          consentimento. O simples envio de mensagens não reinicia esse prazo.
        </p>
        <p>
          Conservamos o registo mínimo necessário para demonstrar a autorização
          recebida e respeitar os pedidos de cancelamento. Os avisos de entrega
          ou levantamento integram o serviço pedido.
        </p>
      </>
    ),
    en: (
      <>
        <p>
          If you subscribe to news from the mill, such as the announcement that
          the new oil has arrived, we use your email address or mobile number to
          send messages through the channels you choose. Subscribing is optional
          and depends on your consent. You can cancel at any time, free of
          charge, by the method shown in each message or by writing to {email}.
          We remove your contact from the list for that channel after you
          cancel, or 24 months after you joined or last expressly renewed your
          consent. Sending messages does not restart this period.
        </p>
        <p>
          We keep the minimum record needed to show the consent we received and
          to respect cancellation requests. Delivery and collection notices are
          part of the service you asked for.
        </p>
      </>
    ),
  },
  {
    id: "privacy-recipients",
    title: {
      pt: "Quem pode receber os dados?",
      en: "Who can receive the data?",
    },
    // The contact form goes through FormSubmit to BUSINESS.email (Gmail).
    // TODO(owner): FormSubmit publishes no data location or processing
    // agreement (formsubmit.co was down on 6 December 2026). State its
    // transfers here once known, or move the form to a provider in the
    // European Economic Area.
    // TO CONFIRM before launch: Resend's legal entity and transfer basis
    // (DPA at resend.com/legal/dpa), and Cloudflare's current DPF status.
    pt: (
      <>
        <p>
          O site está alojado na Cloudflare. Os e-mails de encomendas e de conta
          (confirmações, recuperação de password) são enviados pela Resend. Recorremos à IfThenPay para processar
          pagamentos e ao fornecedor de faturação para a faturação. Os CTT, que fazem
          a entrega, recebem o nome do destinatário,
          a morada e os contactos necessários à entrega. Utilizamos um serviço
          de correio eletrónico com domínio próprio, alojado pelo registador de domínios,
          para receber e enviar mensagens. Cada prestador recebe apenas os dados
          necessários à sua função. Facultamos às autoridades os dados que a lei
          nos obrigue a transmitir.
        </p>
        <p>
          O site também usa estes serviços. O formulário de contacto envia o
          nome, o e-mail e a mensagem através do serviço FormSubmit para a nossa
          caixa de correio no Gmail, da Google Ireland Limited. O mapa do site é
          carregado a partir da OpenFreeMap, gerida pela Hyperknot Software
          Kft., na Hungria, que recebe o endereço IP do visitante para enviar o
          mapa. A Cloudflare mede as visitas ao site de forma agregada e sem
          cookies e, nos formulários de entrada, registo, recuperação de password
          e contacto, verifica com o serviço Turnstile que o pedido vem de uma
          pessoa, a partir de dados técnicos do navegador e do endereço IP. Se aceitar os cookies opcionais, as publicações do Facebook e
          do Instagram na página do produto são carregadas pela Meta Platforms
          Ireland Limited, que trata os dados dessa visita nos termos da sua
          própria política de privacidade.
        </p>
        <p>
          A Cloudflare, Inc. e a Resend (Plus Five Five, Inc.) têm sede nos
          Estados Unidos. As transferências de dados para a Cloudflare baseiam-se na sua certificação no Quadro de Privacidade
          de Dados UE-EUA, reconhecido por decisão de adequação da Comissão
          Europeia, e nas cláusulas contratuais-tipo do seu acordo de tratamento
          de dados; as transferências para a Resend, nas cláusulas contratuais-tipo
          do seu acordo de tratamento de dados. A Meta e a Google podem transferir dados para os Estados
          Unidos ao abrigo do mesmo quadro. O registador de domínios, a IfThenPay, o
          fornecedor de faturação, os CTT e a OpenFreeMap têm sede no Espaço Económico
          Europeu. Pode pedir
          uma cópia das garantias aplicáveis através do contacto indicado no
          início da política.
        </p>
      </>
    ),
    en: (
      <>
        <p>
          The website is hosted by Cloudflare. Order and account emails
          (confirmations, password recovery) are sent by Resend. We use IfThenPay to process payments
          and the invoicing provider for invoicing. CTT, which delivers the order,
          receives the recipient’s name, address and the contact details needed
          for delivery. We use an email service on our own domain, hosted by
          the domain registrar, to receive and send messages. Each provider receives only
          the data it needs for its role. We give the authorities the data the
          law requires us to give.
        </p>
        <p>
          The website also uses these services. The contact form sends your
          name, email address and message through the FormSubmit service to our
          Gmail inbox, provided by Google Ireland Limited. The map on the
          website loads from OpenFreeMap, run by Hyperknot Software Kft. in
          Hungary, which receives the visitor’s IP address to send the map.
          Cloudflare counts visits to the website in aggregate, without cookies.
          On the sign-in, registration, password recovery and contact forms, its
          Turnstile service checks that the request comes from a person, using
          technical data from the browser and the IP address. If
          you accept optional cookies, the Facebook and Instagram posts on the
          product page are loaded by Meta Platforms Ireland Limited, which
          processes the data of that visit under its own privacy policy.
        </p>
        <p>
          Cloudflare, Inc. and Resend (Plus Five Five, Inc.) are based in the
          United States. Transfers of data to Cloudflare rely on its certification under the EU-U.S. Data Privacy Framework,
          which the European Commission recognises in an adequacy decision, and
          on the standard contractual clauses in its data processing agreement;
          transfers to Resend rely on the standard contractual clauses in its
          data processing agreement. Meta and Google can transfer data to the United States under the same
          framework. The domain registrar, IfThenPay, the invoicing provider, CTT and
          OpenFreeMap are based in the European Economic Area. You can ask for a copy of the applicable
          safeguards through the contact given at the start of this policy.
        </p>
      </>
    ),
  },
  {
    id: "privacy-cookies",
    title: { pt: "Cookies e preferências", en: "Cookies and preferences" },
    // The draft said "cookies opcionais, por exemplo para medir visitas". The
    // site measures visits without cookies, so the example is left out.
    pt: (
      <p>
        Os cookies estritamente necessários permitem realizar operações pedidas
        pelo visitante, como manter os artigos no carrinho. Este site guarda no
        seu navegador a língua que escolher (lagar-lang) e a sua escolha sobre
        cookies (lagar-cookie-consent). Estes dados ficam no seu navegador até
        os apagar. A Cloudflare mede as visitas sem cookies. Os únicos cookies
        opcionais são os da Meta, que o Facebook e o Instagram podem guardar
        quando carregam as publicações na página do produto. A finalidade e a
        duração desses cookies constam da{" "}
        <ExternalLink href={metaCookies}>
          política de cookies da Meta
        </ExternalLink>
        . Quando usamos cookies opcionais, só os ativamos após a sua
        autorização. Pode aceitá-los, recusá-los ou alterar a sua escolha em{" "}
        <CookiePreferencesButton>
          Preferências de cookies
        </CookiePreferencesButton>
        . A recusa dos opcionais permite continuar a comprar.
      </p>
    ),
    en: (
      <p>
        Strictly necessary cookies let us carry out operations the visitor asks
        for, such as keeping items in the cart. This website stores in your
        browser the language you choose (lagar-lang) and your cookie choice
        (lagar-cookie-consent). This data stays in your browser until you delete
        it. Cloudflare counts visits without cookies. The only optional cookies are
        Meta’s, which Facebook and Instagram can store when they load the posts
        on the product page.{" "}
        <ExternalLink href={metaCookies}>Meta’s cookie policy</ExternalLink>{" "}
        gives the purpose and duration of these cookies. When we use optional
        cookies, we turn them on only after you agree. You can accept them,
        refuse them or change your choice in{" "}
        <CookiePreferencesButton>Cookie preferences</CookiePreferencesButton>.
        If you refuse the optional cookies, you can still shop.
      </p>
    ),
  },
  {
    id: "privacy-rights",
    title: {
      pt: "Que direitos pode exercer?",
      en: "What rights can you exercise?",
    },
    pt: (
      <>
        <p>
          Pode pedir acesso aos seus dados, a sua retificação ou apagamento e a
          limitação do tratamento. Nos casos previstos na lei, pode pedir a
          portabilidade dos dados tratados por meios automatizados com base no
          consentimento ou num contrato. Pode opor-se, por motivos relacionados
          com a sua situação particular, a tratamentos baseados em interesses
          legítimos, e opor-se a qualquer momento à utilização dos seus dados
          para marketing direto. Quando o tratamento depende do consentimento,
          pode retirá-lo com a mesma facilidade com que o deu.
        </p>
        <p>
          Envie o pedido para o contacto indicado no início da política. Se
          houver dúvidas razoáveis sobre a identidade de quem pede, poderemos
          solicitar os elementos adicionais necessários para a confirmar.
          Respondemos, em regra, no prazo de um mês. Se a complexidade ou o
          número de pedidos justificar prorrogação, informaremos no primeiro
          mês, indicando o motivo. Pode também apresentar reclamação à Comissão
          Nacional de Proteção de Dados em {cnpd}.
        </p>
        <p>
          Não tomamos decisões exclusivamente automatizadas que produzam efeitos
          jurídicos sobre si ou que o afetem de forma significativa de modo
          semelhante.
        </p>
      </>
    ),
    en: (
      <>
        <p>
          You can ask for access to your data, its correction or deletion, and
          restriction of processing. In the cases the law provides for, you can
          ask for portability of data processed by automated means on the basis
          of consent or a contract. You can object, on grounds relating to your
          particular situation, to processing based on legitimate interests, and
          you can object at any time to the use of your data for direct
          marketing. When processing depends on your consent, you can withdraw
          it as easily as you gave it.
        </p>
        <p>
          Send your request to the contact given at the start of this policy. If
          we have reasonable doubts about the identity of the person making the
          request, we may ask for the extra information needed to confirm it. As
          a rule, we reply within one month. If the complexity or number of
          requests justifies an extension, we tell you within the first month
          and give the reason. You can also complain to the Portuguese data
          protection authority (Comissão Nacional de Proteção de Dados) at{" "}
          {cnpd}.
        </p>
        <p>
          We do not make decisions based solely on automated processing that
          have legal effects on you or affect you in a similarly significant
          way.
        </p>
      </>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      metadata={pageMetadata.privacy}
      title={{ pt: "Política de privacidade", en: "Privacy policy" }}
      sections={SECTIONS}
    >
      <p className="legal-date">
        <T
          pt="Data de entrada em vigor: 6 de dezembro de 2026."
          en="Effective date: 6 December 2026."
        />
      </p>
    </LegalPage>
  );
}
