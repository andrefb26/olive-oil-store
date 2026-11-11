"use strict";

// O que é comum a todos os fornecedores de pagamento.
//
// Duas invariantes que não podem ser quebradas, seja qual for o fornecedor:
//
//  1. As linhas cobradas são reconstruídas a partir da ENCOMENDA GRAVADA —
//     nunca do carrinho nem do formulário. O fornecedor cobra exatamente o
//     que ficou na base de dados; não é ele a fonte de verdade dos preços.
//
//  2. O estado PAGA só é escrito a partir de um webhook autenticado, e só
//     depois de confirmar que o montante recebido bate certo com o total da
//     encomenda.

const prisma = require("../prisma");
const { notificar } = require("../notificacoes/indice");

/**
 * Marca um pagamento como pago e a encomenda como PAGA.
 * Recusa-se a fazê-lo se o montante recebido não bater certo com o total.
 */
async function marcarPago({ pagamento, intentId, montanteRecebido, metodoResumo }) {
  const encomenda = await prisma.encomenda.findUnique({ where: { id: pagamento.encomendaId } });
  if (!encomenda) return { ok: false, motivo: "Encomenda inexistente." };

  if (Number.isInteger(montanteRecebido) && montanteRecebido !== encomenda.totalCentimos) {
    // Barato de verificar e apanha tanto um bug nosso como manipulação.
    await prisma.pagamento.update({
      where: { id: pagamento.id },
      data: {
        estado: "FALHADO",
        falhaMotivo: `Montante divergente: recebido ${montanteRecebido}, esperado ${encomenda.totalCentimos}.`,
      },
    });
    return { ok: false, motivo: "Montante divergente." };
  }

  // Já estava paga: um webhook repetido não deve disparar tudo outra vez. A
  // idempotência das notificações já protegia disto, mas sair já aqui evita
  // reescrever o estado e voltar a emitir fatura.
  if (pagamento.estado === "PAGO" && encomenda.estado !== "PENDENTE") {
    return { ok: true, repetido: true };
  }

  await prisma.$transaction([
    prisma.pagamento.update({
      where: { id: pagamento.id },
      data: {
        estado: "PAGO",
        pagoEm: new Date(),
        stripePaymentIntentId: intentId || pagamento.stripePaymentIntentId,
        metodoResumo: metodoResumo || pagamento.metodoResumo,
      },
    }),
    prisma.encomenda.update({ where: { id: encomenda.id }, data: { estado: "PAGA" } }),
  ]);

  const atualizada = { ...encomenda, estado: "PAGA" };

  // Nenhum destes passos pode desfazer o pagamento — ambos engolem as suas
  // próprias falhas e registam-nas.
  await notificar("PAGAMENTO_CONFIRMADO", { encomenda: atualizada });
  await emitirFaturaEmSegundoPlano(atualizada);

  return { ok: true };
}

/**
 * Emite a fatura e avisa o cliente.
 *
 * Carregado aqui dentro (e não no topo) para quebrar o ciclo de dependências
 * faturacao -> pagamentos -> faturacao, e para que uma configuração de
 * faturação partida não impeça o módulo de pagamentos sequer de carregar.
 */
async function emitirFaturaEmSegundoPlano(encomenda) {
  try {
    const { emitirParaEncomenda } = require("../faturacao/indice");
    await emitirParaEncomenda(encomenda);
  } catch (erro) {
    console.error("[pagamentos] falha ao emitir fatura:", erro.message);
  }
}

/** Encontra o pagamento a que um objeto de um fornecedor se refere. */
async function pagamentoDoObjeto({ sessionId, intentId, referenciaExterna, encomendaId }) {
  if (sessionId) {
    const porSessao = await prisma.pagamento.findUnique({ where: { stripeSessionId: sessionId } });
    if (porSessao) return porSessao;
  }
  if (intentId) {
    const porIntent = await prisma.pagamento.findUnique({ where: { stripePaymentIntentId: intentId } });
    if (porIntent) return porIntent;
  }
  if (referenciaExterna) {
    const porReferencia = await prisma.pagamento.findUnique({ where: { referenciaExterna } });
    if (porReferencia) return porReferencia;
  }
  if (encomendaId) {
    return prisma.pagamento.findFirst({ where: { encomendaId }, orderBy: { criadoEm: "desc" } });
  }
  return null;
}

/** Marca um pagamento (e a encomenda) como falhado. */
async function marcarFalhado(pagamento, motivo) {
  await prisma.$transaction([
    prisma.pagamento.update({
      where: { id: pagamento.id },
      // Só a mensagem legível — nunca o objeto do erro do fornecedor.
      data: { estado: "FALHADO", falhaMotivo: motivo || "Pagamento recusado." },
    }),
    prisma.encomenda.update({ where: { id: pagamento.encomendaId }, data: { estado: "FALHADA" } }),
  ]);
}

module.exports = { marcarPago, marcarFalhado, pagamentoDoObjeto };
