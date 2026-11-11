"use strict";

// Adaptador Stripe: pagamento por cartão, através do Checkout alojado.
//
// O cartão nunca chega a este servidor — o cliente introduz os dados numa
// página da Stripe. É isso que mantém o site fora do âmbito mais pesado do
// PCI-DSS.

const prisma = require("../prisma");
const config = require("../../config");
const stripe = require("../stripe");

const NOME = "STRIPE";
const METODO = "CARTAO";

function configurado() {
  return config.stripeAtivo;
}

/** Linhas da encomenda + portes, no formato de line_items da Stripe. */
function linhasParaStripe(encomenda) {
  const itens = encomenda.linhas.map((linha) => ({
    quantity: linha.quantidade,
    price_data: {
      currency: config.stripe.moeda,
      unit_amount: linha.precoUnitarioCentimos,
      product_data: { name: `${linha.nomeProduto} · ${linha.volume}` },
    },
  }));

  if (encomenda.custoEnvioCentimos > 0) {
    itens.push({
      quantity: 1,
      price_data: {
        currency: config.stripe.moeda,
        unit_amount: encomenda.custoEnvioCentimos,
        product_data: { name: "Portes de envio" },
      },
    });
  }

  return itens;
}

/**
 * Cria uma sessão de Checkout e devolve para onde redirecionar.
 * `tentativa` distingue as chaves de idempotência quando o cliente volta a
 * tentar pagar a mesma encomenda.
 */
async function iniciar({ encomenda, tentativa = 0 }) {
  const sessao = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      line_items: linhasParaStripe(encomenda),
      client_reference_id: encomenda.id,
      customer_email: encomenda.email,
      metadata: { encomendaId: encomenda.id, numero: encomenda.numero },
      // A metadata da sessão NÃO é propagada para o PaymentIntent — tem de
      // ser repetida aqui. Sem isto, os eventos `payment_intent.*` chegam sem
      // forma de descobrir a que encomenda pertencem: quando o
      // `payment_intent.succeeded` se antecipa ao `checkout.session.completed`
      // (acontece), o `stripePaymentIntentId` ainda não está gravado e a
      // procura falhava pelos dois lados.
      payment_intent_data: {
        metadata: { encomendaId: encomenda.id, numero: encomenda.numero },
      },
      locale: "pt",
      // {CHECKOUT_SESSION_ID} é um marcador literal da Stripe — não interpolar.
      success_url: `${config.urlApp}/checkout/sucesso?sessao={CHECKOUT_SESSION_ID}`,
      cancel_url: `${config.urlApp}/checkout/cancelado?encomenda=${encomenda.id}`,
    },
    // Um duplo clique no botão não cria duas sessões nem duas cobranças.
    { idempotencyKey: `encomenda-${encomenda.id}-${tentativa}` }
  );

  const pagamento = await prisma.pagamento.create({
    data: {
      encomendaId: encomenda.id,
      fornecedor: NOME,
      metodo: METODO,
      stripeSessionId: sessao.id,
      montanteCentimos: encomenda.totalCentimos,
      moeda: config.stripe.moeda,
    },
  });

  // `redirecionar` diz ao checkout para sair do site; os métodos do Ifthenpay
  // devolvem `redirecionar: null` e ficam na nossa página de confirmação.
  return { pagamento, redirecionar: sessao.url };
}

/**
 * Resumo legível do meio de pagamento. Só metadados — nunca o número.
 *
 * Aceita um Charge ou um PaymentIntent porque os dois chegam-nos por caminhos
 * diferentes (o evento `charge.*` traz um, o `payment_intent.*` traz o outro).
 *
 * O PaymentIntent deixou de trazer `charges.data[]` nas versões de API a
 * partir de 2022-08: passou a `latest_charge`, que vem como *string* (o id)
 * salvo se for pedida a expansão. Ler o array extinto com `?.` devolvia
 * sempre null sem nunca dar erro — é por isso que o campo ficou vazio durante
 * todo este tempo. Daí aceitar-se aqui só o que existe mesmo.
 */
function resumirMetodo(objeto) {
  const cobranca =
    // Um Charge traz os detalhes à cabeça.
    objeto?.payment_method_details
      ? objeto
      // Um PaymentIntent só os traz com `latest_charge` expandido; quando vem
      // como string não há nada a extrair e devolvemos null.
      : typeof objeto?.latest_charge === "object" && objeto.latest_charge
        ? objeto.latest_charge
        : null;

  const cartao = cobranca?.payment_method_details?.card;
  if (!cartao) return null;
  return `${cartao.brand} ****${cartao.last4}`;
}

module.exports = {
  NOME,
  METODO,
  configurado,
  iniciar,
  linhasParaStripe,
  resumirMetodo,
  titulo: "Cartão de crédito ou débito",
  descricao: "Visa, Mastercard e American Express. Pagamento imediato e seguro.",
};
