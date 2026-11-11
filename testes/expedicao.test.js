"use strict";

// Expedição: transportadora, código de rastreio e o aviso ao cliente.
// Também cobre as permissões — o trabalhador expede, o cliente não.

const { test, before, after, beforeEach, describe } = require("node:test");
const assert = require("node:assert/strict");

const { agenteCom, prepararBaseDeDados, dadosCheckout, CREDENCIAIS, prisma } = require("./ajuda");

let dados;

before(async () => {
  dados = await prepararBaseDeDados();
});

beforeEach(async () => {
  await prisma.notificacao.deleteMany();
  await prisma.fatura.deleteMany();
  await prisma.linhaEncomenda.deleteMany();
  await prisma.encomenda.deleteMany();
});

after(async () => {
  await prisma.$disconnect();
});

/** Encomenda paga, pronta a expedir. */
async function encomendaParaExpedir() {
  const agente = await agenteCom(CREDENCIAIS.cliente);
  await agente
    .post("/carrinho/adicionar")
    .type("form")
    .send({ _csrf: agente.csrf, slug: dados.produto.slug, quantidade: 1 });
  await agente.post("/checkout").type("form").send(dadosCheckout({ _csrf: agente.csrf }));

  const encomenda = await prisma.encomenda.findFirst({ orderBy: { criadoEm: "desc" } });
  return prisma.encomenda.update({ where: { id: encomenda.id }, data: { estado: "PAGA" } });
}

describe("expedição", () => {
  test("guardar transportadora e rastreio marca como ENVIADA", async () => {
    const encomenda = await encomendaParaExpedir();
    const admin = await agenteCom(CREDENCIAIS.admin);

    const resposta = await admin
      .post(`/painel/encomendas/${encomenda.id}/expedir`)
      .type("form")
      .send({ _csrf: admin.csrf, transportadora: "CTT", codigoRastreio: "DW123456789PT" });

    assert.equal(resposta.status, 302);

    const depois = await prisma.encomenda.findUnique({ where: { id: encomenda.id } });
    assert.equal(depois.estado, "ENVIADA");
    assert.equal(depois.transportadora, "CTT");
    assert.equal(depois.codigoRastreio, "DW123456789PT");
    assert.ok(depois.expedidaEm instanceof Date);
  });

  test("os espaços do código de rastreio são removidos", async () => {
    // Um código copiado do site da transportadora vem quase sempre com
    // espaços, e depois não encontra nada no seguimento.
    const encomenda = await encomendaParaExpedir();
    const admin = await agenteCom(CREDENCIAIS.admin);

    await admin
      .post(`/painel/encomendas/${encomenda.id}/expedir`)
      .type("form")
      .send({ _csrf: admin.csrf, transportadora: "CTT", codigoRastreio: " DW 123 456 789 PT " });

    const depois = await prisma.encomenda.findUnique({ where: { id: encomenda.id } });
    assert.equal(depois.codigoRastreio, "DW123456789PT");
  });

  test("expedir avisa o cliente por email e SMS", async () => {
    const encomenda = await encomendaParaExpedir();
    const admin = await agenteCom(CREDENCIAIS.admin);

    await admin
      .post(`/painel/encomendas/${encomenda.id}/expedir`)
      .type("form")
      .send({ _csrf: admin.csrf, transportadora: "CTT", codigoRastreio: "DW123456789PT" });

    const enviadas = await prisma.notificacao.findMany({
      where: { encomendaId: encomenda.id, evento: "ENCOMENDA_EXPEDIDA" },
    });

    const canais = enviadas.map((n) => n.canal).sort();
    assert.deepEqual(canais, ["EMAIL", "SMS"]);
  });

  test("expedir duas vezes não envia o aviso a dobrar", async () => {
    const encomenda = await encomendaParaExpedir();
    const admin = await agenteCom(CREDENCIAIS.admin);

    for (let i = 0; i < 2; i += 1) {
      await admin
        .post(`/painel/encomendas/${encomenda.id}/expedir`)
        .type("form")
        .send({ _csrf: admin.csrf, transportadora: "CTT", codigoRastreio: "DW123456789PT" });
    }

    const enviadas = await prisma.notificacao.findMany({
      where: { encomendaId: encomenda.id, evento: "ENCOMENDA_EXPEDIDA", canal: "EMAIL" },
    });
    assert.equal(enviadas.length, 1);
  });

  test("marcar ENVIADA sem código de rastreio é recusado", async () => {
    // Senão o email e o SMS sairiam sem a única informação que interessa.
    const encomenda = await encomendaParaExpedir();
    const admin = await agenteCom(CREDENCIAIS.admin);

    const resposta = await admin
      .post(`/painel/encomendas/${encomenda.id}/estado`)
      .type("form")
      .send({ _csrf: admin.csrf, estado: "ENVIADA" });

    assert.equal(resposta.status, 422);
    const depois = await prisma.encomenda.findUnique({ where: { id: encomenda.id } });
    assert.equal(depois.estado, "PAGA");
  });

  test("uma transportadora desconhecida é recusada", async () => {
    const encomenda = await encomendaParaExpedir();
    const admin = await agenteCom(CREDENCIAIS.admin);

    const resposta = await admin
      .post(`/painel/encomendas/${encomenda.id}/expedir`)
      .type("form")
      .send({ _csrf: admin.csrf, transportadora: "INVENTADA", codigoRastreio: "X1" });

    assert.equal(resposta.status, 422);
  });

  test("o cliente vê o rastreio na sua encomenda", async () => {
    const encomenda = await encomendaParaExpedir();
    const admin = await agenteCom(CREDENCIAIS.admin);
    await admin
      .post(`/painel/encomendas/${encomenda.id}/expedir`)
      .type("form")
      .send({ _csrf: admin.csrf, transportadora: "CTT", codigoRastreio: "DW123456789PT" });

    const cliente = await agenteCom(CREDENCIAIS.cliente);
    const pagina = await cliente.get(`/conta/encomendas/${encomenda.id}`);

    assert.equal(pagina.status, 200);
    assert.match(pagina.text, /DW123456789PT/);
    assert.match(pagina.text, /appserver\.ctt\.pt/);
  });

  test("PRONTA_LEVANTAMENTO avisa o cliente", async () => {
    const encomenda = await encomendaParaExpedir();
    const admin = await agenteCom(CREDENCIAIS.admin);

    await admin
      .post(`/painel/encomendas/${encomenda.id}/estado`)
      .type("form")
      .send({ _csrf: admin.csrf, estado: "PRONTA_LEVANTAMENTO" });

    const enviadas = await prisma.notificacao.findMany({
      where: { encomendaId: encomenda.id, evento: "PRONTA_LEVANTAMENTO" },
    });
    assert.ok(enviadas.length > 0);
  });
});

describe("permissões da expedição", () => {
  test("o trabalhador pode expedir", async () => {
    const encomenda = await encomendaParaExpedir();
    const trabalhador = await agenteCom(CREDENCIAIS.trabalhador);

    const resposta = await trabalhador
      .post(`/painel/encomendas/${encomenda.id}/expedir`)
      .type("form")
      .send({ _csrf: trabalhador.csrf, transportadora: "DPD", codigoRastreio: "05123456789" });

    assert.equal(resposta.status, 302);
    const depois = await prisma.encomenda.findUnique({ where: { id: encomenda.id } });
    assert.equal(depois.estado, "ENVIADA");
  });

  test("o cliente não pode expedir", async () => {
    const encomenda = await encomendaParaExpedir();
    const cliente = await agenteCom(CREDENCIAIS.cliente);

    const resposta = await cliente
      .post(`/painel/encomendas/${encomenda.id}/expedir`)
      .type("form")
      .send({ _csrf: cliente.csrf, transportadora: "CTT", codigoRastreio: "X123" });

    assert.equal(resposta.status, 403);
    const depois = await prisma.encomenda.findUnique({ where: { id: encomenda.id } });
    assert.equal(depois.estado, "PAGA");
  });

  test("um visitante não pode expedir", async () => {
    const encomenda = await encomendaParaExpedir();
    const visitante = await agenteCom(null);

    const resposta = await visitante
      .post(`/painel/encomendas/${encomenda.id}/expedir`)
      .type("form")
      .send({ _csrf: visitante.csrf, transportadora: "CTT", codigoRastreio: "X123" });

    assert.equal(resposta.status, 302);
    assert.match(resposta.headers.location, /^\/entrar/);
  });
});
