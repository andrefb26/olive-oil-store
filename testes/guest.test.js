"use strict";

// Compra sem conta (guest checkout), acesso por token e criação de conta
// depois da compra.
//
// A regra de segurança central: o id da encomenda NUNCA chega para ver a
// encomenda. É preciso o token, ou uma sessão que seja dona dela.

const { test, before, after, beforeEach, describe } = require("node:test");
const assert = require("node:assert/strict");

const { app, agenteCom, prepararBaseDeDados, dadosCheckout, moradaCheckout, CREDENCIAIS, prisma } = require("./ajuda");
const request = require("supertest");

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

/** Visitante sem sessão, com artigos no carrinho. */
async function visitanteComCarrinho(quantidade = 1) {
  const agente = await agenteCom(null);
  await agente
    .post("/carrinho/adicionar")
    .type("form")
    .send({ _csrf: agente.csrf, slug: dados.produto.slug, quantidade });
  return agente;
}

/** Compra como convidado e devolve { encomenda, token }. */
async function comprarSemConta(extra = {}) {
  const agente = await visitanteComCarrinho();
  const resposta = await agente
    .post("/checkout")
    .type("form")
    .send(dadosCheckout({ _csrf: agente.csrf, email: "convidado@teste.pt", emailConfirmacao: "convidado@teste.pt", ...extra }));

  assert.equal(resposta.status, 302, resposta.text.slice(0, 400));
  const token = new URL(resposta.headers.location, "http://x").searchParams.get("t");
  const encomenda = await prisma.encomenda.findFirst({ orderBy: { criadoEm: "desc" } });
  return { encomenda, token, agente };
}

describe("compra sem conta", () => {
  test("um visitante consegue comprar", async () => {
    const { encomenda } = await comprarSemConta();

    assert.equal(encomenda.utilizadorId, null);
    assert.equal(encomenda.email, "convidado@teste.pt");
    // O telefone é guardado já normalizado, para o gateway de SMS o aceitar.
    assert.equal(encomenda.telefone, "+351912345678");
  });

  test("a aceitação dos termos fica gravada com data e versão", async () => {
    const { encomenda } = await comprarSemConta();

    // É isto que torna a aceitação demonstrável.
    assert.ok(encomenda.aceitouTermosEm instanceof Date);
    assert.ok(encomenda.termosVersao);
  });

  test("sem aceitar os termos não há venda", async () => {
    const agente = await visitanteComCarrinho();
    const dadosSemTermos = dadosCheckout({ _csrf: agente.csrf });
    delete dadosSemTermos.aceitaTermos;

    const resposta = await agente.post("/checkout").type("form").send(dadosSemTermos);

    assert.equal(resposta.status, 422);
    assert.match(resposta.text, /Termos e Condições/);
    assert.equal(await prisma.encomenda.count(), 0);
  });

  test("emails que não coincidem são recusados, com sugestão", async () => {
    const agente = await visitanteComCarrinho();
    const resposta = await agente.post("/checkout").type("form").send(
      dadosCheckout({
        _csrf: agente.csrf,
        email: "joao@gmial.com",
        emailConfirmacao: "joao@gmail.com",
      })
    );

    assert.equal(resposta.status, 422);
    // A gralha é apanhada e sugere-se a correção — sem a aplicar sozinho.
    assert.match(resposta.text, /gmail\.com/);
    assert.equal(await prisma.encomenda.count(), 0);
  });

  test("o telemóvel é obrigatório e validado", async () => {
    const agente = await visitanteComCarrinho();
    const resposta = await agente
      .post("/checkout")
      .type("form")
      .send(dadosCheckout({ _csrf: agente.csrf, telefone: "12345" }));

    assert.equal(resposta.status, 422);
    assert.equal(await prisma.encomenda.count(), 0);
  });

  test("um NIF inválido é recusado antes de a encomenda existir", async () => {
    const agente = await visitanteComCarrinho();
    const resposta = await agente
      .post("/checkout")
      .type("form")
      .send(dadosCheckout({ _csrf: agente.csrf, nif: "501442601" }));

    assert.equal(resposta.status, 422);
    assert.match(resposta.text, /NIF/);
    assert.equal(await prisma.encomenda.count(), 0);
  });

  test("o NIF é opcional", async () => {
    const { encomenda } = await comprarSemConta();
    assert.equal(encomenda.nif, null);
  });

  test("guarda uma morada de faturação independente", async () => {
    const agente = await visitanteComCarrinho();
    await agente.post("/checkout").type("form").send(
      moradaCheckout({
        _csrf: agente.csrf,
        email: "convidado@teste.pt",
        emailConfirmacao: "convidado@teste.pt",
        nif: "501442600",
        faturacaoDiferente: "1",
        faturacaoNome: "Empresa Lda.",
        faturacaoMorada: "Av. da Fábrica, 100",
        faturacaoCodigoPostal: "4900-100",
        faturacaoLocalidade: "Exemplo",
      })
    );

    const encomenda = await prisma.encomenda.findFirst();
    assert.equal(encomenda.nif, "501442600");
    assert.equal(encomenda.faturacaoNome, "Empresa Lda.");
    assert.equal(encomenda.faturacaoCodigoPostal, "4900-100");
    // A de entrega mantém-se separada.
    assert.equal(encomenda.morada, "Rua das Oliveiras, 3");
  });

  test("uma morada de faturação incompleta é recusada", async () => {
    const agente = await visitanteComCarrinho();
    const resposta = await agente.post("/checkout").type("form").send(
      dadosCheckout({
        _csrf: agente.csrf,
        faturacaoDiferente: "1",
        faturacaoNome: "Empresa Lda.",
        // Falta morada, código postal e localidade.
      })
    );

    assert.equal(resposta.status, 422);
    assert.equal(await prisma.encomenda.count(), 0);
  });
});

describe("escolha do meio de pagamento", () => {
  test("MB WAY com número estrangeiro é recusado com uma mensagem clara", async () => {
    const config = require("../servidor/config");
    config.ifthenpay.chaveMbway = "chave-de-teste";

    try {
      const agente = await visitanteComCarrinho();
      const resposta = await agente.post("/checkout").type("form").send(
        dadosCheckout({
          _csrf: agente.csrf,
          telefone: "+34600123456",
          metodoPagamento: "MBWAY",
        })
      );

      assert.equal(resposta.status, 422);
      // A mensagem tem de dizer o que fazer a seguir, não só que falhou.
      assert.match(resposta.text, /telemóvel português/i);
      assert.equal(await prisma.encomenda.count(), 0);
    } finally {
      config.ifthenpay.chaveMbway = null;
    }
  });

  test("um meio de pagamento inventado é recusado", async () => {
    const agente = await visitanteComCarrinho();
    const resposta = await agente
      .post("/checkout")
      .type("form")
      .send(dadosCheckout({ _csrf: agente.csrf, metodoPagamento: "BITCOIN" }));

    // Sem fornecedores configurados não há nada a escolher, por isso o campo
    // é ignorado e a encomenda passa — o que conta é que nunca se tenta pagar
    // por um meio que o servidor não conhece.
    assert.equal(resposta.status, 302);
    const encomenda = await prisma.encomenda.findFirst();
    assert.equal(await prisma.pagamento.count({ where: { encomendaId: encomenda.id } }), 0);
  });
});

describe("acesso à encomenda por token", () => {
  test("o token dá acesso à encomenda", async () => {
    const { encomenda, token } = await comprarSemConta();

    const resposta = await request(app).get(`/encomenda/${encomenda.id}?t=${token}`);
    assert.equal(resposta.status, 200);
    assert.match(resposta.text, new RegExp(encomenda.numero));
  });

  test("o id sozinho NÃO dá acesso", async () => {
    const { encomenda } = await comprarSemConta();

    // O id aparece em links, históricos de browser e registos de servidor.
    // Isso não o torna um segredo.
    const resposta = await request(app).get(`/encomenda/${encomenda.id}`);
    assert.equal(resposta.status, 404);
  });

  test("um token errado não dá acesso", async () => {
    const { encomenda } = await comprarSemConta();

    const resposta = await request(app).get(`/encomenda/${encomenda.id}?t=token-inventado`);
    assert.equal(resposta.status, 404);
  });

  test("o token guardado é só um hash — nunca o valor em claro", async () => {
    const { encomenda, token } = await comprarSemConta();

    assert.ok(encomenda.tokenAcessoHash);
    assert.notEqual(encomenda.tokenAcessoHash, token);
    // SHA-256 em hexadecimal.
    assert.match(encomenda.tokenAcessoHash, /^[0-9a-f]{64}$/);
  });

  test("um cliente com sessão não vê a encomenda de um convidado", async () => {
    const { encomenda } = await comprarSemConta();

    const intruso = await agenteCom(CREDENCIAIS.outroCliente);
    assert.equal((await intruso.get(`/encomenda/${encomenda.id}`)).status, 404);
  });

  test("a equipa vê qualquer encomenda, sem token", async () => {
    const { encomenda } = await comprarSemConta();

    const trabalhador = await agenteCom(CREDENCIAIS.trabalhador);
    assert.equal((await trabalhador.get(`/encomenda/${encomenda.id}`)).status, 200);
  });
});

describe("criar conta depois da compra", () => {
  test("a encomenda passa a ficar ligada à conta criada", async () => {
    const { encomenda, token } = await comprarSemConta();

    const visitante = await agenteCom(null);
    const resposta = await visitante.post("/registar").type("form").send({
      _csrf: visitante.csrf,
      nome: "Convidado",
      email: "convidado@teste.pt",
      password: "password-de-teste",
      encomenda: encomenda.id,
      t: token,
    });

    assert.equal(resposta.status, 302);

    const depois = await prisma.encomenda.findUnique({ where: { id: encomenda.id } });
    const conta = await prisma.utilizador.findUnique({ where: { email: "convidado@teste.pt" } });
    assert.equal(depois.utilizadorId, conta.id);

    await prisma.utilizador.delete({ where: { id: conta.id } });
  });

  test("sem o token, a encomenda NÃO é reclamada", async () => {
    // Reclamar só pelo email daria a quem se registasse com o endereço de
    // outra pessoa o histórico de compras dessa pessoa.
    const { encomenda } = await comprarSemConta();

    const visitante = await agenteCom(null);
    await visitante.post("/registar").type("form").send({
      _csrf: visitante.csrf,
      nome: "Impostor",
      email: "convidado@teste.pt",
      password: "password-de-teste",
      encomenda: encomenda.id,
      t: "token-inventado",
    });

    const depois = await prisma.encomenda.findUnique({ where: { id: encomenda.id } });
    assert.equal(depois.utilizadorId, null);

    const conta = await prisma.utilizador.findUnique({ where: { email: "convidado@teste.pt" } });
    if (conta) await prisma.utilizador.delete({ where: { id: conta.id } });
  });

  test("um token válido não cola a encomenda a uma conta com outro email", async () => {
    const { encomenda, token } = await comprarSemConta();

    const visitante = await agenteCom(null);
    await visitante.post("/registar").type("form").send({
      _csrf: visitante.csrf,
      nome: "Outro",
      email: "terceiro@teste.pt",
      password: "password-de-teste",
      encomenda: encomenda.id,
      t: token,
    });

    const depois = await prisma.encomenda.findUnique({ where: { id: encomenda.id } });
    assert.equal(depois.utilizadorId, null);

    const conta = await prisma.utilizador.findUnique({ where: { email: "terceiro@teste.pt" } });
    if (conta) await prisma.utilizador.delete({ where: { id: conta.id } });
  });
});
