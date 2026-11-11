"use strict";

// API JSON. Espelha as mesmas regras de permissão das páginas — os guards são
// exatamente os mesmos middlewares, para não haver duas versões da verdade.
// Aqui não há redirecionamentos: 401 e 403 são devolvidos como JSON.

const express = require("express");

const prisma = require("../../lib/prisma");
const carrinho = require("../../lib/carrinho");
const { metodosEntrega, zonaPorCodigoPostal } = require("../../lib/envio");
const {
  requerAutenticacao,
  requerPapel,
} = require("../../middleware/autenticacao");

const router = express.Router();

// --- Público ---------------------------------------------------------------

router.get("/produtos", async (req, res, next) => {
  try {
    const produtos = await prisma.produto.findMany({
      where: { disponivel: true },
      orderBy: { precoCentimos: "asc" },
      select: {
        slug: true,
        nome: true,
        volume: true,
        resumo: true,
        precoCentimos: true,
        imagem: true,
        destaque: true,
      },
    });
    res.json({ produtos });
  } catch (erro) {
    next(erro);
  }
});

router.get("/entrega/metodos", async (req, res, next) => {
  try {
    res.json({ metodos: await metodosEntrega() });
  } catch (erro) {
    next(erro);
  }
});

/**
 * Estimativa dos portes para o carrinho atual e um código postal.
 *
 * É apenas para atualizar o número no ecrã enquanto se preenche o formulário.
 * O valor que fica na encomenda é sempre o que calcularCustoEnvio() devolve na
 * criação, em servidor/rotas/checkout.js.
 */
router.get("/entrega/simular", async (req, res, next) => {
  try {
    const codigoPostal = String(req.query.codigoPostal || "");
    const { linhas } = await carrinho.resolver(carrinho.ler(req));
    const metodos = await metodosEntrega({ linhas, morada: { codigoPostal } });

    res.json({ zona: zonaPorCodigoPostal(codigoPostal), metodos });
  } catch (erro) {
    next(erro);
  }
});

// --- Sessão iniciada -------------------------------------------------------

router.get("/eu", requerAutenticacao, (req, res) => {
  const { id, nome, email, papel } = req.utilizador;
  res.json({ utilizador: { id, nome, email, papel } });
});

/** Histórico do próprio cliente. */
router.get("/conta/encomendas", requerAutenticacao, async (req, res, next) => {
  try {
    const encomendas = await prisma.encomenda.findMany({
      where: { utilizadorId: req.utilizador.id },
      orderBy: { criadoEm: "desc" },
      include: { linhas: true },
    });
    res.json({ encomendas });
  } catch (erro) {
    next(erro);
  }
});

// --- Equipa (ADMIN + TRABALHADOR) -----------------------------------------

router.get("/encomendas", requerPapel("ADMIN", "TRABALHADOR"), async (req, res, next) => {
  try {
    const encomendas = await prisma.encomenda.findMany({
      orderBy: { criadoEm: "desc" },
      include: {
        linhas: true,
        utilizador: { select: { id: true, nome: true, email: true, telefone: true } },
      },
    });
    res.json({ encomendas });
  } catch (erro) {
    next(erro);
  }
});

// --- Só ADMIN --------------------------------------------------------------

router.get("/utilizadores", requerPapel("ADMIN"), async (req, res, next) => {
  try {
    const utilizadores = await prisma.utilizador.findMany({
      orderBy: { nome: "asc" },
      // Nunca devolver o hash da password.
      select: { id: true, nome: true, email: true, papel: true, ativo: true, criadoEm: true },
    });
    res.json({ utilizadores });
  } catch (erro) {
    next(erro);
  }
});

module.exports = router;
