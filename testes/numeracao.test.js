"use strict";

// Numeração das encomendas.
//
// Esta suite existe por causa de um bug que parou a loja por completo: a
// migração que introduziu o contador SequenciaEncomenda criou-o vazio, numa
// base de dados que já tinha a encomenda 2026-0001. O contador arrancava a
// zero, gerava "2026-0001", colidia com P2002 — e o rollback desfazia também
// o incremento, pelo que a tentativa seguinte gerava exactamente o mesmo
// número. Todas as compras falhavam, para sempre.
//
// O teste central é "recupera de um contador atrasado".

const { test, before, after, beforeEach, describe } = require("node:test");
const assert = require("node:assert/strict");

const { prepararBaseDeDados, prisma } = require("./ajuda");
const numeracao = require("../servidor/lib/numeracao");

let dados;
const ANO = new Date().getFullYear();

before(async () => {
  dados = await prepararBaseDeDados();
});

beforeEach(async () => {
  await prisma.linhaEncomenda.deleteMany();
  await prisma.encomenda.deleteMany();
  await prisma.sequenciaEncomenda.deleteMany();
});

after(async () => {
  await prisma.$disconnect();
});

/** Encomenda mínima, para não repetir os campos obrigatórios. */
function dadosEncomenda(numero) {
  return {
    numero,
    utilizadorId: dados.cliente.id,
    email: dados.cliente.email,
    nome: dados.cliente.nome,
    estado: "PENDENTE",
    metodoEntrega: "LEVANTAMENTO_LOCAL",
    custoEnvioCentimos: 0,
    subtotalCentimos: 2100,
    totalCentimos: 2100,
  };
}

describe("numeração de encomendas", () => {
  test("numa base vazia começa em 0001", async () => {
    const encomenda = await numeracao.criarComNumero((tx, numero) =>
      tx.encomenda.create({ data: dadosEncomenda(numero) })
    );
    assert.equal(encomenda.numero, `${ANO}-0001`);
  });

  test("números consecutivos não se repetem", async () => {
    const numeros = [];
    for (let i = 0; i < 5; i += 1) {
      const encomenda = await numeracao.criarComNumero((tx, numero) =>
        tx.encomenda.create({ data: dadosEncomenda(numero) })
      );
      numeros.push(encomenda.numero);
    }

    assert.deepEqual(numeros, [
      `${ANO}-0001`,
      `${ANO}-0002`,
      `${ANO}-0003`,
      `${ANO}-0004`,
      `${ANO}-0005`,
    ]);
  });

  test("recupera de um contador atrasado — o bug que parava a loja", async () => {
    // Exactamente o estado que a migração deixava: encomendas já existentes e
    // o contador por criar.
    await prisma.encomenda.create({ data: dadosEncomenda(`${ANO}-0001`) });
    await prisma.encomenda.create({ data: dadosEncomenda(`${ANO}-0002`) });
    assert.equal(await prisma.sequenciaEncomenda.count(), 0);

    // Antes da correção, isto rebentava com P2002 — e continuaria a rebentar
    // em todas as tentativas seguintes.
    const encomenda = await numeracao.criarComNumero((tx, numero) =>
      tx.encomenda.create({ data: dadosEncomenda(numero) })
    );

    assert.equal(encomenda.numero, `${ANO}-0003`);

    // E o contador ficou sincronizado, para que a próxima não volte a colidir.
    const encomenda2 = await numeracao.criarComNumero((tx, numero) =>
      tx.encomenda.create({ data: dadosEncomenda(numero) })
    );
    assert.equal(encomenda2.numero, `${ANO}-0004`);
  });

  test("sincronizar põe o contador à frente do que já existe", async () => {
    await prisma.encomenda.create({ data: dadosEncomenda(`${ANO}-0042`) });

    assert.equal(await numeracao.sincronizar(ANO), 42);
    assert.equal(await numeracao.maiorSequencialExistente(ANO), 42);

    // Idempotente: correr outra vez não recua nem avança.
    assert.equal(await numeracao.sincronizar(ANO), 42);
  });

  test("sincronizar nunca recua um contador já à frente", async () => {
    // O contador pode estar legitimamente à frente: encomendas apagadas, ou
    // tentativas que reverteram. Recuá-lo geraria números repetidos.
    await prisma.sequenciaEncomenda.create({ data: { chave: `encomenda-${ANO}`, valor: 99 } });
    await prisma.encomenda.create({ data: dadosEncomenda(`${ANO}-0005`) });

    assert.equal(await numeracao.sincronizar(ANO), 99);
  });

  test("encomendas em paralelo recebem números distintos", async () => {
    // A razão de existir o contador em vez de um count(): duas leituras
    // simultâneas dariam o mesmo número.
    const criadas = await Promise.all(
      Array.from({ length: 8 }, () =>
        numeracao.criarComNumero((tx, numero) => tx.encomenda.create({ data: dadosEncomenda(numero) }))
      )
    );

    const numeros = criadas.map((e) => e.numero);
    assert.equal(new Set(numeros).size, 8, "todos os números têm de ser distintos");
  });

  test("um erro que não é colisão de número passa para cima", async () => {
    // Não pode engolir erros reais em tentativas silenciosas.
    await assert.rejects(
      () => numeracao.criarComNumero(() => Promise.reject(new Error("avaria a sério"))),
      /avaria a sério/
    );
  });
});
