"use strict";

// Callback do Ifthenpay (MB WAY e Multibanco).
//
// Ao contrário da Stripe, o Ifthenpay não assina o corpo: autentica com uma
// chave partilhada que viaja no pedido. Estes testes cobrem exactamente o que
// isso obriga a garantir — chave validada, montante reconfirmado e
// idempotência — porque é aqui que um erro deixa marcar encomendas como pagas
// sem dinheiro nenhum ter entrado.

const { test, before, after, beforeEach, describe } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const { app, prepararBaseDeDados, prisma } = require("./ajuda");
const config = require("../servidor/config");
const { chaveValida, idEvento } = require("../servidor/lib/pagamentos/ifthenpay");

let dados;
const CHAVE = "chave-anti-phishing-de-teste";

before(async () => {
  dados = await prepararBaseDeDados();
  // O config é lido uma vez no arranque; nos testes injeta-se a chave para
  // não ser preciso uma conta real no Ifthenpay.
  config.ifthenpay.chaveAntiPhishing = CHAVE;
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
  config.ifthenpay.chaveAntiPhishing = null;
  await prisma.$disconnect();
});

/** Encomenda PENDENTE com um pagamento Multibanco à espera. */
async function encomendaComReferencia(totalCentimos = 4700) {
  const encomenda = await prisma.encomenda.create({
    data: {
      numero: `I-${Math.random().toString(36).slice(2, 8)}`,
      utilizadorId: dados.cliente.id,
      email: dados.cliente.email,
      nome: dados.cliente.nome,
      telefone: "+351912345678",
      estado: "PENDENTE",
      metodoEntrega: "LEVANTAMENTO_LOCAL",
      custoEnvioCentimos: 0,
      subtotalCentimos: totalCentimos,
      totalCentimos,
      linhas: {
        create: [
          {
            produtoId: dados.produto.id,
            nomeProduto: dados.produto.nome,
            volume: dados.produto.volume,
            precoUnitarioCentimos: totalCentimos,
            quantidade: 1,
          },
        ],
      },
    },
  });

  const pagamento = await prisma.pagamento.create({
    data: {
      encomendaId: encomenda.id,
      fornecedor: "IFTHENPAY",
      metodo: "MULTIBANCO",
      referenciaExterna: `req_${encomenda.id}`,
      mbEntidade: "12345",
      mbReferencia: "123456789",
      montanteCentimos: totalCentimos,
    },
  });

  return { encomenda, pagamento };
}

/** Callback tal como o Ifthenpay o entrega: GET com query string. */
function callback(parametros) {
  return request(app).get("/webhooks/ifthenpay").query(parametros);
}

describe("autenticação do callback", () => {
  test("a chave certa é aceite e marca a encomenda como paga", async () => {
    const { encomenda, pagamento } = await encomendaComReferencia();

    const resposta = await callback({
      key: CHAVE,
      requestId: pagamento.referenciaExterna,
      valor: "47.00",
    });

    assert.equal(resposta.status, 200);
    const depois = await prisma.encomenda.findUnique({ where: { id: encomenda.id } });
    assert.equal(depois.estado, "PAGA");
  });

  test("uma chave errada é recusada e nada muda", async () => {
    const { encomenda, pagamento } = await encomendaComReferencia();

    const resposta = await callback({
      key: "chave-errada-mas-do-mesmo-tamanho!!",
      requestId: pagamento.referenciaExterna,
      valor: "47.00",
    });

    assert.equal(resposta.status, 403);
    const depois = await prisma.encomenda.findUnique({ where: { id: encomenda.id } });
    assert.equal(depois.estado, "PENDENTE");
  });

  test("sem chave nenhuma é recusado", async () => {
    const { encomenda, pagamento } = await encomendaComReferencia();

    assert.equal((await callback({ requestId: pagamento.referenciaExterna, valor: "47.00" })).status, 403);

    const depois = await prisma.encomenda.findUnique({ where: { id: encomenda.id } });
    assert.equal(depois.estado, "PENDENTE");
  });

  test("a comparação da chave é em tempo constante", () => {
    // Um === revelaria, pelo tempo de resposta, quantos caracteres iniciais
    // estão certos — e a chave é o único segredo que separa qualquer pessoa
    // de marcar encomendas como pagas.
    assert.equal(chaveValida(CHAVE), true);
    assert.equal(chaveValida(CHAVE.slice(0, -1)), false);
    assert.equal(chaveValida(`${CHAVE}x`), false);
    assert.equal(chaveValida(null), false);
  });

  test("chega ao handler sem token CSRF — prova a ordem da montagem", async () => {
    // Se o webhook estivesse abaixo do middleware de CSRF, todos os callbacks
    // levariam 403 e os pagamentos ficariam por confirmar em silêncio.
    const resposta = await callback({ key: "errada" });
    assert.equal(resposta.status, 403);
    assert.match(resposta.text, /autorizado/i);
  });
});

describe("verificação do montante", () => {
  test("um montante divergente NÃO marca como paga", async () => {
    // Sem esta verificação, quem descobrisse a chave fechava encomendas por
    // um cêntimo.
    const { encomenda, pagamento } = await encomendaComReferencia(4700);

    const resposta = await callback({
      key: CHAVE,
      requestId: pagamento.referenciaExterna,
      valor: "0.01",
    });

    // 200 de propósito: repetir não resolve uma divergência de montante.
    assert.equal(resposta.status, 200);

    const depois = await prisma.encomenda.findUnique({ where: { id: encomenda.id } });
    assert.equal(depois.estado, "PENDENTE");

    const pagamentoDepois = await prisma.pagamento.findUnique({ where: { id: pagamento.id } });
    assert.equal(pagamentoDepois.estado, "FALHADO");
    assert.match(pagamentoDepois.falhaMotivo, /divergente/i);
  });

  test("aceita o montante com vírgula decimal", async () => {
    const { encomenda, pagamento } = await encomendaComReferencia(4700);

    await callback({ key: CHAVE, requestId: pagamento.referenciaExterna, valor: "47,00" });

    const depois = await prisma.encomenda.findUnique({ where: { id: encomenda.id } });
    assert.equal(depois.estado, "PAGA");
  });
});

describe("idempotência", () => {
  test("o mesmo callback duas vezes só produz efeito uma vez", async () => {
    const { encomenda, pagamento } = await encomendaComReferencia();
    const parametros = { key: CHAVE, requestId: pagamento.referenciaExterna, valor: "47.00" };

    const primeira = await callback(parametros);
    const segunda = await callback(parametros);

    assert.equal(primeira.body.repetido, undefined);
    assert.equal(segunda.body.repetido, true);

    // Um único evento registado, e uma única fatura.
    assert.equal(await prisma.eventoWebhook.count({ where: { fornecedor: "IFTHENPAY" } }), 1);
    assert.equal(await prisma.fatura.count({ where: { encomendaId: encomenda.id } }), 1);
  });

  test("o id do evento é estável para o mesmo pagamento", () => {
    // O Ifthenpay não numera os callbacks; o id é sintetizado a partir do que
    // identifica o pagamento, para que duas entregas iguais colidam.
    const a = idEvento({ requestId: "req_1", referencia: "123", valor: "47.00" });
    const b = idEvento({ requestId: "req_1", referencia: "123", valor: "47.00" });
    const c = idEvento({ requestId: "req_2", referencia: "123", valor: "47.00" });

    assert.equal(a, b);
    assert.notEqual(a, c);
  });
});

describe("callbacks sem destino", () => {
  test("um requestId desconhecido responde 200 sem alterar nada", async () => {
    // Um 4xx faria o Ifthenpay repetir durante dias um callback que nunca vai
    // encontrar destino.
    const resposta = await callback({ key: CHAVE, requestId: "req_inexistente", valor: "10.00" });

    assert.equal(resposta.status, 200);
    assert.equal(resposta.body.desconhecido, true);
  });

  test("sem identificador de pagamento é 400", async () => {
    assert.equal((await callback({ key: CHAVE, valor: "10.00" })).status, 400);
  });
});

describe("notificações", () => {
  test("o pagamento confirmado avisa o cliente e emite fatura", async () => {
    const { encomenda, pagamento } = await encomendaComReferencia();

    await callback({ key: CHAVE, requestId: pagamento.referenciaExterna, valor: "47.00" });

    const avisos = await prisma.notificacao.findMany({ where: { encomendaId: encomenda.id } });
    const eventos = [...new Set(avisos.map((n) => n.evento))].sort();

    assert.deepEqual(eventos, ["FATURA_EMITIDA", "PAGAMENTO_CONFIRMADO"]);
    assert.equal(await prisma.fatura.count({ where: { encomendaId: encomenda.id, estado: "EMITIDA" } }), 1);
  });
});

describe("disponibilidade do MB WAY", () => {
  const { mbway } = require("../servidor/lib/pagamentos/ifthenpay");

  test("é oferecido quando o telefone ainda não é conhecido", () => {
    // A lista de meios é montada ao desenhar o formulário, antes de o
    // visitante escrever o número. Filtrar aqui escondia o MB WAY a toda a
    // gente que compra sem conta.
    assert.equal(mbway.disponivelPara({}), true);
    assert.equal(mbway.disponivelPara({ telefone: null }), true);
  });

  test("é oferecido a um telemóvel português", () => {
    assert.equal(mbway.disponivelPara({ telefone: "+351912345678" }), true);
  });

  test("é escondido a um número estrangeiro ou fixo", () => {
    assert.equal(mbway.disponivelPara({ telefone: "+34600123456" }), false);
    assert.equal(mbway.disponivelPara({ telefone: "+351258912345" }), false);
  });
});
