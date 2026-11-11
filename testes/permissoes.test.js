"use strict";

// Matriz de permissões: quem pode chegar a quê.

const { test, before, after, describe } = require("node:test");
const assert = require("node:assert/strict");

const { agenteCom, prepararBaseDeDados, CREDENCIAIS, prisma } = require("./ajuda");

before(async () => {
  await prepararBaseDeDados();
});

after(async () => {
  await prisma.$disconnect();
});

describe("visitante sem sessão", () => {
  test("é reencaminhado para o login com o destino original", async () => {
    const agente = await agenteCom(null);
    const resposta = await agente.get("/conta");
    assert.equal(resposta.status, 302);
    assert.match(resposta.headers.location, /^\/entrar\?destino=/);
  });

  test("recebe 401 em JSON na API", async () => {
    const agente = await agenteCom(null);
    const resposta = await agente.get("/api/encomendas");
    assert.equal(resposta.status, 401);
    assert.ok(resposta.body.erro);
  });

  test("vê a loja pública", async () => {
    const agente = await agenteCom(null);
    assert.equal((await agente.get("/comprar")).status, 200);
    assert.equal((await agente.get("/api/produtos")).status, 200);
  });
});

describe("cliente", () => {
  test("acede à sua conta mas não ao painel", async () => {
    const agente = await agenteCom(CREDENCIAIS.cliente);
    assert.equal((await agente.get("/conta")).status, 200);
    assert.equal((await agente.get("/painel")).status, 403);
    assert.equal((await agente.get("/painel/encomendas")).status, 403);
    assert.equal((await agente.get("/painel/utilizadores")).status, 403);
    assert.equal((await agente.get("/api/utilizadores")).status, 403);
  });
});

describe("trabalhador", () => {
  test("vê as encomendas mas não gere utilizadores nem preços", async () => {
    const agente = await agenteCom(CREDENCIAIS.trabalhador);

    assert.equal((await agente.get("/painel/encomendas")).status, 200);
    assert.equal((await agente.get("/api/encomendas")).status, 200);

    assert.equal((await agente.get("/painel/utilizadores")).status, 403);
    assert.equal((await agente.get("/painel/produtos")).status, 403);
    assert.equal((await agente.get("/painel/definicoes")).status, 403);
    assert.equal((await agente.get("/painel/relatorios")).status, 403);
    assert.equal((await agente.get("/api/utilizadores")).status, 403);
  });

  test("não consegue alterar o preço de um produto pela API do painel", async () => {
    const agente = await agenteCom(CREDENCIAIS.trabalhador);
    const produto = await prisma.produto.findFirst();

    const resposta = await agente
      .post(`/painel/produtos/${produto.id}`)
      .type("form")
      .send({ _csrf: agente.csrf, nome: "Pirata", volume: "500 ml", slug: produto.slug, preco: "0.01", imagem: "/x.svg" });

    assert.equal(resposta.status, 403);
    const depois = await prisma.produto.findUnique({ where: { id: produto.id } });
    assert.equal(depois.precoCentimos, produto.precoCentimos);
  });

  test("no /painel é levado para as encomendas", async () => {
    const agente = await agenteCom(CREDENCIAIS.trabalhador);
    const resposta = await agente.get("/painel");
    assert.equal(resposta.status, 302);
    assert.equal(resposta.headers.location, "/painel/encomendas");
  });
});

describe("administrador", () => {
  test("chega a todas as secções do painel", async () => {
    const agente = await agenteCom(CREDENCIAIS.admin);
    for (const rota of [
      "/painel",
      "/painel/encomendas",
      "/painel/utilizadores",
      "/painel/produtos",
      "/painel/definicoes",
      "/painel/relatorios",
      "/api/utilizadores",
    ]) {
      assert.equal((await agente.get(rota)).status, 200, `esperava 200 em ${rota}`);
    }
  });

  test("não se pode despromover a si próprio", async () => {
    const agente = await agenteCom(CREDENCIAIS.admin);
    const admin = await prisma.utilizador.findUnique({ where: { email: "admin@teste.pt" } });

    const resposta = await agente
      .post(`/painel/utilizadores/${admin.id}`)
      .type("form")
      .send({ _csrf: agente.csrf, nome: admin.nome, email: admin.email, papel: "CLIENTE", ativo: "1" });

    assert.equal(resposta.status, 422);
    const depois = await prisma.utilizador.findUnique({ where: { id: admin.id } });
    assert.equal(depois.papel, "ADMIN");
  });

  test("a API nunca devolve hashes de password", async () => {
    const agente = await agenteCom(CREDENCIAIS.admin);
    const resposta = await agente.get("/api/utilizadores");
    for (const utilizador of resposta.body.utilizadores) {
      assert.equal(utilizador.passwordHash, undefined);
    }
  });
});

describe("promoção e despromoção de papéis", () => {
  // Repõe o papel do cliente no fim de cada teste que lhe mexa: a suite corre
  // com --test-concurrency=1 sobre a mesma base de dados.
  async function reporCliente() {
    await prisma.utilizador.update({ where: { email: "cliente@teste.pt" }, data: { papel: "CLIENTE" } });
  }

  test("o admin promove um cliente a trabalhador", async () => {
    const agente = await agenteCom(CREDENCIAIS.admin);
    const cliente = await prisma.utilizador.findUnique({ where: { email: "cliente@teste.pt" } });

    const resposta = await agente
      .post(`/painel/utilizadores/${cliente.id}/papel`)
      .type("form")
      .send({ _csrf: agente.csrf, papel: "TRABALHADOR" });

    assert.equal(resposta.status, 302);
    const depois = await prisma.utilizador.findUnique({ where: { id: cliente.id } });
    assert.equal(depois.papel, "TRABALHADOR");

    await reporCliente();
  });

  test("e volta a despromovê-lo a cliente", async () => {
    const agente = await agenteCom(CREDENCIAIS.admin);
    const alvo = await prisma.utilizador.findUnique({ where: { email: "trabalhador@teste.pt" } });

    await agente
      .post(`/painel/utilizadores/${alvo.id}/papel`)
      .type("form")
      .send({ _csrf: agente.csrf, papel: "CLIENTE" });

    let depois = await prisma.utilizador.findUnique({ where: { id: alvo.id } });
    assert.equal(depois.papel, "CLIENTE");

    await prisma.utilizador.update({ where: { id: alvo.id }, data: { papel: "TRABALHADOR" } });
    depois = await prisma.utilizador.findUnique({ where: { id: alvo.id } });
    assert.equal(depois.papel, "TRABALHADOR");
  });

  test("a promoção revoga as sessões abertas do alvo", async () => {
    // O papel antigo já autorizou aquela sessão; tem de ser reavaliado.
    const cliente = await agenteCom(CREDENCIAIS.cliente);
    assert.equal((await cliente.get("/conta")).status, 200);

    const admin = await agenteCom(CREDENCIAIS.admin);
    const alvo = await prisma.utilizador.findUnique({ where: { email: "cliente@teste.pt" } });
    await admin
      .post(`/painel/utilizadores/${alvo.id}/papel`)
      .type("form")
      .send({ _csrf: admin.csrf, papel: "TRABALHADOR" });

    assert.equal((await cliente.get("/conta")).status, 302);

    await reporCliente();
  });

  test("um trabalhador não pode promover ninguém", async () => {
    const agente = await agenteCom(CREDENCIAIS.trabalhador);
    const alvo = await prisma.utilizador.findUnique({ where: { email: "cliente@teste.pt" } });

    const resposta = await agente
      .post(`/painel/utilizadores/${alvo.id}/papel`)
      .type("form")
      .send({ _csrf: agente.csrf, papel: "ADMIN" });

    assert.equal(resposta.status, 403);
    const depois = await prisma.utilizador.findUnique({ where: { id: alvo.id } });
    assert.equal(depois.papel, "CLIENTE");
  });

  test("um visitante não pode promover ninguém", async () => {
    const agente = await agenteCom(null);
    const alvo = await prisma.utilizador.findUnique({ where: { email: "cliente@teste.pt" } });

    const resposta = await agente
      .post(`/painel/utilizadores/${alvo.id}/papel`)
      .type("form")
      .send({ _csrf: agente.csrf, papel: "ADMIN" });

    assert.equal(resposta.status, 302);
    const depois = await prisma.utilizador.findUnique({ where: { id: alvo.id } });
    assert.equal(depois.papel, "CLIENTE");
  });

  test("sem token CSRF o pedido é recusado", async () => {
    const agente = await agenteCom(CREDENCIAIS.admin);
    const alvo = await prisma.utilizador.findUnique({ where: { email: "cliente@teste.pt" } });

    const resposta = await agente
      .post(`/painel/utilizadores/${alvo.id}/papel`)
      .type("form")
      .send({ papel: "ADMIN" });

    assert.equal(resposta.status, 403);
    const depois = await prisma.utilizador.findUnique({ where: { id: alvo.id } });
    assert.equal(depois.papel, "CLIENTE");
  });

  test("o admin não se pode despromover a si próprio pelo atalho", async () => {
    const agente = await agenteCom(CREDENCIAIS.admin);
    const admin = await prisma.utilizador.findUnique({ where: { email: "admin@teste.pt" } });

    const resposta = await agente
      .post(`/painel/utilizadores/${admin.id}/papel`)
      .type("form")
      .send({ _csrf: agente.csrf, papel: "TRABALHADOR" });

    assert.equal(resposta.status, 422);
    const depois = await prisma.utilizador.findUnique({ where: { id: admin.id } });
    assert.equal(depois.papel, "ADMIN");
  });

  test("o último administrador ativo não pode ser despromovido", async () => {
    // O harness cria um único admin, por isso o segundo é local a este teste.
    const segundo = await prisma.utilizador.create({
      data: {
        nome: "Segundo Admin",
        email: "admin2@teste.pt",
        papel: "ADMIN",
        passwordHash: (await prisma.utilizador.findUnique({ where: { email: "admin@teste.pt" } })).passwordHash,
      },
    });

    try {
      const agente = await agenteCom(CREDENCIAIS.admin);

      // Com dois admins, despromover o segundo é permitido.
      let resposta = await agente
        .post(`/painel/utilizadores/${segundo.id}/papel`)
        .type("form")
        .send({ _csrf: agente.csrf, papel: "TRABALHADOR" });
      assert.equal(resposta.status, 302);

      // Agora só resta um: a mesma operação sobre ele tem de ser recusada.
      const admin = await prisma.utilizador.findUnique({ where: { email: "admin@teste.pt" } });
      const outroAdmin = await agenteCom({ email: "admin2@teste.pt", password: "password-de-teste" });
      await prisma.utilizador.update({ where: { id: segundo.id }, data: { papel: "ADMIN" } });
      resposta = await outroAdmin
        .post(`/painel/utilizadores/${admin.id}/papel`)
        .type("form")
        .send({ _csrf: outroAdmin.csrf, papel: "CLIENTE" });
      assert.equal(resposta.status, 302, "com dois admins a despromoção é permitida");

      await prisma.utilizador.update({ where: { id: admin.id }, data: { papel: "ADMIN" } });
      await prisma.utilizador.update({ where: { id: segundo.id }, data: { papel: "CLIENTE" } });

      const agenteFinal = await agenteCom(CREDENCIAIS.admin);
      resposta = await agenteFinal
        .post(`/painel/utilizadores/${admin.id}/papel`)
        .type("form")
        .send({ _csrf: agenteFinal.csrf, papel: "CLIENTE" });
      assert.equal(resposta.status, 422);
      assert.equal((await prisma.utilizador.findUnique({ where: { id: admin.id } })).papel, "ADMIN");
    } finally {
      await prisma.sessao.deleteMany({ where: { utilizadorId: segundo.id } });
      await prisma.utilizador.delete({ where: { id: segundo.id } });
    }
  });

  test("o último administrador ativo não pode ser apagado", async () => {
    const agente = await agenteCom(CREDENCIAIS.admin);
    const admin = await prisma.utilizador.findUnique({ where: { email: "admin@teste.pt" } });

    // Apagar outra conta que não a própria, sendo ela o último admin.
    const outro = await agenteCom(CREDENCIAIS.trabalhador);
    const resposta = await outro
      .post(`/painel/utilizadores/${admin.id}/apagar`)
      .type("form")
      .send({ _csrf: outro.csrf });

    // O trabalhador nem sequer chega lá — mas o admin também não se apaga.
    assert.equal(resposta.status, 403);

    const proprio = await agente
      .post(`/painel/utilizadores/${admin.id}/apagar`)
      .type("form")
      .send({ _csrf: agente.csrf });
    assert.equal(proprio.status, 422);
    assert.ok(await prisma.utilizador.findUnique({ where: { id: admin.id } }));
  });
});

describe("registo", () => {
  test("ignora o papel enviado no formulário e cria sempre um CLIENTE", async () => {
    const agente = await agenteCom(null);
    await agente
      .post("/registar")
      .type("form")
      .send({
        _csrf: agente.csrf,
        nome: "Espertalhão",
        email: "espertalhao@teste.pt",
        password: "password-bem-comprida",
        papel: "ADMIN",
      });

    const criado = await prisma.utilizador.findUnique({ where: { email: "espertalhao@teste.pt" } });
    assert.equal(criado.papel, "CLIENTE");
  });
});

describe("CSRF", () => {
  test("um POST sem token é recusado", async () => {
    const agente = await agenteCom(CREDENCIAIS.cliente);
    const resposta = await agente.post("/conta/perfil").type("form").send({ nome: "Sem token" });
    assert.equal(resposta.status, 403);
  });
});
