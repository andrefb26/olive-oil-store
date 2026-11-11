"use strict";

// Reserva de stock no checkout.
//
// A regra que interessa: a reserva é feita com um updateMany condicional
// dentro da transação da encomenda, para que duas pessoas a comprar a última
// garrafa não fiquem ambas com ela.

const { test, before, after, beforeEach, describe } = require("node:test");
const assert = require("node:assert/strict");

const { agenteCom, prepararBaseDeDados, dadosCheckout, CREDENCIAIS, prisma } = require("./ajuda");

let dados;

before(async () => {
  dados = await prepararBaseDeDados();
});

beforeEach(async () => {
  await prisma.notificacao.deleteMany();
  await prisma.linhaEncomenda.deleteMany();
  await prisma.encomenda.deleteMany();
  // Estado de partida: gestão de stock desligada, como nasce um produto.
  await prisma.produto.update({
    where: { id: dados.produto.id },
    data: { gerirStock: false, stock: 0, disponivel: true },
  });
});

after(async () => {
  await prisma.$disconnect();
});

async function comCarrinho(quantidade) {
  const agente = await agenteCom(CREDENCIAIS.cliente);
  await agente
    .post("/carrinho/adicionar")
    .type("form")
    .send({ _csrf: agente.csrf, slug: dados.produto.slug, quantidade });
  return agente;
}

function comprar(agente, extra = {}) {
  return agente.post("/checkout").type("form").send(dadosCheckout({ _csrf: agente.csrf, ...extra }));
}

describe("stock", () => {
  test("com a gestão desligada, o stock é ignorado", async () => {
    // O comportamento de sempre: quem manda é `disponivel`. Ligar a gestão de
    // stock tem de ser uma decisão, não um efeito secundário da migração.
    await prisma.produto.update({
      where: { id: dados.produto.id },
      data: { gerirStock: false, stock: 0 },
    });

    const agente = await comCarrinho(3);
    assert.equal((await comprar(agente)).status, 302);
    assert.equal(await prisma.encomenda.count(), 1);
  });

  test("com a gestão ligada, a compra desconta o stock", async () => {
    await prisma.produto.update({
      where: { id: dados.produto.id },
      data: { gerirStock: true, stock: 10 },
    });

    const agente = await comCarrinho(3);
    assert.equal((await comprar(agente)).status, 302);

    const produto = await prisma.produto.findUnique({ where: { id: dados.produto.id } });
    assert.equal(produto.stock, 7);
  });

  test("stock insuficiente devolve 409 e não cria encomenda", async () => {
    await prisma.produto.update({
      where: { id: dados.produto.id },
      data: { gerirStock: true, stock: 2 },
    });

    const agente = await comCarrinho(5);
    const resposta = await comprar(agente);

    // 409, não 500: é uma mensagem para o cliente, não uma avaria.
    assert.equal(resposta.status, 409);
    assert.match(resposta.text, /stock/i);

    // Nem encomenda nem stock tocado — a transação reverteu por inteiro.
    assert.equal(await prisma.encomenda.count(), 0);
    const produto = await prisma.produto.findUnique({ where: { id: dados.produto.id } });
    assert.equal(produto.stock, 2);
  });

  test("comprar exactamente o stock disponível deixa-o a zero", async () => {
    await prisma.produto.update({
      where: { id: dados.produto.id },
      data: { gerirStock: true, stock: 4 },
    });

    const agente = await comCarrinho(4);
    assert.equal((await comprar(agente)).status, 302);

    const produto = await prisma.produto.findUnique({ where: { id: dados.produto.id } });
    assert.equal(produto.stock, 0);
  });

  test("cancelar uma encomenda devolve o stock ao catálogo", async () => {
    await prisma.produto.update({
      where: { id: dados.produto.id },
      data: { gerirStock: true, stock: 10 },
    });

    const agente = await comCarrinho(3);
    await comprar(agente);
    const encomenda = await prisma.encomenda.findFirst();

    const admin = await agenteCom(CREDENCIAIS.admin);
    await admin
      .post(`/painel/encomendas/${encomenda.id}/estado`)
      .type("form")
      .send({ _csrf: admin.csrf, estado: "CANCELADA" });

    // Sem isto, cada encomenda cancelada esgotaria a loja um pouco mais.
    const produto = await prisma.produto.findUnique({ where: { id: dados.produto.id } });
    assert.equal(produto.stock, 10);
  });

  test("cancelar duas vezes não devolve o stock a dobrar", async () => {
    await prisma.produto.update({
      where: { id: dados.produto.id },
      data: { gerirStock: true, stock: 10 },
    });

    const agente = await comCarrinho(3);
    await comprar(agente);
    const encomenda = await prisma.encomenda.findFirst();

    const admin = await agenteCom(CREDENCIAIS.admin);
    for (let i = 0; i < 2; i += 1) {
      await admin
        .post(`/painel/encomendas/${encomenda.id}/estado`)
        .type("form")
        .send({ _csrf: admin.csrf, estado: "CANCELADA" });
    }

    const produto = await prisma.produto.findUnique({ where: { id: dados.produto.id } });
    assert.equal(produto.stock, 10);
  });
});
