"use strict";

// Checkout: métodos de entrega, totais e isolamento entre clientes.

const { test, before, after, beforeEach, describe } = require("node:test");
const assert = require("node:assert/strict");

const {
  agenteCom,
  prepararBaseDeDados,
  dadosCheckout,
  moradaCheckout,
  CREDENCIAIS,
  prisma,
} = require("./ajuda");

let dados;

before(async () => {
  dados = await prepararBaseDeDados();
});

beforeEach(async () => {
  await prisma.eventoWebhook.deleteMany();
  await prisma.pagamento.deleteMany();
  await prisma.fatura.deleteMany();
  await prisma.notificacao.deleteMany();
  await prisma.linhaEncomenda.deleteMany();
  await prisma.encomenda.deleteMany();
});

after(async () => {
  await prisma.$disconnect();
});

/** Sessão de cliente com dois artigos no carrinho. */
async function clienteComCarrinho(quantidade = 2) {
  const agente = await agenteCom(CREDENCIAIS.cliente);
  await agente
    .post("/carrinho/adicionar")
    .type("form")
    .send({ _csrf: agente.csrf, slug: dados.produto.slug, quantidade });
  return agente;
}

describe("métodos de entrega", () => {
  test("levantamento no local não acrescenta custo", async () => {
    const agente = await clienteComCarrinho(2);

    const resposta = await agente
      .post("/checkout")
      .type("form")
      .send(dadosCheckout({ _csrf: agente.csrf }));

    assert.equal(resposta.status, 302);

    const encomenda = await prisma.encomenda.findFirst({ include: { linhas: true } });
    assert.equal(encomenda.metodoEntrega, "LEVANTAMENTO_LOCAL");
    assert.equal(encomenda.subtotalCentimos, 4200);
    assert.equal(encomenda.custoEnvioCentimos, 0);
    assert.equal(encomenda.totalCentimos, 4200);
    assert.equal(encomenda.linhas[0].precoUnitarioCentimos, 2100);
  });

  test("transportadora soma o custo configurado", async () => {
    const agente = await clienteComCarrinho(2);

    await agente
      .post("/checkout")
      .type("form")
      .send(moradaCheckout({ _csrf: agente.csrf, morada: "Rua do Olival, 1", codigoPostal: "4990-000" }));

    const encomenda = await prisma.encomenda.findFirst();
    assert.equal(encomenda.custoEnvioCentimos, 500);
    assert.equal(encomenda.totalCentimos, 4700);
    assert.equal(encomenda.morada, "Rua do Olival, 1");
  });

  test("transportadora sem morada é recusada", async () => {
    const agente = await clienteComCarrinho(1);

    const resposta = await agente
      .post("/checkout")
      .type("form")
      // Morada em falta: só o método, sem nenhum dos campos que ele exige.
      .send(dadosCheckout({ _csrf: agente.csrf, metodoEntrega: "TRANSPORTADORA" }));

    assert.equal(resposta.status, 422);
    assert.equal(await prisma.encomenda.count(), 0);
  });

  test("o custo de envio vem da configuração, não do formulário", async () => {
    await prisma.configuracao.update({
      where: { chave: "envio.transportadora.custoCentimos" },
      data: { valor: "750" },
    });

    const agente = await clienteComCarrinho(1);
    await agente.post("/checkout").type("form").send(
      moradaCheckout({
        _csrf: agente.csrf,
        morada: "Rua do Olival, 1",
        codigoPostal: "4990-000",
        // Tentativa de forçar valores — devem ser ignorados.
        custoEnvioCentimos: "0",
        totalCentimos: "1",
      })
    );

    const encomenda = await prisma.encomenda.findFirst();
    assert.equal(encomenda.custoEnvioCentimos, 750);
    assert.equal(encomenda.totalCentimos, 2100 + 750);

    await prisma.configuracao.update({
      where: { chave: "envio.transportadora.custoCentimos" },
      data: { valor: "500" },
    });
  });

  test("o preço usado é o da base de dados, não o do carrinho", async () => {
    const agente = await clienteComCarrinho(1);

    // O admin sobe o preço depois de o produto já estar no carrinho.
    await prisma.produto.update({ where: { id: dados.produto.id }, data: { precoCentimos: 2500 } });

    await agente.post("/checkout").type("form").send(dadosCheckout({ _csrf: agente.csrf }));

    const encomenda = await prisma.encomenda.findFirst();
    assert.equal(encomenda.subtotalCentimos, 2500);

    await prisma.produto.update({ where: { id: dados.produto.id }, data: { precoCentimos: 2100 } });
  });
});

describe("histórico do cliente", () => {
  test("um cliente não vê a encomenda de outro", async () => {
    const agente = await clienteComCarrinho(1);
    await agente.post("/checkout").type("form").send(dadosCheckout({ _csrf: agente.csrf }));
    const encomenda = await prisma.encomenda.findFirst();

    const intruso = await agenteCom(CREDENCIAIS.outroCliente);
    assert.equal((await intruso.get(`/conta/encomendas/${encomenda.id}`)).status, 403);

    // Mas a equipa vê.
    const trabalhador = await agenteCom(CREDENCIAIS.trabalhador);
    assert.equal((await trabalhador.get(`/painel/encomendas/${encomenda.id}`)).status, 200);
  });

  test("o checkout com carrinho vazio devolve ao carrinho", async () => {
    // Já não exige sessão — o guest checkout é suportado. O que continua a
    // não fazer sentido é finalizar sem artigos.
    const visitante = await agenteCom(null);
    const resposta = await visitante.get("/checkout");
    assert.equal(resposta.status, 302);
    assert.equal(resposta.headers.location, "/carrinho");
  });
});
