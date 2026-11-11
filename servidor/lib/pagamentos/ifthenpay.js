"use strict";

// Adaptador Ifthenpay: MB WAY e Referência Multibanco.
//
// ---------------------------------------------------------------------------
// COMO ISTO DIFERE DA STRIPE
// ---------------------------------------------------------------------------
// A Stripe leva o cliente para fora do site e devolve-o pago. Estes dois não:
//
//  • MULTIBANCO — devolve uma entidade e uma referência. O cliente paga
//    quando quiser, no homebanking ou numa caixa automática, e o dinheiro
//    pode chegar dias depois. A encomenda fica PENDENTE até ao callback.
//
//  • MB WAY — empurra um pedido para a aplicação do telemóvel. O cliente
//    confirma (ou não) em poucos minutos. Também aqui é o callback que manda.
//
// Em ambos os casos NÃO há redirecionamento: o cliente fica na nossa página
// de confirmação, com as instruções à frente.
//
// ---------------------------------------------------------------------------
// SEGURANÇA DO CALLBACK
// ---------------------------------------------------------------------------
// O Ifthenpay não assina os callbacks como a Stripe. Autentica-os com uma
// "chave anti-phishing" partilhada, que vem no próprio pedido. Isso obriga a
// três cuidados, todos implementados em rotas/webhooks/ifthenpay.js:
//   1. comparar a chave em tempo constante;
//   2. localizar o pagamento pelo requestId, não por nada que o corpo diga
//      sobre montantes;
//   3. reconfirmar o montante contra a encomenda antes de marcar como paga
//      (é o núcleo que o faz, em marcarPago).
// ---------------------------------------------------------------------------

const crypto = require("crypto");

const prisma = require("../prisma");
const config = require("../../config");
const { paraEuros } = require("../dinheiro");
const { eTelemovelPortugues } = require("../validacoes");

const NOME = "IFTHENPAY";
const TEMPO_LIMITE_MS = 20000;

/** Pedido HTTP ao Ifthenpay, com timeout e erros legíveis. */
async function pedir(caminho, corpo) {
  let resposta;
  try {
    resposta = await fetch(`${config.ifthenpay.urlBase}${caminho}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    });
  } catch (erro) {
    // Timeout ou rede em baixo. A mensagem tem de ser acionável para o
    // cliente, que está parado à espera no checkout.
    throw new Error(`Não foi possível contactar o serviço de pagamentos: ${erro.message}`);
  }

  const texto = await resposta.text();
  let dados;
  try {
    dados = texto ? JSON.parse(texto) : {};
  } catch {
    throw new Error(`Resposta inesperada do serviço de pagamentos (${resposta.status}).`);
  }

  if (!resposta.ok) {
    throw new Error(dados.Message || dados.message || `Serviço de pagamentos devolveu ${resposta.status}.`);
  }
  return dados;
}

// --- Multibanco -------------------------------------------------------------

const multibanco = {
  NOME,
  METODO: "MULTIBANCO",
  titulo: "Referência Multibanco",
  descricao: "Pague no homebanking ou numa caixa automática. A encomenda é preparada assim que o pagamento entrar.",

  configurado() {
    return Boolean(config.ifthenpay.chaveMultibanco);
  },

  async iniciar({ encomenda }) {
    const dados = await pedir("/multibanco/reference/init", {
      mbKey: config.ifthenpay.chaveMultibanco,
      orderId: encomenda.numero,
      amount: String(paraEuros(encomenda.totalCentimos).toFixed(2)),
      description: `Encomenda ${encomenda.numero}`,
      // 0 = sem validade. Uma referência sem fim de vida fica cobrável para
      // sempre, o que estraga a contabilidade e o stock.
      expiryDays: config.ifthenpay.validadeDias || undefined,
      email: encomenda.email,
    });

    const entidade = dados.Entity || dados.entity;
    const referencia = dados.Reference || dados.reference;
    if (!entidade || !referencia) {
      throw new Error("O serviço de pagamentos não devolveu uma referência Multibanco válida.");
    }

    const expiraEm = config.ifthenpay.validadeDias
      ? new Date(Date.now() + config.ifthenpay.validadeDias * 24 * 60 * 60 * 1000)
      : null;

    const pagamento = await prisma.pagamento.create({
      data: {
        encomendaId: encomenda.id,
        fornecedor: NOME,
        metodo: "MULTIBANCO",
        // O requestId é o que o callback devolve; é por ele que se localiza
        // o pagamento sem confiar no resto do corpo.
        referenciaExterna: dados.RequestId || dados.requestId || `mb-${encomenda.id}`,
        mbEntidade: String(entidade),
        mbReferencia: String(referencia),
        expiraEm,
        montanteCentimos: encomenda.totalCentimos,
        moeda: "eur",
      },
    });

    // Sem redirecionamento: as instruções ficam na nossa página.
    return { pagamento, redirecionar: null };
  },
};

// --- MB WAY -----------------------------------------------------------------

const mbway = {
  NOME,
  METODO: "MBWAY",
  titulo: "MB WAY",
  descricao: "Recebe um pedido no telemóvel e confirma na aplicação MB WAY.",

  configurado() {
    return Boolean(config.ifthenpay.chaveMbway);
  },

  /**
   * MB WAY só existe em telemóveis portugueses.
   *
   * Com o telefone ainda por escrever — que é o caso ao desenhar o formulário
   * de checkout a um visitante — assume-se que sim. Filtrar aqui esconderia o
   * método mais usado em Portugal a toda a gente que compra sem conta, já que
   * a lista é montada antes de o campo existir. Quem escrever um número
   * estrangeiro é travado na validação, com uma mensagem que o explica.
   */
  disponivelPara(encomenda) {
    if (!encomenda.telefone) return true;
    return eTelemovelPortugues(encomenda.telefone);
  },

  async iniciar({ encomenda }) {
    if (!eTelemovelPortugues(encomenda.telefone)) {
      throw new Error("O MB WAY exige um número de telemóvel português.");
    }

    const dados = await pedir("/spg/payment/mbway", {
      mbWayKey: config.ifthenpay.chaveMbway,
      orderId: encomenda.numero,
      amount: String(paraEuros(encomenda.totalCentimos).toFixed(2)),
      // O Ifthenpay espera o número nacional sem "+", com indicativo.
      mobileNumber: encomenda.telefone.replace(/^\+/, ""),
      email: encomenda.email,
      description: `Encomenda ${encomenda.numero}`,
    });

    const requestId = dados.RequestId || dados.requestId;
    if (!requestId) {
      throw new Error("O serviço de pagamentos não aceitou o pedido MB WAY.");
    }

    const pagamento = await prisma.pagamento.create({
      data: {
        encomendaId: encomenda.id,
        fornecedor: NOME,
        metodo: "MBWAY",
        referenciaExterna: requestId,
        montanteCentimos: encomenda.totalCentimos,
        moeda: "eur",
        // O pedido MB WAY caduca ao fim de poucos minutos.
        expiraEm: new Date(Date.now() + 5 * 60 * 1000),
      },
    });

    return { pagamento, redirecionar: null };
  },
};

// --- Callback ---------------------------------------------------------------

/**
 * Valida a chave anti-phishing em tempo constante.
 *
 * Uma comparação com === revelaria, pelo tempo de resposta, quantos
 * caracteres iniciais estão certos — e a chave é o único segredo que separa
 * qualquer pessoa de marcar encomendas como pagas.
 */
function chaveValida(recebida) {
  const esperada = config.ifthenpay.chaveAntiPhishing;
  if (!esperada || !recebida) return false;

  const a = Buffer.from(String(recebida));
  const b = Buffer.from(esperada);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Identificador de evento para a tabela EventoWebhook.
 *
 * O Ifthenpay não numera os callbacks, por isso sintetiza-se um id a partir
 * do que identifica univocamente o pagamento. Duas entregas do mesmo callback
 * produzem o mesmo id — que é exatamente o que a idempotência precisa.
 */
function idEvento({ requestId, referencia, valor }) {
  const semente = [requestId, referencia, valor].filter(Boolean).join("|");
  return `ifthenpay_${crypto.createHash("sha256").update(semente).digest("hex").slice(0, 32)}`;
}

module.exports = { NOME, multibanco, mbway, chaveValida, idEvento, pedir };
