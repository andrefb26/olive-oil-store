"use strict";

// Callback do Ifthenpay — a ÚNICA origem autorizada do estado PAGA para
// MB WAY e Referência Multibanco.
//
// ---------------------------------------------------------------------------
// COMO ISTO DIFERE DO WEBHOOK DA STRIPE
// ---------------------------------------------------------------------------
// A Stripe assina o corpo com HMAC; o Ifthenpay não. Autentica com uma chave
// anti-phishing partilhada, que viaja no próprio pedido (query string, na
// forma clássica, ou corpo JSON). Isso é mais fraco, e obriga a três cuidados:
//
//  1. A chave é comparada em tempo constante (ver lib/pagamentos/ifthenpay.js).
//  2. O pagamento é localizado pelo requestId/referência — nunca por um
//     montante ou um identificador de encomenda vindos do corpo.
//  3. O montante é reconfirmado contra a encomenda antes de a marcar como
//     paga. É marcarPago() que o faz, e recusa se não bater certo.
//
// Sem o passo 3, quem descobrisse a chave conseguiria fechar encomendas por
// um cêntimo.
//
// ---------------------------------------------------------------------------
// MONTAGEM
// ---------------------------------------------------------------------------
// Ao contrário da Stripe, este router NÃO precisa do corpo cru — não há
// assinatura para verificar. Mas é montado no mesmo sítio, antes do CSRF e
// dos limitadores, pelas mesmas razões: o Ifthenpay não envia cookies nem
// token CSRF, e um 429 perderia a confirmação de um pagamento.
//
// Aceita GET e POST: o callback clássico do Ifthenpay é um GET com query
// string, e o mais recente é um POST com JSON.

const express = require("express");

const prisma = require("../../lib/prisma");
const config = require("../../config");
const { marcarPago, pagamentoDoObjeto } = require("../../lib/pagamentos");
const { chaveValida, idEvento } = require("../../lib/pagamentos/ifthenpay");

const router = express.Router();

/**
 * Lê os campos do callback, venha ele como query string ou como JSON.
 *
 * Os nomes variam entre a documentação antiga e a nova, daí a lista de
 * alternativas em cada campo.
 */
function lerCampos(req) {
  const fonte = { ...(req.query || {}), ...(req.body || {}) };
  const ler = (...nomes) => {
    for (const nome of nomes) {
      const valor = fonte[nome];
      if (valor !== undefined && valor !== null && valor !== "") return String(valor);
    }
    return null;
  };

  return {
    chave: ler("key", "chave", "antiPhishingKey"),
    requestId: ler("requestId", "idpedido", "id_pedido"),
    referencia: ler("referencia", "reference"),
    entidade: ler("entidade", "entity"),
    valor: ler("valor", "amount"),
    estado: ler("estado", "status"),
    // Presente no Multibanco clássico; útil só para o registo.
    dataPagamento: ler("datahorapag", "payment_datetime"),
  };
}

/** "12.34" -> 1234. Devolve null quando não é um montante reconhecível. */
function montanteParaCentimos(valor) {
  if (valor === null) return null;
  // O Ifthenpay usa ponto decimal, mas aceita-se a vírgula por segurança.
  const numero = Number(String(valor).replace(",", "."));
  if (!Number.isFinite(numero)) return null;
  return Math.round(numero * 100);
}

async function tratar(req, res) {
  if (!config.ifthenpay.chaveAntiPhishing) {
    return res.status(503).json({ erro: "Callback de pagamentos não configurado." });
  }

  const campos = lerCampos(req);

  if (!chaveValida(campos.chave)) {
    // Sem detalhes na resposta: quem estiver a tentar adivinhar a chave não
    // deve conseguir distinguir "chave errada" de "pagamento inexistente".
    console.error("[ifthenpay] chave anti-phishing inválida");
    return res.status(403).json({ erro: "Não autorizado." });
  }

  if (!campos.requestId && !campos.referencia) {
    return res.status(400).json({ erro: "Callback sem identificador de pagamento." });
  }

  // Idempotência. O Ifthenpay repete callbacks; o id é sintetizado a partir
  // do que identifica o pagamento, por isso duas entregas iguais colidem.
  const evento = idEvento(campos);
  try {
    await prisma.eventoWebhook.create({
      data: { id: evento, fornecedor: "IFTHENPAY", tipo: campos.estado || "pagamento" },
    });
  } catch (erro) {
    if (erro.code === "P2002") return res.json({ recebido: true, repetido: true });
    throw erro;
  }

  const pagamento =
    (await pagamentoDoObjeto({ referenciaExterna: campos.requestId })) ||
    (campos.referencia
      ? await prisma.pagamento.findFirst({
          where: { mbReferencia: campos.referencia, fornecedor: "IFTHENPAY" },
          orderBy: { criadoEm: "desc" },
        })
      : null);

  if (!pagamento) {
    // 200 de propósito: um 4xx faria o Ifthenpay repetir durante dias um
    // callback que nunca vai encontrar destino.
    console.error("[ifthenpay] callback sem pagamento correspondente");
    return res.json({ recebido: true, desconhecido: true });
  }

  // marcarPago volta a comparar o montante com o total da encomenda e recusa
  // se não bater certo — é essa verificação que torna a chave partilhada
  // suficiente e não perigosa.
  const resultado = await marcarPago({
    pagamento,
    montanteRecebido: montanteParaCentimos(campos.valor),
    metodoResumo: pagamento.metodo === "MBWAY" ? "MB WAY" : "Multibanco",
  });

  if (!resultado.ok) {
    console.error("[ifthenpay] pagamento recusado:", resultado.motivo);
    // 200 na mesma: repetir não resolve uma divergência de montante, e a
    // falha já ficou registada no pagamento.
    return res.json({ recebido: true, aceite: false });
  }

  res.json({ recebido: true });
}

// O Ifthenpay usa GET no callback clássico e POST no formato mais recente.
router.get("/", (req, res, next) => tratar(req, res).catch(next));
router.post("/", express.json({ limit: "64kb" }), (req, res, next) => tratar(req, res).catch(next));

module.exports = router;
