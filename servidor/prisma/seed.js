"use strict";

// Semente da base de dados: produtos a partir de src/_data/produtos.json,
// custo de envio inicial e conta de administrador.
//
// É idempotente — pode correr vezes sem conta sem duplicar nada.

const prisma = require("../lib/prisma");
const config = require("../config");
const { criarHash } = require("../lib/password");
const { paraCentimos } = require("../lib/dinheiro");
const {
  CHAVE_CUSTO_TRANSPORTADORA,
  CUSTO_TRANSPORTADORA_OMISSAO,
  CHAVE_SUPLEMENTO_KG,
  SUPLEMENTO_KG_OMISSAO,
  PESO_OMISSAO_GRAMAS,
} = require("../lib/envio");
const produtos = require("../../src/_data/produtos.json");

async function main() {
  for (const produto of produtos) {
    const dados = {
      nome: produto.nome,
      volume: produto.volume,
      resumo: produto.resumo,
      descricao: produto.descricao,
      precoCentimos: paraCentimos(produto.preco),
      pesoGramas: produto.pesoGramas || PESO_OMISSAO_GRAMAS,
      imagem: produto.imagem,
      alt: produto.alt || null,
      destaque: Boolean(produto.destaque),
      disponivel: produto.disponivel !== false,
    };
    const existente = await prisma.produto.findUnique({ where: { slug: produto.slug } });

    if (!existente) {
      await prisma.produto.create({ data: { slug: produto.slug, ...dados } });
      continue;
    }

    // Update só do conteúdo: se o admin já mudou o preço, não o pisamos.
    const atualizacao = {
      nome: dados.nome,
      volume: dados.volume,
      resumo: dados.resumo,
      descricao: dados.descricao,
    };

    // O peso é exceção: um produto ainda com o valor de omissão nunca foi
    // definido por ninguém, e um peso errado dá portes errados. Assim que o
    // admin lhe tocar, o seed deixa de lhe mexer.
    if (existente.pesoGramas === PESO_OMISSAO_GRAMAS && dados.pesoGramas !== PESO_OMISSAO_GRAMAS) {
      atualizacao.pesoGramas = dados.pesoGramas;
    }

    // updateMany e não update: entre o findUnique e esta linha o produto pode
    // ter desaparecido, e um seed não deve rebentar por causa disso — o
    // update lançaria P2025, o updateMany devolve count 0 e segue.
    await prisma.produto.updateMany({ where: { slug: produto.slug }, data: atualizacao });
  }
  console.log(`Produtos semeados: ${produtos.length}`);

  await prisma.configuracao.upsert({
    where: { chave: CHAVE_CUSTO_TRANSPORTADORA },
    update: {},
    create: {
      chave: CHAVE_CUSTO_TRANSPORTADORA,
      valor: String(CUSTO_TRANSPORTADORA_OMISSAO),
      descricao: "Custo de envio de recurso, usado quando não há escalões definidos.",
    },
  });

  await prisma.configuracao.upsert({
    where: { chave: CHAVE_SUPLEMENTO_KG },
    update: {},
    create: {
      chave: CHAVE_SUPLEMENTO_KG,
      valor: String(SUPLEMENTO_KG_OMISSAO),
      descricao: "Suplemento por quilo acima do escalão mais alto, em cêntimos.",
    },
  });

  // Escalões de portes por omissão.
  // [SUBSTITUIR PELA TABELA REAL DA TRANSPORTADORA] em /painel/definicoes.
  const TARIFAS = [
    ["CONTINENTE", 1000, 450],
    ["CONTINENTE", 3000, 600],
    ["CONTINENTE", 6000, 850],
    ["CONTINENTE", 10000, 1100],
    ["MADEIRA", 1000, 900],
    ["MADEIRA", 3000, 1400],
    ["MADEIRA", 6000, 2200],
    ["MADEIRA", 10000, 3200],
    ["ACORES", 1000, 950],
    ["ACORES", 3000, 1500],
    ["ACORES", 6000, 2400],
    ["ACORES", 10000, 3500],
  ];
  for (const [zona, pesoMaximoGramas, custoCentimos] of TARIFAS) {
    await prisma.tarifaEnvio.upsert({
      where: { zona_pesoMaximoGramas: { zona, pesoMaximoGramas } },
      update: {},
      create: { zona, pesoMaximoGramas, custoCentimos },
    });
  }
  console.log(`Escalões de portes semeados: ${TARIFAS.length}`);

  const existente = await prisma.utilizador.findUnique({ where: { email: config.adminInicial.email } });
  if (existente) {
    console.log(`Administrador já existe: ${existente.email}`);
  } else {
    await prisma.utilizador.create({
      data: {
        nome: config.adminInicial.nome,
        email: config.adminInicial.email,
        passwordHash: await criarHash(config.adminInicial.password),
        papel: "ADMIN",
      },
    });
    console.log(
      `Administrador criado: ${config.adminInicial.email} / ${config.adminInicial.password}` +
        " — mude a password no primeiro acesso."
    );
  }
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
