"use strict";

// Cálculo de portes: zonas, escalões e envio grátis.

const { test, before, after, describe, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

const { prepararBaseDeDados, prisma } = require("./ajuda");
const {
  zonaPorCodigoPostal,
  pesoTotalGramas,
  calcularCustoEnvio,
  chaveEnvioGratis,
  CHAVE_SUPLEMENTO_KG,
} = require("../servidor/lib/envio");

before(prepararBaseDeDados);
after(() => prisma.$disconnect());

// Cada teste parte de uma tabela limpa: a suite corre com concorrência 1 e
// partilha a base de dados com as outras.
beforeEach(async () => {
  await prisma.tarifaEnvio.deleteMany();
  await prisma.configuracao.deleteMany({
    where: { chave: { in: ["envio.gratis.CONTINENTE.centimos", "envio.gratis.MADEIRA.centimos", CHAVE_SUPLEMENTO_KG] } },
  });
});

async function semearEscaloes() {
  await prisma.tarifaEnvio.createMany({
    data: [
      { zona: "CONTINENTE", pesoMaximoGramas: 1000, custoCentimos: 450 },
      { zona: "CONTINENTE", pesoMaximoGramas: 3000, custoCentimos: 600 },
      { zona: "MADEIRA", pesoMaximoGramas: 1000, custoCentimos: 900 },
      { zona: "ACORES", pesoMaximoGramas: 1000, custoCentimos: 950 },
    ],
  });
}

function linhas(pesoGramas, quantidade = 1, totalCentimos = 2100) {
  return [{ produto: { pesoGramas }, quantidade, totalCentimos }];
}

describe("zona por código postal", () => {
  const casos = [
    ["4000-001", "CONTINENTE"],
    ["1000-001", "CONTINENTE"],
    ["8999-999", "CONTINENTE"],
    ["9000-001", "MADEIRA"],
    ["9399-999", "MADEIRA"],
    ["9400-001", "ACORES"],
    ["9999-999", "ACORES"],
    // Entradas inválidas caem em Continente: os portes nunca devem ser a razão
    // pela qual um checkout falha.
    ["", "CONTINENTE"],
    ["abc", "CONTINENTE"],
    [null, "CONTINENTE"],
    [undefined, "CONTINENTE"],
  ];

  for (const [codigo, esperada] of casos) {
    test(`${JSON.stringify(codigo)} → ${esperada}`, () => {
      assert.equal(zonaPorCodigoPostal(codigo), esperada);
    });
  }
});

describe("peso total", () => {
  test("multiplica pelo número de artigos", () => {
    assert.equal(pesoTotalGramas([{ produto: { pesoGramas: 850 }, quantidade: 3 }]), 2550);
  });

  test("um produto sem peso conta como 500 g", () => {
    assert.equal(pesoTotalGramas([{ produto: {}, quantidade: 2 }]), 1000);
  });
});

describe("escalões", () => {
  test("levantamento no local é sempre gratuito", async () => {
    const custo = await calcularCustoEnvio({ metodo: "LEVANTAMENTO_LOCAL", linhas: linhas(50000) });
    assert.equal(custo, 0);
  });

  test("um método desconhecido rebenta em vez de cobrar zero", async () => {
    await assert.rejects(() => calcularCustoEnvio({ metodo: "DRONE" }));
  });

  test("1000 g cai no escalão de 1 kg e 1001 g no seguinte", async () => {
    await semearEscaloes();
    const morada = { codigoPostal: "4000-001" };

    assert.equal(await calcularCustoEnvio({ metodo: "TRANSPORTADORA", linhas: linhas(1000), morada }), 450);
    assert.equal(await calcularCustoEnvio({ metodo: "TRANSPORTADORA", linhas: linhas(1001), morada }), 600);
  });

  test("a zona do código postal escolhe a tabela", async () => {
    await semearEscaloes();
    const l = linhas(800);

    assert.equal(
      await calcularCustoEnvio({ metodo: "TRANSPORTADORA", linhas: l, morada: { codigoPostal: "4000-001" } }),
      450
    );
    assert.equal(
      await calcularCustoEnvio({ metodo: "TRANSPORTADORA", linhas: l, morada: { codigoPostal: "9000-001" } }),
      900
    );
    assert.equal(
      await calcularCustoEnvio({ metodo: "TRANSPORTADORA", linhas: l, morada: { codigoPostal: "9500-001" } }),
      950
    );
  });

  test("acima do escalão máximo acresce o suplemento por quilo", async () => {
    await semearEscaloes();
    await prisma.configuracao.create({ data: { chave: CHAVE_SUPLEMENTO_KG, valor: "150" } });

    // 5000 g: 2 kg acima do escalão de 3 kg → 600 + 2 × 150.
    const custo = await calcularCustoEnvio({
      metodo: "TRANSPORTADORA",
      linhas: linhas(5000),
      morada: { codigoPostal: "4000-001" },
    });
    assert.equal(custo, 900);
  });

  test("sem escalões definidos usa o custo único de recurso", async () => {
    // Garante que uma base de dados por migrar continua a fechar encomendas.
    await prisma.configuracao.upsert({
      where: { chave: "envio.transportadora.custoCentimos" },
      update: { valor: "500" },
      create: { chave: "envio.transportadora.custoCentimos", valor: "500" },
    });

    const custo = await calcularCustoEnvio({
      metodo: "TRANSPORTADORA",
      linhas: linhas(4000),
      morada: { codigoPostal: "4000-001" },
    });
    assert.equal(custo, 500);
  });
});

describe("envio grátis", () => {
  test("acima do limiar da zona os portes são zero", async () => {
    await semearEscaloes();
    await prisma.configuracao.create({
      data: { chave: chaveEnvioGratis("CONTINENTE"), valor: "5000" },
    });

    const morada = { codigoPostal: "4000-001" };

    // 49,99 € ainda paga portes; 50,00 € já não.
    assert.equal(
      await calcularCustoEnvio({ metodo: "TRANSPORTADORA", linhas: linhas(800, 1, 4999), morada }),
      450
    );
    assert.equal(
      await calcularCustoEnvio({ metodo: "TRANSPORTADORA", linhas: linhas(800, 1, 5000), morada }),
      0
    );
  });

  test("o limiar é por zona", async () => {
    await semearEscaloes();
    await prisma.configuracao.create({
      data: { chave: chaveEnvioGratis("CONTINENTE"), valor: "5000" },
    });

    // Sem limiar definido para a Madeira, os portes mantêm-se.
    const custo = await calcularCustoEnvio({
      metodo: "TRANSPORTADORA",
      linhas: linhas(800, 1, 9000),
      morada: { codigoPostal: "9000-001" },
    });
    assert.equal(custo, 900);
  });
});
