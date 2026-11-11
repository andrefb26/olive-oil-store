"use strict";

// Carrinho guardado num cookie assinado, apenas como { slug: quantidade }.
//
// O cookie nunca guarda preços. Os valores são sempre relidos da tabela
// Produto no servidor — se alguém adulterar o cookie, o pior que consegue é
// pedir uma quantidade diferente.

const config = require("../config");
const prisma = require("./prisma");

const QUANTIDADE_MAXIMA = 99;

function opcoesCookie() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: config.producao,
    signed: true,
    path: "/",
    maxAge: config.cookieCarrinho.duracaoMs,
  };
}

/** Lê o carrinho do cookie, ignorando lixo. */
function ler(req) {
  const bruto = req.signedCookies?.[config.cookieCarrinho.nome];
  if (!bruto) return {};

  let dados;
  try {
    dados = JSON.parse(bruto);
  } catch {
    return {};
  }
  if (!dados || typeof dados !== "object" || Array.isArray(dados)) return {};

  const limpo = {};
  for (const [slug, quantidade] of Object.entries(dados)) {
    const q = Number(quantidade);
    if (typeof slug === "string" && Number.isInteger(q) && q > 0) {
      limpo[slug] = Math.min(q, QUANTIDADE_MAXIMA);
    }
  }
  return limpo;
}

function guardar(res, carrinho) {
  if (Object.keys(carrinho).length === 0) {
    res.clearCookie(config.cookieCarrinho.nome, { path: "/" });
    return;
  }
  res.cookie(config.cookieCarrinho.nome, JSON.stringify(carrinho), opcoesCookie());
}

function limpar(res) {
  res.clearCookie(config.cookieCarrinho.nome, { path: "/" });
}

/**
 * Cruza o carrinho com a base de dados e devolve linhas com preços atuais.
 * Produtos apagados ou indisponíveis são descartados silenciosamente.
 */
async function resolver(carrinho) {
  const slugs = Object.keys(carrinho);
  if (slugs.length === 0) return { linhas: [], subtotalCentimos: 0, totalArtigos: 0 };

  const produtos = await prisma.produto.findMany({ where: { slug: { in: slugs }, disponivel: true } });

  const linhas = produtos.map((produto) => {
    const quantidade = Math.min(carrinho[produto.slug], QUANTIDADE_MAXIMA);
    return {
      produto,
      quantidade,
      totalCentimos: produto.precoCentimos * quantidade,
    };
  });

  return {
    linhas,
    subtotalCentimos: linhas.reduce((soma, linha) => soma + linha.totalCentimos, 0),
    totalArtigos: linhas.reduce((soma, linha) => soma + linha.quantidade, 0),
  };
}

module.exports = { ler, guardar, limpar, resolver, QUANTIDADE_MAXIMA };
