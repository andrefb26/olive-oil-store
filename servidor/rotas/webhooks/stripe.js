"use strict";

// Webhook da Stripe. É a ÚNICA origem autorizada do estado PAGA.
//
// Montagem (ver servidor/index.js): este router é montado antes de tudo, com
// express.raw. Tem de vir antes de
//   • express.json()      — destruiria o corpo cru necessário à assinatura;
//   • cookieParser()      — a Stripe não envia cookies;
//   • carregarUtilizador  — uma consulta à base de dados por webhook, a troco
//                           de nada;
//   • csrf                — é global e lê req.body?._csrf; com um Buffer isso
//                           é undefined e TODOS os webhooks levariam 403.
// Montá-lo primeiro isenta-o também do limitador de pedidos (a Stripe repete
// com insistência, e um 429 perderia um pagamento em silêncio) e da recusa a
// não-GET do middleware de HTTPS.

const express = require("express");
// A verificação de assinatura é estática e não precisa de chave de API — só do
// segredo do webhook. Isso permite receber e verificar eventos sem ter o
// cliente Stripe configurado (é assim que a suite de testes os exercita).
const { webhooks } = require("stripe");

const prisma = require("../../lib/prisma");
const config = require("../../config");
const { marcarPago, marcarFalhado, resumirMetodo, pagamentoDoObjeto } = require("../../lib/pagamentos");
const { registarAuditoria } = require("../../lib/auditoria");

const router = express.Router();

router.post("/", async (req, res) => {
  if (!config.stripe.segredoWebhook) {
    return res.status(503).json({ erro: "Webhook de pagamentos não configurado." });
  }

  const assinatura = req.get("stripe-signature");
  let evento;

  try {
    // req.body é o Buffer cru. Nunca fazer JSON.parse antes de verificar.
    evento = webhooks.constructEvent(req.body, assinatura, config.stripe.segredoWebhook);
  } catch (erro) {
    // Só a mensagem: o corpo do evento não vai para os logs.
    console.error("[stripe] assinatura inválida:", erro.message);
    return res.status(400).json({ erro: "Assinatura inválida." });
  }

  // Idempotência. A Stripe reenvia eventos por desenho; a chave primária ser o
  // próprio evt_… torna isto um create que falha com P2002 na repetição.
  try {
    await prisma.eventoWebhook.create({ data: { id: evento.id, fornecedor: "STRIPE", tipo: evento.type } });
  } catch (erro) {
    if (erro.code === "P2002") return res.json({ recebido: true, repetido: true });
    throw erro;
  }

  try {
    await tratar(evento, req);
  } catch (erro) {
    console.error("[stripe] falha a tratar", evento.type, "-", erro.message);
    // 500 faz a Stripe repetir — o que é o que queremos quando falhámos nós.
    return res.status(500).json({ erro: "Falha a processar." });
  }

  // Responder depressa: a Stripe desiste ao fim de ~20 s e repete.
  res.json({ recebido: true });
});

async function tratar(evento, req) {
  const objeto = evento.data.object;

  switch (evento.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const pagamento = await pagamentoDoObjeto({
        sessionId: objeto.id,
        encomendaId: objeto.client_reference_id || objeto.metadata?.encomendaId,
      });
      if (!pagamento) return;

      if (typeof objeto.payment_intent === "string") {
        await prisma.pagamento.update({
          where: { id: pagamento.id },
          data: { stripePaymentIntentId: objeto.payment_intent },
        });
      }

      // Um Multibanco ou outro método assíncrono conclui a sessão sem o
      // dinheiro ter chegado. Nesse caso espera-se pelo payment_intent.
      if (objeto.payment_status !== "paid") return;

      await marcarPago({
        pagamento,
        intentId: typeof objeto.payment_intent === "string" ? objeto.payment_intent : null,
        montanteRecebido: objeto.amount_total,
      });
      return;
    }

    case "payment_intent.succeeded": {
      const pagamento = await pagamentoDoObjeto({
        intentId: objeto.id,
        encomendaId: objeto.metadata?.encomendaId,
      });
      if (!pagamento) return;

      await marcarPago({
        pagamento,
        intentId: objeto.id,
        montanteRecebido: objeto.amount_received,
        metodoResumo: resumirMetodo(objeto),
      });
      return;
    }

    case "payment_intent.payment_failed":
    case "checkout.session.async_payment_failed": {
      const pagamento = await pagamentoDoObjeto({
        sessionId: evento.type.startsWith("checkout") ? objeto.id : null,
        intentId: evento.type.startsWith("payment_intent") ? objeto.id : null,
        encomendaId: objeto.metadata?.encomendaId || objeto.client_reference_id,
      });
      if (!pagamento) return;

      await marcarFalhado(pagamento, objeto.last_payment_error?.message);
      // O stock reservado no checkout volta ao catálogo: sem isto, cada
      // cartão recusado esgotaria a loja um pouco mais.
      await devolverStock(pagamento.encomendaId);
      return;
    }

    // O resumo do cartão ("visa ****4242") só existe no Charge: o
    // PaymentIntent traz apenas o id do `latest_charge`. Tratam-se os dois
    // eventos porque o `charge.succeeded` costuma chegar ANTES de o
    // `stripePaymentIntentId` estar gravado — nesse caso a procura falha e é o
    // `charge.updated`, uns segundos mais tarde, que a completa. Não mexem no
    // estado da encomenda: quem a marca PAGA continua a ser só o marcarPago.
    case "charge.succeeded":
    case "charge.updated": {
      const resumo = resumirMetodo(objeto);
      if (!resumo) return;

      const pagamento = await pagamentoDoObjeto({
        intentId: typeof objeto.payment_intent === "string" ? objeto.payment_intent : null,
        encomendaId: objeto.metadata?.encomendaId,
      });
      // Não escrever por cima de um resumo já gravado: os dois eventos
      // descrevem a mesma cobrança e o primeiro a chegar basta.
      if (!pagamento || pagamento.metodoResumo) return;

      await prisma.pagamento.update({
        where: { id: pagamento.id },
        data: { metodoResumo: resumo },
      });
      return;
    }

    case "charge.refunded": {
      const pagamento = await pagamentoDoObjeto({ intentId: objeto.payment_intent });
      if (!pagamento) return;

      const reembolsado = objeto.amount_refunded || 0;
      const total = objeto.amount || pagamento.montanteCentimos;
      const estado = reembolsado >= total ? "REEMBOLSADO" : "PARCIALMENTE_REEMBOLSADO";

      await prisma.pagamento.update({
        where: { id: pagamento.id },
        data: { estado, reembolsadoCentimos: reembolsado },
      });

      if (estado === "REEMBOLSADO") {
        await prisma.encomenda.update({
          where: { id: pagamento.encomendaId },
          data: { estado: "REEMBOLSADA" },
        });
      }
      return;
    }

    case "charge.dispute.created": {
      // Um litígio não muda o estado da encomenda por si — quem decide é a
      // equipa. Fica registado para não passar despercebido.
      const pagamento = await pagamentoDoObjeto({ intentId: objeto.payment_intent });
      await registarAuditoria(req, "PAGAMENTO_LITIGIO", pagamento?.encomendaId || null, {
        montante: objeto.amount,
        motivo: objeto.reason,
      });
      return;
    }

    default:
      // Devolver 4xx aqui faria a Stripe repetir o evento durante dias e
      // marcar o endpoint como avariado.
      return;
  }
}

/**
 * Devolve ao catálogo o stock de uma encomenda que não vai ser satisfeita.
 *
 * Silencioso de propósito: falhar aqui não pode fazer o webhook devolver 500
 * e a Stripe repetir o evento — o pagamento falhado JÁ ficou registado.
 */
async function devolverStock(encomendaId) {
  try {
    const linhas = await prisma.linhaEncomenda.findMany({ where: { encomendaId } });
    const stock = require("../../lib/stock");
    await prisma.$transaction(async (tx) => stock.devolver(tx, linhas));
  } catch (erro) {
    console.error("[stripe] falha a devolver stock:", erro.message);
  }
}

module.exports = router;
