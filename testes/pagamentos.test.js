"use strict";

// Webhook da Stripe. Sem rede: os eventos são construídos e assinados aqui com
// o mesmo esquema HMAC que a Stripe usa.
//
// O segredo vem do script `test` no package.json: o config é lido uma só vez,
// quando o primeiro ficheiro de teste carrega o ajuda.js, e defini-lo aqui
// seria tarde de mais. Note-se que STRIPE_SECRET_KEY continua por definir —
// o resto da loja mantém-se sem pagamento em linha.

const crypto = require("node:crypto");

const SEGREDO = process.env.STRIPE_WEBHOOK_SECRET;

const { test, before, after, beforeEach, describe } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const { app, agenteCom, prepararBaseDeDados, CREDENCIAIS, prisma } = require("./ajuda");

let dados;

before(async () => {
  dados = await prepararBaseDeDados();
});

after(() => prisma.$disconnect());

beforeEach(async () => {
  await prisma.eventoWebhook.deleteMany();
  await prisma.fatura.deleteMany();
  await prisma.notificacao.deleteMany();
  await prisma.pagamento.deleteMany();
  await prisma.linhaEncomenda.deleteMany();
  await prisma.encomenda.deleteMany();
});

/** Cabeçalho Stripe-Signature no formato `t=<segundos>,v1=<hmac>`. */
function assinar(corpo, segredo = SEGREDO) {
  const t = Math.floor(Date.now() / 1000);
  const assinatura = crypto
    .createHmac("sha256", segredo)
    .update(`${t}.${corpo}`)
    .digest("hex");
  return `t=${t},v1=${assinatura}`;
}

function enviarEvento(evento, { segredo = SEGREDO, assinaturaCrua = null } = {}) {
  const corpo = JSON.stringify(evento);
  return request(app)
    .post("/webhooks/stripe")
    .set("Content-Type", "application/json")
    .set("stripe-signature", assinaturaCrua ?? assinar(corpo, segredo))
    // A string é enviada tal e qual; um Buffer seria reserializado pelo
    // superagent e a assinatura deixaria de bater certo.
    .send(corpo);
}

/** Encomenda PENDENTE com um pagamento à espera de confirmação. */
async function encomendaComPagamento(totalCentimos = 4700) {
  const encomenda = await prisma.encomenda.create({
    data: {
      numero: `T-${Math.random().toString(36).slice(2, 8)}`,
      utilizadorId: dados.cliente.id,
      // O contacto vive na encomenda desde o guest checkout, e é dele que
      // saem as notificações de pagamento confirmado.
      email: dados.cliente.email,
      nome: dados.cliente.nome,
      telefone: "+351912345678",
      estado: "PENDENTE",
      metodoEntrega: "TRANSPORTADORA",
      custoEnvioCentimos: 500,
      subtotalCentimos: totalCentimos - 500,
      totalCentimos,
      linhas: {
        create: [
          {
            produtoId: dados.produto.id,
            nomeProduto: dados.produto.nome,
            volume: dados.produto.volume,
            precoUnitarioCentimos: dados.produto.precoCentimos,
            quantidade: 2,
          },
        ],
      },
    },
  });

  const pagamento = await prisma.pagamento.create({
    data: {
      encomendaId: encomenda.id,
      stripeSessionId: `cs_test_${encomenda.id}`,
      stripePaymentIntentId: `pi_test_${encomenda.id}`,
      montanteCentimos: totalCentimos,
    },
  });

  return { encomenda, pagamento };
}

function eventoIntentPago(pagamento, montante) {
  return {
    id: `evt_${Math.random().toString(36).slice(2, 12)}`,
    type: "payment_intent.succeeded",
    data: {
      object: {
        id: pagamento.stripePaymentIntentId,
        amount_received: montante,
        metadata: { encomendaId: pagamento.encomendaId },
      },
    },
  };
}

describe("webhook da Stripe", () => {
  test("uma assinatura inválida é recusada e nada muda", async () => {
    // É o teste mais importante deste ficheiro: sem verificação de assinatura,
    // /webhooks/stripe seria um endpoint público de "marca a minha encomenda
    // como paga".
    const { encomenda, pagamento } = await encomendaComPagamento();

    const resposta = await enviarEvento(eventoIntentPago(pagamento, 4700), { segredo: "whsec_errado" });

    assert.equal(resposta.status, 400);
    assert.equal((await prisma.encomenda.findUnique({ where: { id: encomenda.id } })).estado, "PENDENTE");
    assert.equal(await prisma.eventoWebhook.count(), 0);
  });

  test("sem cabeçalho de assinatura é recusado", async () => {
    const { encomenda, pagamento } = await encomendaComPagamento();

    const resposta = await enviarEvento(eventoIntentPago(pagamento, 4700), { assinaturaCrua: "" });

    assert.equal(resposta.status, 400);
    assert.equal((await prisma.encomenda.findUnique({ where: { id: encomenda.id } })).estado, "PENDENTE");
  });

  test("chega ao handler sem token CSRF — prova a ordem da montagem", async () => {
    // O middleware CSRF é global e lê req.body?._csrf. Com um Buffer isso é
    // undefined; se o webhook não estivesse montado antes dele, a resposta
    // seria 403 e todos os pagamentos se perderiam.
    const { pagamento } = await encomendaComPagamento();
    const resposta = await enviarEvento(eventoIntentPago(pagamento, 4700));

    assert.notEqual(resposta.status, 403);
    assert.equal(resposta.status, 200);
  });

  test("payment_intent.succeeded marca a encomenda como PAGA", async () => {
    const { encomenda, pagamento } = await encomendaComPagamento();

    const resposta = await enviarEvento(eventoIntentPago(pagamento, 4700));

    assert.equal(resposta.status, 200);
    assert.equal((await prisma.encomenda.findUnique({ where: { id: encomenda.id } })).estado, "PAGA");

    const depois = await prisma.pagamento.findUnique({ where: { id: pagamento.id } });
    assert.equal(depois.estado, "PAGO");
    assert.ok(depois.pagoEm);
  });

  test("um montante divergente não marca como paga", async () => {
    const { encomenda, pagamento } = await encomendaComPagamento(4700);

    // Metade do total: um bug nosso, ou manipulação.
    await enviarEvento(eventoIntentPago(pagamento, 2350));

    assert.equal((await prisma.encomenda.findUnique({ where: { id: encomenda.id } })).estado, "PENDENTE");
    const depois = await prisma.pagamento.findUnique({ where: { id: pagamento.id } });
    assert.equal(depois.estado, "FALHADO");
  });

  test("o mesmo evento duas vezes só produz efeito uma vez", async () => {
    const { encomenda, pagamento } = await encomendaComPagamento();
    const evento = eventoIntentPago(pagamento, 4700);

    const primeira = await enviarEvento(evento);
    assert.equal(primeira.body.repetido, undefined);

    const segunda = await enviarEvento(evento);
    assert.equal(segunda.status, 200);
    assert.equal(segunda.body.repetido, true);

    assert.equal(await prisma.eventoWebhook.count(), 1);
    assert.equal((await prisma.encomenda.findUnique({ where: { id: encomenda.id } })).estado, "PAGA");
  });

  test("um pagamento recusado marca a encomenda como FALHADA", async () => {
    const { encomenda, pagamento } = await encomendaComPagamento();

    await enviarEvento({
      id: `evt_${Math.random().toString(36).slice(2, 12)}`,
      type: "payment_intent.payment_failed",
      data: {
        object: {
          id: pagamento.stripePaymentIntentId,
          metadata: { encomendaId: encomenda.id },
          last_payment_error: { message: "Cartão recusado." },
        },
      },
    });

    assert.equal((await prisma.encomenda.findUnique({ where: { id: encomenda.id } })).estado, "FALHADA");
    const depois = await prisma.pagamento.findUnique({ where: { id: pagamento.id } });
    assert.equal(depois.estado, "FALHADO");
    assert.equal(depois.falhaMotivo, "Cartão recusado.");
  });

  test("um reembolso total marca a encomenda como REEMBOLSADA", async () => {
    const { encomenda, pagamento } = await encomendaComPagamento();

    await enviarEvento({
      id: `evt_${Math.random().toString(36).slice(2, 12)}`,
      type: "charge.refunded",
      data: {
        object: {
          payment_intent: pagamento.stripePaymentIntentId,
          amount: 4700,
          amount_refunded: 4700,
        },
      },
    });

    assert.equal((await prisma.encomenda.findUnique({ where: { id: encomenda.id } })).estado, "REEMBOLSADA");
    assert.equal(
      (await prisma.pagamento.findUnique({ where: { id: pagamento.id } })).estado,
      "REEMBOLSADO"
    );
  });

  test("um reembolso parcial não muda o estado da encomenda", async () => {
    const { encomenda, pagamento } = await encomendaComPagamento();

    await enviarEvento({
      id: `evt_${Math.random().toString(36).slice(2, 12)}`,
      type: "charge.refunded",
      data: {
        object: { payment_intent: pagamento.stripePaymentIntentId, amount: 4700, amount_refunded: 1000 },
      },
    });

    assert.equal((await prisma.encomenda.findUnique({ where: { id: encomenda.id } })).estado, "PENDENTE");
    const depois = await prisma.pagamento.findUnique({ where: { id: pagamento.id } });
    assert.equal(depois.estado, "PARCIALMENTE_REEMBOLSADO");
    assert.equal(depois.reembolsadoCentimos, 1000);
  });

  test("o resumo do cartão é gravado a partir do Charge", async () => {
    // O PaymentIntent NÃO traz os detalhes do cartão: desde a versão de API
    // 2022-08 traz `latest_charge` como string. Quem os traz é o Charge, e é
    // daí que o resumo tem de sair.
    const { pagamento } = await encomendaComPagamento();

    const resposta = await enviarEvento({
      id: `evt_${Math.random().toString(36).slice(2, 12)}`,
      type: "charge.succeeded",
      data: {
        object: {
          id: "ch_teste",
          payment_intent: pagamento.stripePaymentIntentId,
          payment_method_details: { card: { brand: "visa", last4: "4242" } },
        },
      },
    });

    assert.equal(resposta.status, 200);
    const depois = await prisma.pagamento.findUnique({ where: { id: pagamento.id } });
    assert.equal(depois.metodoResumo, "visa ****4242");
    // O Charge não muda o estado da encomenda — isso é só do marcarPago.
    assert.equal(depois.estado, "PENDENTE");
  });

  test("um PaymentIntent com latest_charge em string não inventa resumo", async () => {
    // A forma exata que fazia o campo ficar sempre a null. Não pode falhar
    // com erro nem gravar lixo — apenas não tem nada para gravar.
    const { pagamento } = await encomendaComPagamento();

    const resposta = await enviarEvento({
      id: `evt_${Math.random().toString(36).slice(2, 12)}`,
      type: "payment_intent.succeeded",
      data: {
        object: {
          id: pagamento.stripePaymentIntentId,
          amount_received: 4700,
          latest_charge: "ch_teste",
          metadata: { encomendaId: pagamento.encomendaId },
        },
      },
    });

    assert.equal(resposta.status, 200);
    const depois = await prisma.pagamento.findUnique({ where: { id: pagamento.id } });
    assert.equal(depois.metodoResumo, null);
    // O pagamento em si processa-se na mesma.
    assert.equal(depois.estado, "PAGO");
  });

  test("o charge.updated não escreve por cima de um resumo já gravado", async () => {
    // Os dois eventos descrevem a mesma cobrança e ambos nos chegam.
    const { pagamento } = await encomendaComPagamento();
    await prisma.pagamento.update({
      where: { id: pagamento.id },
      data: { metodoResumo: "visa ****4242" },
    });

    await enviarEvento({
      id: `evt_${Math.random().toString(36).slice(2, 12)}`,
      type: "charge.updated",
      data: {
        object: {
          id: "ch_teste",
          payment_intent: pagamento.stripePaymentIntentId,
          payment_method_details: { card: { brand: "mastercard", last4: "9999" } },
        },
      },
    });

    const depois = await prisma.pagamento.findUnique({ where: { id: pagamento.id } });
    assert.equal(depois.metodoResumo, "visa ****4242");
  });

  test("um evento desconhecido devolve 200", async () => {
    // Um 4xx faria a Stripe repeti-lo durante dias e marcar o endpoint como
    // avariado.
    const resposta = await enviarEvento({
      id: `evt_${Math.random().toString(36).slice(2, 12)}`,
      type: "invoice.created",
      data: { object: {} },
    });
    assert.equal(resposta.status, 200);
  });
});

describe("retomar o pagamento", () => {
  test("não se pode pagar a encomenda de outro cliente", async () => {
    const { encomenda } = await encomendaComPagamento();
    const agente = await agenteCom(CREDENCIAIS.outroCliente);

    const resposta = await agente
      .post(`/conta/encomendas/${encomenda.id}/pagar`)
      .type("form")
      .send({ _csrf: agente.csrf });

    assert.equal(resposta.status, 403);
  });
});
