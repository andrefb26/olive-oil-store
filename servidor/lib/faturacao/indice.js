"use strict";

// Emissão de faturas.
//
// ---------------------------------------------------------------------------
// ESCOLHA DO FORNECEDOR
// ---------------------------------------------------------------------------
// FATURACAO_FORNECEDOR aceita:
//   AUTO (omissão) — usa o InvoiceXpress quando estiver configurado; senão,
//                    gera o PDF local. É o que permite desenvolver sem contas.
//   INVOICEXPRESS  — obriga ao certificado. Se falhar, gera o PDF local como
//                    rede de segurança E deixa a fatura marcada como FALHADA,
//                    para que alguém a reemita.
//   LOCAL          — só PDF local. Não usar em produção (ver aviso em local.js).
//
// ---------------------------------------------------------------------------
// PORQUE É QUE ISTO NUNCA LANÇA PARA CIMA
// ---------------------------------------------------------------------------
// É chamado a partir de marcarPago(), dentro de um webhook. Um erro aqui faria
// o fornecedor de pagamentos receber 500 e repetir o evento — sem que o
// problema (uma API de faturação em baixo) se resolvesse com a repetição. A
// falha fica registada na tabela Fatura, visível no painel.

const prisma = require("../prisma");
const config = require("../../config");
const tokens = require("../tokens");
const local = require("./local");
const invoicexpress = require("./invoicexpress");

const ADAPTADORES = { INVOICEXPRESS: invoicexpress, LOCAL: local };

/** O adaptador a usar, segundo a configuração e o que está configurado. */
function escolher() {
  const pedido = config.faturacao.fornecedor;

  if (pedido === "LOCAL") return local;
  if (pedido === "INVOICEXPRESS") return invoicexpress;

  // AUTO: o certificado tem precedência sempre que puder funcionar.
  return invoicexpress.configurado() ? invoicexpress : local;
}

/**
 * Emite a fatura de uma encomenda paga e notifica o cliente.
 *
 * Idempotente: uma encomenda que já tenha fatura EMITIDA não gera outra —
 * o que importa quando um webhook chega duas vezes.
 *
 * Devolve a Fatura, ou null quando não houve nada a fazer.
 */
async function emitirParaEncomenda(encomendaBase) {
  // Recarregar com as linhas: quem chama traz normalmente só a encomenda.
  const encomenda = await prisma.encomenda.findUnique({
    where: { id: encomendaBase.id },
    include: { linhas: true },
  });
  if (!encomenda) return null;

  const jaEmitida = await prisma.fatura.findFirst({
    where: { encomendaId: encomenda.id, estado: "EMITIDA" },
  });
  if (jaEmitida) return jaEmitida;

  const { token, hash } = tokens.gerar();

  // Criar primeiro, emitir depois: se o processo morrer a meio da chamada ao
  // fornecedor, fica um registo PENDENTE visível no painel em vez de silêncio.
  const registo = await prisma.fatura.create({
    data: {
      encomendaId: encomenda.id,
      estado: "PENDENTE",
      nif: encomenda.nif,
      nome: encomenda.faturacaoNome || encomenda.nome,
      totalCentimos: encomenda.totalCentimos,
      tokenAcessoHash: hash,
    },
  });

  const adaptador = escolher();
  let resultado;
  let motivoFalha = null;

  try {
    resultado = await adaptador.emitir({ encomenda });
  } catch (erro) {
    console.error(`[faturacao] ${adaptador.NOME} falhou:`, erro.message);
    motivoFalha = erro.message;

    // Rede de segurança: o cliente pagou e tem direito a um comprovativo,
    // mesmo que o fornecedor certificado esteja em baixo.
    if (adaptador !== local) {
      try {
        resultado = await local.emitir({ encomenda });
      } catch (erroLocal) {
        console.error("[faturacao] o PDF local também falhou:", erroLocal.message);
        await prisma.fatura.update({
          where: { id: registo.id },
          data: { estado: "FALHADA", falhaMotivo: `${motivoFalha} | Local: ${erroLocal.message}` },
        });
        return null;
      }
    } else {
      await prisma.fatura.update({
        where: { id: registo.id },
        data: { estado: "FALHADA", falhaMotivo: motivoFalha },
      });
      return null;
    }
  }

  const fatura = await prisma.fatura.update({
    where: { id: registo.id },
    data: {
      // Um documento provisório emitido depois de o certificado falhar não é
      // uma emissão bem-sucedida: fica EMITIDA (o cliente tem comprovativo)
      // mas com o motivo registado, para ser reemitida.
      estado: "EMITIDA",
      fornecedor: resultado.fornecedor,
      numero: resultado.numero,
      externaId: resultado.externaId,
      urlExterna: resultado.urlExterna,
      ficheiro: resultado.ficheiro,
      falhaMotivo: motivoFalha,
      emitidaEm: new Date(),
    },
  });

  // Fora do try/catch da emissão: uma notificação falhada não pode fazer
  // parecer que a fatura não foi emitida.
  try {
    const { notificar } = require("../notificacoes/indice");
    await notificar("FATURA_EMITIDA", { encomenda, fatura, tokenFatura: token });
  } catch (erro) {
    console.error("[faturacao] falha ao notificar:", erro.message);
  }

  return fatura;
}

module.exports = { emitirParaEncomenda, escolher, ADAPTADORES };
