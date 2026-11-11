"use strict";

// Faturação: geração do PDF, decomposição do IVA e controlo de acesso ao
// documento.

const { test, before, after, beforeEach, describe } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const { app, agenteCom, prepararBaseDeDados, CREDENCIAIS, prisma } = require("./ajuda");
const { emitirParaEncomenda, escolher } = require("../servidor/lib/faturacao/indice");
const { decompor, desenhar } = require("../servidor/lib/faturacao/local");
const { Pagina, montar, literal } = require("../servidor/lib/faturacao/pdf");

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

async function encomendaPaga(extra = {}) {
  return prisma.encomenda.create({
    data: {
      numero: `F-${Math.random().toString(36).slice(2, 8)}`,
      utilizadorId: dados.cliente.id,
      email: dados.cliente.email,
      nome: dados.cliente.nome,
      telefone: "+351912345678",
      estado: "PAGA",
      metodoEntrega: "TRANSPORTADORA",
      morada: "Rua das Oliveiras, 3",
      codigoPostal: "4000-001",
      localidade: "Localidade Exemplo",
      nomeDestinatario: "Cliente",
      custoEnvioCentimos: 500,
      subtotalCentimos: 4200,
      totalCentimos: 4700,
      linhas: {
        create: [
          {
            produtoId: dados.produto.id,
            nomeProduto: dados.produto.nome,
            volume: dados.produto.volume,
            precoUnitarioCentimos: 2100,
            quantidade: 2,
          },
        ],
      },
      ...extra,
    },
    include: { linhas: true },
  });
}

describe("decomposição do IVA", () => {
  test("base + IVA dá sempre exactamente o total", () => {
    // Arredondar os dois em separado produz faturas que não fecham por um
    // cêntimo — e uma fatura que não fecha é uma fatura recusada.
    for (const total of [4700, 1250, 2100, 999, 1, 33, 12345]) {
      const { base, iva } = decompor(total, 6);
      assert.equal(base + iva, total, `total ${total}`);
    }
  });

  test("a taxa aplicada é a configurada", () => {
    assert.deepEqual(decompor(10600, 6), { base: 10000, iva: 600 });
  });
});

describe("PDF", () => {
  test("gera um ficheiro PDF válido", () => {
    const pagina = new Pagina();
    pagina.texto(50, 800, "Teste");
    const pdf = montar([pagina]);

    assert.equal(pdf.subarray(0, 8).toString("latin1"), "%PDF-1.4");
    assert.match(pdf.toString("latin1"), /%%EOF\n$/);
  });

  test("escapa parênteses e barras — senão o ficheiro fica corrompido", () => {
    // Um nome de cliente é exactamente o sítio onde estes caracteres aparecem.
    assert.equal(literal("Silva (Lda.)"), "Silva \\(Lda.\\)");
    assert.equal(literal("a\\b"), "a\\\\b");
  });

  test("codifica o euro e os acentos em WinAnsi", () => {
    // Em Latin-1 puro, o "€" sai como "¬" e os travessões desaparecem.
    assert.equal(literal("€"), "\\200");
    assert.equal(literal("—"), "\\227");
    assert.equal(literal("ã"), "\\343");
  });

  test("um caracter fora do WinAnsi não parte o ficheiro", () => {
    // "?" é feio, mas melhor do que um PDF que o leitor recusa abrir.
    assert.equal(literal("🫒"), "?");
  });

  test("desenha a fatura de uma encomenda", async () => {
    const encomenda = await encomendaPaga();
    const pdf = desenhar(encomenda, { numero: "PROV 2026-0001" });

    assert.ok(pdf.length > 500);
    assert.equal(pdf.subarray(0, 8).toString("latin1"), "%PDF-1.4");
  });
});

describe("emissão", () => {
  test("sem fornecedor certificado configurado, usa o PDF local", () => {
    assert.equal(escolher().NOME, "LOCAL");
  });

  test("emitir cria a fatura e grava o ficheiro", async () => {
    const encomenda = await encomendaPaga();
    const fatura = await emitirParaEncomenda(encomenda);

    assert.equal(fatura.estado, "EMITIDA");
    assert.equal(fatura.fornecedor, "LOCAL");
    assert.ok(fatura.ficheiro);
    assert.equal(fatura.totalCentimos, 4700);
  });

  test("o documento local leva o prefixo PROV — nunca uma série fiscal", () => {
    // Não pode ser confundido com um número de fatura certificada.
    return encomendaPaga().then(async (encomenda) => {
      const fatura = await emitirParaEncomenda(encomenda);
      assert.match(fatura.numero, /^PROV /);
    });
  });

  test("emitir duas vezes não gera uma segunda fatura", async () => {
    // Um webhook repetido não pode produzir dois documentos fiscais.
    const encomenda = await encomendaPaga();
    const primeira = await emitirParaEncomenda(encomenda);
    const segunda = await emitirParaEncomenda(encomenda);

    assert.equal(primeira.id, segunda.id);
    assert.equal(await prisma.fatura.count({ where: { encomendaId: encomenda.id } }), 1);
  });

  test("o NIF da encomenda vai para a fatura", async () => {
    const encomenda = await encomendaPaga({ nif: "501442600" });
    const fatura = await emitirParaEncomenda(encomenda);
    assert.equal(fatura.nif, "501442600");
  });

  test("emitir avisa o cliente com o link do PDF", async () => {
    const encomenda = await encomendaPaga();
    await emitirParaEncomenda(encomenda);

    const avisos = await prisma.notificacao.findMany({
      where: { encomendaId: encomenda.id, evento: "FATURA_EMITIDA" },
    });
    const canais = avisos.map((n) => n.canal).sort();
    assert.deepEqual(canais, ["EMAIL", "SMS"]);
  });
});

describe("acesso à fatura", () => {
  test("o dono da encomenda descarrega a sua fatura", async () => {
    const encomenda = await encomendaPaga();
    const fatura = await emitirParaEncomenda(encomenda);

    const cliente = await agenteCom(CREDENCIAIS.cliente);
    const resposta = await cliente.get(`/faturas/${fatura.id}`);

    assert.equal(resposta.status, 200);
    assert.equal(resposta.headers["content-type"], "application/pdf");
    // Documento pessoal servido por token: nunca em cache partilhada.
    assert.match(resposta.headers["cache-control"], /no-store/);
  });

  test("sem sessão e sem token, a fatura não é acessível", async () => {
    const encomenda = await encomendaPaga();
    const fatura = await emitirParaEncomenda(encomenda);

    assert.equal((await request(app).get(`/faturas/${fatura.id}`)).status, 404);
  });

  test("outro cliente não descarrega a fatura alheia", async () => {
    const encomenda = await encomendaPaga();
    const fatura = await emitirParaEncomenda(encomenda);

    const intruso = await agenteCom(CREDENCIAIS.outroCliente);
    assert.equal((await intruso.get(`/faturas/${fatura.id}`)).status, 404);
  });

  test("um token errado não abre a fatura", async () => {
    const encomenda = await encomendaPaga();
    const fatura = await emitirParaEncomenda(encomenda);

    assert.equal((await request(app).get(`/faturas/${fatura.id}?t=inventado`)).status, 404);
  });

  test("o token da fatura é guardado em hash", async () => {
    const encomenda = await encomendaPaga();
    const fatura = await emitirParaEncomenda(encomenda);

    assert.match(fatura.tokenAcessoHash, /^[0-9a-f]{64}$/);
  });
});
