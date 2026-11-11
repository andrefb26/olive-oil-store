"use strict";

// Registo dos meios de pagamento.
//
// ---------------------------------------------------------------------------
// PONTO DE EXTENSÃO
// ---------------------------------------------------------------------------
// Acrescentar um meio de pagamento é acrescentar um objeto a METODOS com:
//
//   { NOME, METODO, titulo, descricao,
//     configurado(),                  -> há chaves para isto funcionar?
//     disponivelPara(encomenda),      -> opcional; ex.: MB WAY exige nº PT
//     iniciar({ encomenda })          -> { pagamento, redirecionar } }
//
// O checkout, as vistas e os webhooks não precisam de saber quantos existem.
// Sem chaves configuradas, o método não aparece — e se nenhum estiver
// configurado, o checkout cai no fluxo "combinamos o pagamento", que é o que
// já acontecia antes de haver pagamentos em linha.
// ---------------------------------------------------------------------------

const stripe = require("./stripe");
const { multibanco, mbway } = require("./ifthenpay");
const nucleo = require("./nucleo");

// A ordem é a ordem em que aparecem no checkout. MB WAY primeiro por ser o
// mais usado em Portugal.
const METODOS = [mbway, multibanco, stripe];

function porMetodo(metodo) {
  return METODOS.find((m) => m.METODO === metodo) || null;
}

/**
 * Meios de pagamento oferecidos para uma encomenda concreta.
 *
 * `encomenda` pode ser um esboço — basta ter `telefone` — para desenhar o
 * formulário antes de a encomenda existir.
 */
function metodosDisponiveis(encomenda = {}) {
  return METODOS.filter((m) => m.configurado())
    .filter((m) => (m.disponivelPara ? m.disponivelPara(encomenda) : true))
    .map((m) => ({
      valor: m.METODO,
      titulo: m.titulo,
      descricao: m.descricao,
      fornecedor: m.NOME,
    }));
}

/**
 * Meios com chaves configuradas, INDEPENDENTEMENTE de serem elegíveis para
 * uma encomenda concreta.
 *
 * A distinção importa: "o MB WAY não está configurado nesta loja" e "o MB WAY
 * não serve para o seu número" levam a mensagens diferentes. Sem isto, um
 * cliente que escolhesse MB WAY com um número estrangeiro via a encomenda ser
 * registada com "combinamos o pagamento", em vez de lhe ser dito o que
 * corrigir.
 */
function metodosConfigurados() {
  return METODOS.filter((m) => m.configurado()).map((m) => m.METODO);
}

/** Há algum meio de pagamento em linha configurado? */
function pagamentoEmLinhaAtivo() {
  return METODOS.some((m) => m.configurado());
}

/**
 * Arranca o pagamento de uma encomenda pelo método escolhido.
 *
 * Devolve { pagamento, redirecionar }. `redirecionar` é um URL quando o
 * fornecedor aloja a página de pagamento (Stripe) e null quando as instruções
 * ficam no nosso site (MB WAY, Multibanco).
 */
async function iniciarPagamento({ encomenda, metodo, tentativa = 0 }) {
  const adaptador = porMetodo(metodo);
  if (!adaptador) throw new Error(`Meio de pagamento desconhecido: ${metodo}`);
  if (!adaptador.configurado()) throw new Error(`O meio de pagamento ${metodo} não está configurado.`);
  if (adaptador.disponivelPara && !adaptador.disponivelPara(encomenda)) {
    throw new Error(`O meio de pagamento ${metodo} não está disponível para esta encomenda.`);
  }

  return adaptador.iniciar({ encomenda, tentativa });
}

module.exports = {
  METODOS,
  porMetodo,
  metodosDisponiveis,
  metodosConfigurados,
  pagamentoEmLinhaAtivo,
  iniciarPagamento,

  // Núcleo partilhado — usado pelos webhooks de todos os fornecedores.
  marcarPago: nucleo.marcarPago,
  marcarFalhado: nucleo.marcarFalhado,
  pagamentoDoObjeto: nucleo.pagamentoDoObjeto,

  // Stripe, para o webhook e para os testes que já os importavam daqui.
  linhasParaStripe: stripe.linhasParaStripe,
  resumirMetodo: stripe.resumirMetodo,
};
