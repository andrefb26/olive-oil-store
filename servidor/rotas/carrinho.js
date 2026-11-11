"use strict";

// Carrinho: adicionar, atualizar quantidade, remover e ver.
// Público — só o checkout exige sessão iniciada.

const express = require("express");
const { z } = require("zod");

const carrinho = require("../lib/carrinho");
const prisma = require("../lib/prisma");
const { validarCorpo } = require("../middleware/validacao");
const { metodosEntrega } = require("../lib/envio");

const router = express.Router();

const esquemaLinha = z.object({
  slug: z.string().trim().min(1).max(120),
  quantidade: z.coerce.number().int().min(0).max(carrinho.QUANTIDADE_MAXIMA).default(1),
});

router.get("/", async (req, res, next) => {
  try {
    const { linhas, subtotalCentimos } = await carrinho.resolver(carrinho.ler(req));
    // Estimativa com o peso real do carrinho. Sem código postal a zona é
    // Continente — o valor definitivo depende da morada e sai no checkout.
    const metodos = await metodosEntrega({ linhas, morada: { codigoPostal: req.utilizador?.codigoPostal } });
    res.render("loja/carrinho.njk", {
      titulo: "Carrinho",
      robots: "noindex, nofollow",
      linhas,
      subtotalCentimos,
      metodos,
    });
  } catch (erro) {
    next(erro);
  }
});

/** Adiciona (soma à quantidade já existente). */
router.post("/adicionar", validarCorpo(esquemaLinha), async (req, res, next) => {
  try {
    const produto = await prisma.produto.findUnique({ where: { slug: req.dados.slug } });
    if (!produto || !produto.disponivel) {
      return res.status(404).render("erro.njk", {
        titulo: "Produto indisponível",
        mensagem: "Este produto já não está disponível.",
      });
    }

    const atual = carrinho.ler(req);
    const quantidade = Math.min(
      (atual[produto.slug] || 0) + Math.max(1, req.dados.quantidade),
      carrinho.QUANTIDADE_MAXIMA
    );
    carrinho.guardar(res, { ...atual, [produto.slug]: quantidade });

    res.redirect("/carrinho");
  } catch (erro) {
    next(erro);
  }
});

/** Define a quantidade exata; 0 remove a linha. */
router.post("/atualizar", validarCorpo(esquemaLinha), (req, res) => {
  const atual = carrinho.ler(req);
  if (req.dados.quantidade <= 0) {
    delete atual[req.dados.slug];
  } else {
    atual[req.dados.slug] = req.dados.quantidade;
  }
  carrinho.guardar(res, atual);
  res.redirect("/carrinho");
});

router.post("/remover", validarCorpo(z.object({ slug: z.string().trim().min(1) })), (req, res) => {
  const atual = carrinho.ler(req);
  delete atual[req.dados.slug];
  carrinho.guardar(res, atual);
  res.redirect("/carrinho");
});

module.exports = router;
