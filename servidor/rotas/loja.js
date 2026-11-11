"use strict";

// Páginas públicas cujo conteúdo vem da base de dados: homepage, listagem de
// produtos e página de cada produto. Ao contrário do build do Eleventy, os
// preços aqui são sempre os atuais — o admin altera-os e o site reflete-o.

const express = require("express");
const prisma = require("../lib/prisma");

const router = express.Router();

router.get("/", async (req, res, next) => {
  try {
    const produtos = await prisma.produto.findMany({
      where: { destaque: true, disponivel: true },
      orderBy: { precoCentimos: "asc" },
    });
    res.render("loja/inicio.njk", { titulo: null, bodyClass: "page--home", produtos });
  } catch (erro) {
    next(erro);
  }
});

router.get("/comprar", async (req, res, next) => {
  try {
    const produtos = await prisma.produto.findMany({ orderBy: { precoCentimos: "asc" } });
    res.render("loja/comprar.njk", {
      titulo: "Comprar Azeite",
      descricao: "Compre azeite virgem extra do Lagar Exemplo — 250 ml, 500 ml e 750 ml.",
      produtos,
    });
  } catch (erro) {
    next(erro);
  }
});

router.get("/azeite/:slug", async (req, res, next) => {
  try {
    const produto = await prisma.produto.findUnique({ where: { slug: req.params.slug } });
    if (!produto) return next();

    const outros = await prisma.produto.findMany({
      where: { slug: { not: produto.slug }, disponivel: true },
      orderBy: { precoCentimos: "asc" },
    });

    res.render("loja/produto.njk", {
      titulo: `${produto.nome} · ${produto.volume}`,
      descricao: produto.resumo,
      produto,
      outros,
    });
  } catch (erro) {
    next(erro);
  }
});

module.exports = router;
